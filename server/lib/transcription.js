/** Speech to text with Whisper on Groq. */
const MODEL = 'whisper-large-v3-turbo';
const EXTENSIONS = ['webm', 'mp4', 'ogg', 'wav', 'mp3', 'flac', 'm4a'];
const EXACT_WORDS_PROMPT =
  'Transcribe only the exact spoken words. Do not invent polite closings like thank you, thanks, goodbye, or subscribe.';

// Whisper invents these when it is given silence.
const SILENCE_PHRASES = new Set([
  '',
  'you',
  'music',
  'bye',
  'goodbye',
  'thanks',
  'thank you',
  'the end',
  'subscribe',
  'please subscribe',
  'like and subscribe',
  'thank you for watching',
  'thanks for watching',
  'subtitles by',
  'subtitles by the amara org community',
  'amara org',
]);

export function audioExtension(mimeType = '', filename = '') {
  const extension = filename.split('.').pop()?.toLowerCase();
  if (EXTENSIONS.includes(extension)) return extension;
  return EXTENSIONS.find((name) => mimeType.includes(name)) ?? (mimeType.includes('mpeg') ? 'mp3' : 'webm');
}

/** True when the "speech" is probably Whisper filling in silence. */
export function isLikelySilence({ text = '', segments = [] }) {
  // Vowel signs in Indian scripts are marks (\p{M}); dropping them would mangle words.
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (SILENCE_PHRASES.has(normalized)) return true;

  const chances = segments.map((segment) => segment.no_speech_prob).filter((value) => typeof value === 'number');
  if (!chances.length || normalized.split(' ').length > 3) return false;
  return chances.reduce((sum, value) => sum + value, 0) / chances.length > 0.85;
}

async function transcribeOnce({ audio, mimeType, filename, language, prompt }) {
  const form = new FormData();
  form.append('file', new Blob([audio], { type: mimeType || 'audio/webm' }), filename);
  form.append('model', MODEL);
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  if (language) form.append('language', language);
  if (prompt) form.append('prompt', prompt);

  const base = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
  const response = await fetch(`${base}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`Whisper answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response.json();
}

/** Returns the spoken words, or '' when nothing could be heard. */
export async function transcribe({ audio, mimeType, originalName, languageCode }) {
  const filename = `recording.${audioExtension(mimeType, originalName)}`;
  const attempts = [{ language: languageCode }, { prompt: EXACT_WORDS_PROMPT }];
  for (const attempt of attempts) {
    const result = await transcribeOnce({ audio, mimeType, filename, ...attempt });
    if (!isLikelySilence(result)) return result.text.trim();
  }
  return '';
}
