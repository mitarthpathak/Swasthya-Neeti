/** Reminders, health readings and explained reports: all private to the signed-in person. */
import { Router } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { normalizeLanguageName } from '../../shared/languages.js';
import { VITALS, VITAL_TYPES } from '../../shared/vitals.js';
import { requireDatabase } from '../db.js';
import { HttpError, text } from '../lib/http.js';
import { canReadPhotos, isAiConfigured } from '../lib/llm.js';
import { rateLimit } from '../lib/rateLimit.js';
import { explainReport } from '../lib/reports.js';
import { requireUser } from '../lib/sessions.js';
import { MAX_UPLOAD_BYTES } from '../lib/uploads.js';
import { Reminder, Report, Vital } from '../models.js';

const router = Router();
const signedIn = [requireDatabase, requireUser];
const isDay = (value) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value);

function ownRecord(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'This item was not found.');
  return { _id: req.params.id, userEmail: req.user.email };
}

async function deleteOwn(model, req, res) {
  const { deletedCount } = await model.deleteOne(ownRecord(req));
  if (!deletedCount) throw new HttpError(404, 'This item was not found.');
  res.json({ success: true });
}

/* Reminders */

router.get('/reminders', signedIn, async (req, res) => {
  const reminders = await Reminder.find({ userEmail: req.user.email }, { userEmail: 0, __v: 0 })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  res.json({ success: true, reminders });
});

router.post('/reminders', signedIn, async (req, res) => {
  const body = req.body ?? {};
  const label = text(body.label, 120);
  const time = text(body.time) || null;
  const startDate = text(body.startDate) || null;
  if (!label) throw new HttpError(400, 'Please write what to remind you about.');
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'Please choose a valid time.');
  if (startDate && !isDay(startDate)) throw new HttpError(400, 'Please choose a valid date.');
  const reminder = await Reminder.create({
    userEmail: req.user.email,
    label,
    description: text(body.description, 500),
    time,
    startDate,
    repeat: ['once', 'daily', 'weekly'].includes(body.repeat) ? body.repeat : 'once',
  });
  res.status(201).json({ success: true, reminder });
});

/** Tick a reminder off for one day, or untick it. */
router.patch('/reminders/:id', signedIn, async (req, res) => {
  const day = text(req.body?.date);
  if (!isDay(day) || typeof req.body?.done !== 'boolean')
    throw new HttpError(400, 'The request could not be understood.');
  const owned = ownRecord(req);
  await Reminder.updateOne(owned, { $pull: { doneDates: day } });
  if (req.body.done) await Reminder.updateOne(owned, { $push: { doneDates: { $each: [day], $slice: -60 } } });
  const reminder = await Reminder.findOne(owned, { userEmail: 0, __v: 0 }).lean();
  if (!reminder) throw new HttpError(404, 'This item was not found.');
  res.json({ success: true, reminder });
});

router.delete('/reminders/:id', signedIn, (req, res) => deleteOwn(Reminder, req, res));

/* Health readings */

router.get('/vitals', signedIn, async (req, res) => {
  const vitals = await Vital.find({ userEmail: req.user.email }, { userEmail: 0, __v: 0 })
    .sort({ recordedAt: -1 })
    .limit(500)
    .lean();
  res.json({ success: true, vitals });
});

router.post('/vitals', signedIn, async (req, res) => {
  const { type, value, value2, note } = req.body ?? {};
  if (!VITAL_TYPES.includes(type)) throw new HttpError(400, 'Please choose what you measured.');
  const spec = VITALS[type];
  const within = (number, { min, max }) =>
    typeof number === 'number' && Number.isFinite(number) && number >= min && number <= max;
  if (!within(value, spec))
    throw new HttpError(400, `${spec.label} should be between ${spec.min} and ${spec.max} ${spec.unit}.`);
  if (spec.secondary && !(within(value2, spec.secondary) && value2 < value)) {
    throw new HttpError(400, 'Please enter both blood pressure numbers, the bigger one first, such as 120 and 80.');
  }
  const vital = await Vital.create({
    userEmail: req.user.email,
    type,
    value,
    value2: spec.secondary ? value2 : null,
    note: text(note, 200),
  });
  res.status(201).json({ success: true, vital });
});

router.delete('/vitals/:id', signedIn, (req, res) => deleteOwn(Vital, req, res));

/* Reports */

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const uploadReport = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single('report');

router.get('/reports', signedIn, async (req, res) => {
  const reports = await Report.find({ userEmail: req.user.email }, { userEmail: 0, __v: 0 })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json({ success: true, reports, acceptsPhotos: canReadPhotos() });
});

router.post(
  '/reports',
  signedIn,
  rateLimit({ name: 'reports', max: 15, minutes: 60 }),
  uploadReport,
  async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Please choose a report first.');
    const { buffer, mimetype, originalname } = req.file;
    const isPdf = mimetype === 'application/pdf';
    if (!isPdf && !PHOTO_TYPES.includes(mimetype))
      throw new HttpError(415, 'Please choose a PDF or a photo (JPG or PNG).');
    if (!isAiConfigured()) throw new HttpError(503, 'The report reader is not set up on this server yet.');
    if (!isPdf && !canReadPhotos())
      throw new HttpError(415, 'Photos cannot be read on this server yet. Please choose a PDF.');

    const language = normalizeLanguageName(req.body?.language);
    const explanation = await explainReport({ buffer, mimeType: mimetype, language });
    // The paper itself is not kept, only the explanation.
    const report = await Report.create({
      userEmail: req.user.email,
      filename: text(originalname, 160) || 'report',
      language,
      explanation,
    });
    res.status(201).json({ success: true, report });
  },
);

router.delete('/reports/:id', signedIn, (req, res) => deleteOwn(Report, req, res));

export default router;
