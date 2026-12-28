import { Router } from 'express';
import { requireDatabase } from '../db.js';
import { HttpError, text } from '../lib/http.js';
import { hashPassword, verifyPassword } from '../lib/passwords.js';
import { rateLimit } from '../lib/rateLimit.js';
import { endSession, requireUser, startSession } from '../lib/sessions.js';
import { ChatMessage, PERSONAL_COLLECTIONS, Report, Session, User, Vital } from '../models.js';

const GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];

const router = Router();
const password = (value) => (typeof value === 'string' ? value.slice(0, 200) : '');

const publicUser = (user) => ({
  id: String(user._id),
  username: user.username,
  email: user.email,
  age: user.age,
  gender: user.gender,
  phone: user.phone ?? '',
});

function readAge(value) {
  const age = Number(text(String(value ?? '')));
  if (!Number.isInteger(age) || age < 1 || age > 120) throw new HttpError(400, 'Please enter a valid age.');
  return String(age);
}

function readGender(value) {
  if (!GENDERS.includes(value)) throw new HttpError(400, 'Please select a valid gender.');
  return value;
}

function checkNewPassword(value) {
  if (value.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
}

router.post('/auth/signup', requireDatabase, rateLimit({ name: 'signup', max: 30, minutes: 60 }), async (req, res) => {
  const body = req.body ?? {};
  const username = text(body.username, 60);
  const email = text(body.email, 254).toLowerCase();
  const secret = password(body.password);

  if (!username || !email || !secret) throw new HttpError(400, 'Please fill in all fields.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  checkNewPassword(secret);
  if (secret !== password(body.confirmPassword)) throw new HttpError(400, 'Passwords do not match.');
  const age = readAge(body.age);
  const gender = readGender(body.gender);

  const taken = new HttpError(409, 'Username or email already exists. Please sign in.');
  if (await User.exists({ $or: [{ username }, { email }] })) throw taken;
  let user;
  try {
    user = await User.create({ username, email, age, gender, passwordHash: await hashPassword(secret) });
  } catch (error) {
    if (error.code === 11000) throw taken; // Two sign-ups at the same moment.
    throw error;
  }
  await startSession(res, user);
  res.status(201).json({ success: true, user: publicUser(user) });
});

const signinLimit = rateLimit({
  name: 'signin',
  max: 10,
  minutes: 15,
  by: (req) => `${req.ip}|${text(req.body?.username).toLowerCase()}`,
});

router.post('/auth/signin', requireDatabase, signinLimit, async (req, res) => {
  const login = text(req.body?.username, 254);
  const secret = password(req.body?.password);
  if (!login || !secret) throw new HttpError(400, 'Username and password are required.');

  const user = (await User.findOne({ username: login })) ?? (await User.findOne({ email: login.toLowerCase() }));
  if (!(await verifyPassword(secret, user?.passwordHash))) throw new HttpError(401, 'Invalid username or password.');
  await startSession(res, user);
  res.json({ success: true, user: publicUser(user) });
});

router.post('/auth/signout', requireDatabase, async (req, res) => {
  await endSession(req, res);
  res.json({ success: true });
});

/** Who is signed in. Guests get null, not an error. */
router.get('/auth/me', (req, res) => {
  if (req.sessionLookupFailed)
    throw new HttpError(503, 'We could not reach our storage. Please try again in a minute.');
  res.json({ success: true, user: req.user ? publicUser(req.user) : null });
});

router.patch('/account', requireDatabase, requireUser, async (req, res) => {
  const body = req.body ?? {};
  const changes = {};
  if (body.age !== undefined) changes.age = readAge(body.age);
  if (body.gender !== undefined) changes.gender = readGender(body.gender);
  if (body.phone !== undefined) {
    changes.phone = text(body.phone, 20);
    if (changes.phone && !/^\+?[\d\s-]{7,16}$/.test(changes.phone))
      throw new HttpError(400, 'Please enter a valid phone number.');
  }
  const user = await User.findByIdAndUpdate(req.user._id, changes, { returnDocument: 'after' });
  res.json({ success: true, user: publicUser(user) });
});

const passwordLimit = rateLimit({ name: 'password', max: 10, minutes: 15 });

async function confirmPassword(req, value) {
  if (!(await verifyPassword(password(value), req.user.passwordHash)))
    throw new HttpError(403, 'Your current password is not correct.');
}

router.post('/account/password', requireDatabase, requireUser, passwordLimit, async (req, res) => {
  const next = password(req.body?.newPassword);
  checkNewPassword(next);
  await confirmPassword(req, req.body?.currentPassword);
  await User.updateOne({ _id: req.user._id }, { passwordHash: await hashPassword(next) });
  // Sign out every device, then sign this one back in.
  await Session.deleteMany({ userId: req.user._id });
  await startSession(res, req.user);
  res.json({ success: true });
});

/** Totals and daily activity for the dashboard. */
router.get('/account/stats', requireDatabase, requireUser, async (req, res) => {
  const userEmail = req.user.email;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const indianDay = (time) => new Date(time + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const dates = Array.from({ length: 30 }, (_, index) => indianDay(Date.now() - (29 - index) * DAY_MS));
  const since = new Date(`${dates[0]}T00:00:00+05:30`);
  const [conversations, reports, vitals, days] = await Promise.all([
    ChatMessage.distinct('conversationId', { userEmail }),
    Report.countDocuments({ userEmail }),
    Vital.countDocuments({ userEmail }),
    ChatMessage.aggregate([
      { $match: { userEmail, role: 'user', createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Kolkata' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);
  const counts = new Map(days.map((day) => [day._id, day.count]));
  res.json({
    success: true,
    stats: {
      conversations: conversations.length,
      reports,
      vitals,
      days: dates.map((date) => ({ date, count: counts.get(date) ?? 0 })),
    },
  });
});

/** Everything we hold about this person, as a file. */
router.get('/account/export', requireDatabase, requireUser, async (req, res) => {
  const data = { exportedAt: new Date().toISOString(), profile: publicUser(req.user) };
  for (const [name, model] of Object.entries(PERSONAL_COLLECTIONS)) {
    data[name] = await model.find({ userEmail: req.user.email }, { _id: 0, __v: 0, userEmail: 0 }).lean();
  }
  res.set('Content-Disposition', 'attachment; filename="swasthya-neeti-data.json"');
  res.type('json').send(JSON.stringify(data, null, 2));
});

router.delete('/account', requireDatabase, requireUser, passwordLimit, async (req, res) => {
  await confirmPassword(req, req.body?.password);
  // Records first: if this stops half way, the person can still sign in and try again.
  for (const model of Object.values(PERSONAL_COLLECTIONS)) await model.deleteMany({ userEmail: req.user.email });
  await endSession(req, res);
  await Session.deleteMany({ userId: req.user._id });
  await User.deleteOne({ _id: req.user._id });
  res.json({ success: true });
});

export default router;
