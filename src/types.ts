import type { VitalType } from '../shared/vitals.js';

export type User = {
  id: string;
  username: string;
  email: string;
  age: string;
  gender: string;
  phone: string;
};

export type Urgency = 'none' | 'routine' | 'urgent' | 'emergency';
export type AuthMode = 'signin' | 'signup';

export type Conversation = { conversationId: string; preview: string; language: string; updatedAt: string };

export type Cause = {
  name: string;
  /** Rough chance in percent, 1 to 95. */
  chance: number;
  /** The chance in the answer before this one. */
  was?: number;
  why?: string;
  check?: string;
  serious?: boolean;
};

export type SavedMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: string;
  createdAt: string;
  urgency: Urgency;
  causes?: Cause[];
};

export type Reminder = {
  _id: string;
  label: string;
  description?: string;
  time?: string | null;
  repeat?: 'once' | 'daily' | 'weekly';
  startDate?: string | null;
  doneDates?: string[];
  createdAt: string;
};

export type Vital = {
  _id: string;
  type: VitalType;
  value: number;
  value2: number | null;
  note?: string;
  recordedAt: string;
};

export type ReportFinding = {
  name: string;
  value: string;
  range: string;
  status: 'low' | 'normal' | 'high' | 'unclear';
  meaning: string;
};

export type Report = {
  _id: string;
  filename: string;
  language: string;
  createdAt: string;
  explanation: {
    title: string;
    summary: string;
    findings: ReportFinding[];
    questions: string[];
    seeDoctorSoon: boolean;
  };
};

export type HealthAlert = { title: string; url: string; date: string; summary: string; source: string; india: boolean };

export type Stats = { conversations: number; reports: number; vitals: number; days: { date: string; count: number }[] };
