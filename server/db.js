import mongoose from 'mongoose';
import { HttpError } from './lib/http.js';

// One connection promise per process: serverless instances reuse it while warm.
let connecting = null;
let failedAt = 0;
const RETRY_AFTER_MS = 15_000;

function mongoUri() {
  const { MONGO_URI, MONGO_URL, MONGODB_URI, MONGO_DB_URI } = process.env;
  const uri = MONGO_URI || MONGO_URL || MONGODB_URI || MONGO_DB_URI || '';
  return uri.includes('USER:PASSWORD@HOST') ? '' : uri; // Untouched copy of .env.example.
}

export const isDatabaseConfigured = () => Boolean(mongoUri());
const isDatabaseReady = () => mongoose.connection.readyState === 1;

export async function connectToDatabase() {
  if (!isDatabaseConfigured()) return false;
  if (isDatabaseReady()) return true;

  // While storage is down, fail fast instead of making every guest wait 5 seconds.
  if (Date.now() - failedAt < RETRY_AFTER_MS) throw new Error('MongoDB was unreachable a moment ago');

  connecting ??= mongoose
    .connect(mongoUri(), { bufferCommands: false, serverSelectionTimeoutMS: 5000 })
    .catch((error) => {
      failedAt = Date.now();
      throw error;
    })
    .finally(() => {
      connecting = null;
    });
  await connecting;
  return true;
}

/** Middleware for routes that cannot work without storage. */
export async function requireDatabase(_req, _res, next) {
  if (!isDatabaseConfigured()) {
    throw new HttpError(503, 'Accounts are not available right now. You can still chat without signing in.');
  }
  try {
    await connectToDatabase();
  } catch (error) {
    console.error('[db] connection failed:', error.message);
    throw new HttpError(503, 'We could not reach our storage. Please try again in a minute.');
  }
  next();
}

export async function getDatabaseHealth() {
  if (!isDatabaseConfigured()) return { connected: false, reason: 'not configured' };
  try {
    await connectToDatabase();
    await mongoose.connection.db.admin().command({ ping: 1 });
    return { connected: true };
  } catch (error) {
    console.error('[db] health check failed:', error.message);
    return { connected: false, reason: 'connection failed' };
  }
}
