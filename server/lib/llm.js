/**
 * Client for the chat models. Gemini and Groq both speak the OpenAI format.
 * Gemini is tried first when its key is set; if it fails, Groq is tried.
 */
const DEFAULTS = { gemini: 'gemini-3.5-flash-lite', groq: 'openai/gpt-oss-120b' };

// Models their vendors have switched off. Old deployments still name them in
// their settings, and every chat would fail, so treat them as "not set".
const RETIRED = new Set(['groq/compound', 'groq/compound-mini', 'llama-3.1-8b-instant', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']);

const REQUEST_TIMEOUT_MS = 45_000;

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
    list.push({
      name: 'gemini',
      url: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai',
      key: GEMINI_API_KEY.trim(),
      model: pickModel(GEMINI_MODEL, DEFAULTS.gemini),
      extra: { reasoning_effort: 'low' },
    });
  }
  if (isRealKey(GROQ_API_KEY) && !vision) {
    const model = pickModel(GROQ_MODEL, DEFAULTS.groq);
    list.push({
      name: 'groq',
      url: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
      key: GROQ_API_KEY.trim(),
      model,
      extra: model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {},
    });
  }
  return list;
}

export const isAiConfigured = () => providers().length > 0;
export const canReadPhotos = () => providers({ vision: true }).length > 0;

async function request(provider, body, signal) {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await fetch(`${provider.url}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${provider.key}` },
    body: JSON.stringify({ model: provider.model, ...provider.extra, ...body }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    throw new Error(`${provider.name} (${provider.model}) answered ${response.status}: ${detail}`);
  }
  return response;
}

/** Text pieces from a server-sent-events body. */
async function* readDeltas(body) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const data = line.startsWith('data:') ? line.slice(5).trim() : '';
      if (!data || data === '[DONE]') continue;
      const delta = JSON.parse(data).choices?.[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}

/**
 * Stream a reply. Moves to the next provider only while nothing has been sent,
 * so a reader never sees two half answers joined together.
 * @returns {AsyncGenerator<{ text: string, model: string }>}
 */
export async function* streamCompletion({ messages, maxTokens = 1600, temperature = 0.4, signal }) {
  let lastError = new Error('No AI provider is configured');
  for (const provider of providers()) {
    let started = false;
    try {
      const response = await request(provider, { messages, max_tokens: maxTokens, temperature, stream: true }, signal);
      for await (const text of readDeltas(response.body)) {
        started = true;
        yield { text, model: provider.model };
      }
      if (started) return;
      lastError = new Error(`${provider.name} returned an empty reply`);
    } catch (error) {
      if (started || signal?.aborted) throw error;
      lastError = error;
    }
    console.error('[ai]', lastError.message);
  }
  throw lastError;
}

/** One complete JSON answer, trying each provider in turn. */
export async function completeJson({ messages, maxTokens = 4000, temperature = 0.2, vision = false }) {
  let lastError = new Error('No AI provider is configured');
  for (const provider of providers({ vision })) {
    try {
      const response = await request(provider, { messages, max_tokens: maxTokens, temperature, response_format: { type: 'json_object' } });
      const content = (await response.json()).choices?.[0]?.message?.content ?? '';
      return JSON.parse(content.match(/\{[\s\S]*\}/)?.[0] ?? '');
    } catch (error) {
      lastError = error;
      console.error('[ai]', error.message);
    }
  }
  throw lastError;
}
