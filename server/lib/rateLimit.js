import crypto from 'node:crypto';
import { connectToDatabase } from '../db.js';
import { RateLimit } from '../models.js';
import { HttpError } from './http.js';

// Fallback for when there is no database. Per process, so weaker on serverless.
const memory = new Map();

function countInMemory(key, expiresAt) {
  const now = Date.now();
  if (memory.size > 5000) for (const [id, entry] of memory) if (entry.expiresAt <= now) memory.delete(id);
  const entry = memory.get(key) ?? { count: 0, expiresAt: expiresAt.getTime() };
  entry.count += 1;
  memory.set(key, entry);
  return entry.count;
}

async function countHit(key, expiresAt) {
  try {
    if (await connectToDatabase()) {
      const row = await RateLimit.findByIdAndUpdate(
        key,
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, returnDocument: 'after' },
      ).lean();
      return row.count;
    }
  } catch (error) {
    console.error('[rate-limit] counting in memory:', error.message);
  }
  return countInMemory(key, expiresAt);
}

/**
 * Allow `max` requests per `minutes` for each caller.
 * Many phones in India share one mobile-network IP, so guest limits must stay generous.
 */
export function rateLimit({ name, max, minutes, by = (req) => (req.user ? `user:${req.user._id}` : `ip:${req.ip}`) }) {
  const windowMs = minutes * 60_000;
  return async (req, res, next) => {
    const slot = Math.floor(Date.now() / windowMs);
    const key = crypto
      .createHash('sha256')
      .update(`${name}|${by(req)}|${slot}`)
      .digest('hex');
    const expiresAt = new Date((slot + 1) * windowMs);
    if ((await countHit(key, expiresAt)) > max) {
      res.set('Retry-After', String(Math.ceil((expiresAt.getTime() - Date.now()) / 1000)));
      throw new HttpError(429, 'Too many tries in a short time. Please wait a few minutes. In an emergency, call 112.');
    }
    next();
  };
}
