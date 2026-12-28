import crypto from 'node:crypto';
import { connectToDatabase, isDatabaseConfigured } from '../db.js';
import { Session, User } from '../models.js';
import { HttpError } from './http.js';
import { allowedOrigins } from './origins.js';

const COOKIE = 'sn_session';
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

function cookieOptions() {
  // A frontend on another domain only receives cookies marked SameSite=None.
  const crossSite = allowedOrigins().length > 0;
  const secure = crossSite || process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return { httpOnly: true, secure, sameSite: crossSite ? 'none' : 'lax', path: '/api' };
}

function readToken(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE && /^[\w-]{20,100}$/.test(value ?? '')) return value;
  }
  return null;
}

export async function startSession(res, user) {
  const token = crypto.randomBytes(32).toString('base64url');
  await Session.create({ tokenHash: hash(token), userId: user._id, expiresAt: new Date(Date.now() + LIFETIME_MS) });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: LIFETIME_MS });
}

export async function endSession(req, res) {
  const token = readToken(req);
  if (token) await Session.deleteOne({ tokenHash: hash(token) });
  res.clearCookie(COOKIE, cookieOptions());
}

/** Sets req.user from the session cookie, or null for guests. Never rejects a guest. */
export async function loadUser(req, _res, next) {
  req.user = null;
  const token = readToken(req);
  if (token && isDatabaseConfigured()) {
    try {
      await connectToDatabase();
      const session = await Session.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } }).lean();
      if (session) req.user = await User.findById(session.userId).lean();
    } catch (error) {
      // Chat must keep working for guests when storage is down.
      console.error('[session] lookup failed:', error.message);
      req.sessionLookupFailed = true;
    }
  }
  next();
}

export function requireUser(req, _res, next) {
  if (req.sessionLookupFailed)
    throw new HttpError(503, 'We could not reach our storage. Please try again in a minute.');
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  next();
}
