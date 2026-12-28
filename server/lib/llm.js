/**
 * Client for the chat models. Gemini and Groq both speak the OpenAI format.
 * Gemini is tried first when its key is set, then Groq. Each has a second model
 * to fall back on, because free plans count the limits of each model separately.
 */
const DEFAULTS = { gemini: 'gemini-3.5-flash-lite', groq: 'openai/gpt-oss-120b' };

// Models their vendors have switched off. Old deployments still name them in
// their settings, and every chat would fail, so treat them as "not set".
const RETIRED = new Set([
  'groq/compound',
  'groq/compound-mini',
  'llama-3.1-8b-instant',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
]);

// Vercel stops the function after 60 seconds, so give up a little before that.
const TOTAL_MS = 52_000;
// A model that says nothing for this long is treated as stuck.
const SILENCE_MS = 20_000;

function pickModel(configured, fallback) {
  const name = configured?.trim();
  return name && !RETIRED.has(name) ? name : fallback;
}

export const isRealKey = (key) => Boolean(key?.trim()) && !/^your_.*_here$/.test(key.trim());

/** Configured providers, best first. Read on each call so settings can change without a restart. */
export function providers({ vision = false } = {}) {
  const { GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY, GROQ_MODEL } = process.env;
  const list = [];
  if (isRealKey(GEMINI_API_KEY)) {
    const model = pickModel(GEMINI_MODEL, DEFAULTS.gemini);
    list.push({
      name: 'gemini',
      url: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai',
      key: GEMINI_API_KEY.trim(),
      model,
      attempts: [
        { model, extra: { reasoning_effort: 'low' } },
        // The plainest request there is, under the name version 1 used. Google still
        // accepts it and passes it to a current model.
        { model: 'gemini-2.5-flash', extra: {}, plain: true },
      ],
    });
  }
  if (isRealKey(GROQ_API_KEY) && !vision) {
    const model = pickModel(GROQ_MODEL, DEFAULTS.groq);
    list.push({
      name: 'groq',
      url: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
      key: GROQ_API_KEY.trim(),
      model,
      attempts: [...new Set([model, DEFAULTS.groq, 'openai/gpt-oss-20b'])].slice(0, 2).map((name) => ({
        model: name,
        extra: {
          temperature: 0.4,
          ...(name.startsWith('openai/gpt-oss') && { reasoning_effort: 'low', include_reasoning: false }),
        },
      })),
    });
  }
  return list;
}

export const isAiConfigured = () => providers().length > 0;
export const canReadPhotos = () => providers({ vision: true }).length > 0;

const REASONS = {
  key: 'the key was refused',
  denied: 'this key may not use this model',
  limit: 'the free limit is used up for now',
  model: 'the model was not found',
  slow: 'no answer in time',
  network: 'could not connect',
  empty: 'the reply was empty',
  other: 'the request was refused',
};

/** One failed attempt. `detail` can hold account details, so it is only ever logged. */
class AttemptError extends Error {
  constructor(reason, status = 0, detail = '') {
    super(`${REASONS[reason]}${status ? ` (${status})` : ''}`);
    this.reason = reason;
    this.status = status;
    this.detail = detail;
  }
}

/** Every attempt failed. `tried` is safe to show: service, model and a plain reason. */
export class AiError extends Error {
  constructor(tried) {
    super(
      tried.map(({ provider, model, message }) => `${provider} ${model}: ${message}`).join('; ') ||
        'No AI provider is configured',
    );
    this.tried = tried;
  }

  /** The reason shared by every attempt, or null when they differ. */
  get reason() {
    const reasons = new Set(this.tried.map((item) => item.reason));
    return reasons.size === 1 ? [...reasons][0] : null;
  }
}

function refusal(status, detail) {
  if (status === 401 || (status === 400 && /api[ _]?key/i.test(detail))) return new AttemptError('key', status, detail);
  if (status === 403) return new AttemptError(/api[ _]?key/i.test(detail) ? 'key' : 'denied', status, detail);
  if (status === 404) return new AttemptError('model', status, detail);
  if (status === 429 || status === 402) return new AttemptError('limit', status, detail);
  return new AttemptError('other', status, detail);
}

function asAttemptError(error) {
  if (error instanceof AttemptError) return error;
  if (error?.name === 'TimeoutError') return new AttemptError('slow');
  return new AttemptError('network', 0, `${error?.message} ${error?.cause?.code ?? ''}`);
}

