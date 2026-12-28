import { Router } from 'express';
import multer from 'multer';
import { findLanguage } from '../../shared/languages.js';
import { getDatabaseHealth } from '../db.js';
import { fetchHealthUpdates } from '../lib/healthUpdates.js';
import { HttpError } from '../lib/http.js';
import { checkAi, isRealKey, providers } from '../lib/llm.js';
import { rateLimit } from '../lib/rateLimit.js';
import { transcribe } from '../lib/transcription.js';
import { MAX_UPLOAD_BYTES } from '../lib/uploads.js';

const MIN_AUDIO_BYTES = 1000;
const router = Router();

router.get('/health', async (_req, res) => {
  const [provider] = providers();
  res.json({
    success: true,
    status: {
      api: 'ok',
      database: await getDatabaseHealth(),
      ai: { configured: Boolean(provider), model: provider?.model ?? null },
      voice: { configured: isRealKey(process.env.GROQ_API_KEY) },
    },
  });
});

// For the site owner: which AI models answer right now, and why the others do not.
let lastCheck = { at: 0, models: null };
router.get('/health/ai', rateLimit({ name: 'ai-check', max: 10, minutes: 10 }), async (_req, res) => {
  if (Date.now() - lastCheck.at > 60_000) lastCheck = { at: Date.now(), models: checkAi() };
  const models = await lastCheck.models;
  res.json({
    success: true,
    working: models.some((model) => model.ok),
    models,
    keys: {
      GEMINI_API_KEY: isRealKey(process.env.GEMINI_API_KEY) ? 'set' : 'missing',
      GROQ_API_KEY: isRealKey(process.env.GROQ_API_KEY) ? 'set' : 'missing',
    },
  });
});

router.get('/health-updates', async (_req, res) => {
  const { items, fetchedAt } = await fetchHealthUpdates().catch(() => {
    throw new HttpError(502, 'WHO alerts cannot be loaded right now. Please try again later.');
  });
  res.set('Cache-Control', 'public, max-age=900, s-maxage=3600, stale-while-revalidate=86400');
  res.json({ success: true, items, fetchedAt: new Date(fetchedAt).toISOString() });
});

const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single('audio');

router.post('/transcribe', rateLimit({ name: 'voice', max: 60, minutes: 10 }), uploadAudio, async (req, res) => {
  if (!req.file) throw new HttpError(400, 'No recording was received. Please try again.');
  if (req.file.size < MIN_AUDIO_BYTES)
    throw new HttpError(400, 'That recording was too short. Please speak for at least 2 seconds.');
  if (!isRealKey(process.env.GROQ_API_KEY))
    throw new HttpError(503, 'Voice typing is not set up on this server yet. Please type your question.');
  try {
    const heard = await transcribe({
      audio: req.file.buffer,
      mimeType: req.file.mimetype,
      originalName: req.file.originalname,
      languageCode: findLanguage(req.body?.language)?.code,
    });
    res.json({ success: true, text: heard });
  } catch (error) {
    console.error('[voice]', error.message);
    throw new HttpError(502, 'We could not turn your voice into text just now. Please try again or type.');
  }
});

export default router;
