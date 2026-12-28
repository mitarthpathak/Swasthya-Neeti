import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { normalizeLanguageName } from '../../shared/languages.js';
import { requireDatabase } from '../db.js';
import { answerHealthQuestion } from '../lib/healthChat.js';
import { HttpError, text } from '../lib/http.js';
import { AiError, isAiConfigured } from '../lib/llm.js';
import { rateLimit } from '../lib/rateLimit.js';
import { requireUser } from '../lib/sessions.js';
import { ChatMessage } from '../models.js';

const MAX_MESSAGE = 2000;
const HISTORY_TURNS = 10;
const router = Router();

function readHistory(value) {
  return (Array.isArray(value) ? value : [])
    .filter((item) => item?.role === 'user' || item?.role === 'assistant')
    .map((item) => ({ role: item.role, content: text(item.content, 3000) }))
    .filter((item) => item.content)
    .slice(-HISTORY_TURNS);
}

async function saveExchange({ user, conversationId, language, message, answer }) {
  const shared = { conversationId, userEmail: user.email, username: user.username, language };
  const now = Date.now();
  await ChatMessage.insertMany([
    // Distinct timestamps keep the question above its answer when the chat is reopened.
    { ...shared, id: randomUUID(), role: 'user', content: message, createdAt: new Date(now) },
    {
      ...shared,
      id: randomUUID(),
      role: 'assistant',
      content: answer.reply,
      model: answer.model,
      metadata: { urgency: answer.urgency, causes: answer.causes },
      createdAt: new Date(now + 1),
    },
  ]);
}

/** What to tell the person. Outside the live site it also tells the owner what to fix. */
function explain(error) {
  const reason = error instanceof AiError ? error.reason : null;
  const problem =
    reason === 'limit'
      ? 'The assistant has reached its limit for now. Please try again in a few minutes. In an emergency, call 112.'
      : 'The assistant could not answer just now. Please try again. In an emergency, call 112.';
  if (!(error instanceof AiError) || process.env.VERCEL_ENV === 'production') return problem;
  const tried = error.tried.map(({ provider, model, message }) => `- ${provider} (${model}): ${message}`).join('\n');
  return `${problem}\n\n**For the site owner** (not shown on the live site):\n\n${tried}`;
}

/** Streams newline-delimited JSON: {text} pieces, then one {done} or {error}. */
router.post('/chat', rateLimit({ name: 'chat', max: 60, minutes: 10 }), async (req, res) => {
  const message = text(req.body?.message, MAX_MESSAGE);
  if (!message) throw new HttpError(400, 'Please type or say your question first.');
  if (!isAiConfigured())
    throw new HttpError(
      503,
      'The assistant is not set up on this server yet. The first aid guide still works. In an emergency, call 112.',
    );

  const language = normalizeLanguageName(req.body?.language);
  const conversationId = text(req.body?.conversationId, 64) || randomUUID();
  const hangUp = new AbortController();
  res.on('close', () => hangUp.abort());

  const send = (event) => {
    if (!res.headersSent)
      res.set({
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Accel-Buffering': 'no',
      });
    res.write(`${JSON.stringify(event)}\n`);
  };

  try {
    const events = answerHealthQuestion({
      message,
      history: readHistory(req.body?.history),
      earlierCauses: req.body?.causes,
      language,
      user: req.user,
      signal: hangUp.signal,
    });
    for await (const event of events) {
      if (event.type === 'text') {
        send({ text: event.text });
        continue;
      }
      let saved = false;
      if (req.user) {
        saved = await saveExchange({ user: req.user, conversationId, language, message, answer: event }).then(
          () => true,
          (error) => (console.error('[chat] could not save:', error.message), false),
        );
      }
      send({
        done: { conversationId, urgency: event.urgency, suggestions: event.suggestions, causes: event.causes, saved },
      });
    }
  } catch (error) {
    if (hangUp.signal.aborted) return;
    console.error('[chat]', error.message);
    const problem = explain(error);
    if (!res.headersSent) throw new HttpError(502, problem);
    send({ error: problem });
  }
  res.end();
});

router.get('/chat/conversations', requireDatabase, requireUser, async (req, res) => {
  const conversations = await ChatMessage.aggregate([
    { $match: { userEmail: req.user.email, role: 'user' } },
    { $sort: { createdAt: 1 } },
    {
      $group: {
        _id: '$conversationId',
        preview: { $first: '$content' },
        language: { $last: '$language' },
        updatedAt: { $last: '$createdAt' },
      },
    },
    { $sort: { updatedAt: -1 } },
    { $limit: 50 },
    {
      $project: {
        _id: 0,
        conversationId: '$_id',
        preview: { $substrCP: ['$preview', 0, 140] },
        language: 1,
        updatedAt: 1,
      },
    },
  ]);
  res.json({ success: true, conversations });
});

router.get('/chat/conversations/:id', requireDatabase, requireUser, async (req, res) => {
  const messages = await ChatMessage.find({ userEmail: req.user.email, conversationId: req.params.id })
    .sort({ createdAt: 1 })
    .lean();
  if (!messages.length) throw new HttpError(404, 'This chat was not found.');
  res.json({
    success: true,
    messages: messages.map(({ id, role, content, language, createdAt, metadata }) => ({
      id,
      role,
      content,
      language,
      createdAt,
      urgency: metadata?.urgency ?? 'none',
      causes: metadata?.causes ?? [],
    })),
  });
});

router.delete('/chat/conversations/:id', requireDatabase, requireUser, async (req, res) => {
  const { deletedCount } = await ChatMessage.deleteMany({ userEmail: req.user.email, conversationId: req.params.id });
  res.json({ success: true, deletedCount });
});

export default router;