/** Text pieces from a server-sent-events body. */
async function* readDeltas(body, onChunk) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    onChunk();
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : '';
      if (!data || data === '[DONE]') continue;
      const event = JSON.parse(data);
      // A service can accept the request and still report a problem inside the stream.
      if (event.error) throw refusal(Number(event.error.code) || 0, JSON.stringify(event.error).slice(0, 300));
      const delta = event.choices?.[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}

/** Send one request and yield its text: in pieces when `stream` is set, otherwise at once. */
async function* send({ provider, attempt, body, stream, silenceMs, signal }) {
  const silence = new AbortController();
  let timer;
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => silence.abort(new DOMException('No answer in time', 'TimeoutError')), silenceMs);
  };
  heard();
  try {
    const response = await fetch(`${provider.url}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key}` },
      body: JSON.stringify({ model: attempt.model, ...attempt.extra, ...body, ...(stream && { stream: true }) }),
      signal: signal ? AbortSignal.any([signal, silence.signal]) : silence.signal,
    });
    if (!response.ok) throw refusal(response.status, (await response.text().catch(() => '')).slice(0, 300));
    if (stream) {
      yield* readDeltas(response.body, heard);
    } else {
      const content = (await response.json()).choices?.[0]?.message?.content;
      if (content) yield content;
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Walk through every provider and model, best first, until `use` succeeds. */
async function* eachAttempt({ vision = false, signal }, use) {
  const tried = [];
  const startedAt = Date.now();
  for (const provider of providers({ vision })) {
    for (const attempt of provider.attempts) {
      const left = TOTAL_MS - (Date.now() - startedAt);
      if (left < 3_000) throw new AiError(tried);
      let started = false;
      try {
        for await (const value of use({ provider, attempt, left })) {
          started = true;
          yield value;
        }
        if (started) return;
        throw new AttemptError('empty');
      } catch (error) {
        // Never join half of one answer to the start of another.
        if (started || signal?.aborted) throw error;
        const { reason, status, message, detail } = asAttemptError(error);
        console.error(`[ai] ${provider.name} ${attempt.model}: ${message} ${detail}`);
        tried.push({ provider: provider.name, model: attempt.model, reason, status, message });
        if (reason === 'key') break; // The same key will be refused again.
      }
    }
  }
  throw new AiError(tried);
}

/**
 * Stream a reply.
 * @returns {AsyncGenerator<{ text: string, model: string }>}
 */
export function streamCompletion({ messages, maxTokens = 2000, signal }) {
  return eachAttempt({ signal }, async function* ({ provider, attempt, left }) {
    const pieces = send({
      provider,
      attempt,
      body: { messages, max_tokens: maxTokens },
      stream: !attempt.plain,
      silenceMs: Math.min(left, SILENCE_MS),
      signal,
    });
    for await (const text of pieces) yield { text, model: attempt.model };
  });
}

/** One complete JSON answer. Reading a photo is slow, so an attempt may use all the time left. */
export async function completeJson({ messages, maxTokens = 4000, vision = false }) {
  const answers = eachAttempt({ vision }, async function* ({ provider, attempt, left }) {
    for await (const content of send({
      provider,
      attempt,
      body: { messages, max_tokens: maxTokens, response_format: { type: 'json_object' } },
      stream: false,
      silenceMs: left,
    })) {
      let answer;
      try {
        answer = JSON.parse(content.match(/\{[\s\S]*\}/)?.[0] ?? '');
      } catch {
        throw new AttemptError('empty', 0, 'not JSON');
      }
      yield answer;
    }
  });
  for await (const answer of answers) return answer;
}

/** Ask every configured model for one word, to show the site owner what works. */
export async function checkAi() {
  const jobs = providers().flatMap((provider) =>
    provider.attempts.map(async (attempt) => {
      const startedAt = Date.now();
      const result = (ok, note) => ({
        service: provider.name,
        model: attempt.model,
        ok,
        note,
        ms: Date.now() - startedAt,
      });
      try {
        const body = { messages: [{ role: 'user', content: 'Reply with the word OK.' }], max_tokens: 300 };
        for await (const _text of send({ provider, attempt, body, stream: !attempt.plain, silenceMs: SILENCE_MS }))
          return result(true, 'working');
        return result(false, REASONS.empty);
      } catch (error) {
        const problem = asAttemptError(error);
        console.error(`[ai] check ${provider.name} ${attempt.model}: ${problem.message} ${problem.detail}`);
        return result(false, problem.message);
      }
    }),
  );
  return Promise.all(jobs);
}
