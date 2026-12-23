import mongoose from 'mongoose';
import { VITAL_TYPES } from '../shared/vitals.js';

const { Schema } = mongoose;
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

export const User = model(
  'User',
  new Schema(
    {
      username: { type: String, required: true, unique: true, trim: true },
      email: { type: String, required: true, unique: true, trim: true, lowercase: true },
      age: { type: String, required: true },
      gender: { type: String, required: true, trim: true },
      phone: { type: String, default: '', trim: true },
      passwordHash: { type: String, required: true },
    },
    { timestamps: true },
  ),
);

/** Sign-in sessions. Only a hash of the cookie is stored; MongoDB removes expired rows itself. */
export const Session = model(
  'Session',
  new Schema({
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  }),
);

export const RateLimit = model(
  'RateLimit',
  new Schema({
    _id: String,
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 },
  }),
);

const chatMessageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    conversationId: { type: String, required: true, index: true },
    userEmail: { type: String, default: null },
    username: { type: String, default: null },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    language: { type: String, default: 'English' },
    content: { type: String, required: true },
    model: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
chatMessageSchema.index({ userEmail: 1, createdAt: -1 });
chatMessageSchema.index({ userEmail: 1, conversationId: 1, createdAt: 1 });
export const ChatMessage = model('ChatMessage', chatMessageSchema);

export const Reminder = model(
  'Reminder',
  new Schema({
    userEmail: { type: String, required: true, index: true },
    label: { type: String, required: true },
    description: { type: String, default: '' },
    // Reminders made before v2 have no time; they stay as plain notes.
    time: { type: String, default: null },
    repeat: { type: String, enum: ['once', 'daily', 'weekly'], default: 'once' },
    startDate: { type: String, default: null },
    doneDates: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now },
  }),
);

const vitalSchema = new Schema({
  userEmail: { type: String, required: true },
  type: { type: String, enum: VITAL_TYPES, required: true },
  value: { type: Number, required: true },
  value2: { type: Number, default: null },
  note: { type: String, default: '' },
  recordedAt: { type: Date, default: Date.now },
});
vitalSchema.index({ userEmail: 1, recordedAt: -1 });
export const Vital = model('Vital', vitalSchema);

const reportSchema = new Schema({
  userEmail: { type: String, required: true },
  filename: { type: String, required: true },
  language: { type: String, default: 'English' },
  explanation: { type: Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now },
});
reportSchema.index({ userEmail: 1, createdAt: -1 });
export const Report = model('Report', reportSchema);

/** Everything stored about a person, keyed by email. Drives both data export and account deletion. */
export const PERSONAL_COLLECTIONS = { chats: ChatMessage, reminders: Reminder, vitals: Vital, reports: Report };
