/**
 * Talks to the API. Requests go to the same website unless VITE_API_BASE_URL
 * is set. The session is an HttpOnly cookie, so no token is ever in reach of
 * page scripts.
 */
import type {
  Cause,
  Conversation,
  HealthAlert,
  Reminder,
  Report,
  SavedMessage,
  Stats,
  Urgency,
  User,
  Vital,
} from '../types';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const OFFLINE_MESSAGE = 'No internet connection. Please try again when you are back online.';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Fired when the server no longer recognises the session. */
export const SIGNED_OUT_EVENT = 'sn:signed-out';

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, { credentials: BASE_URL ? 'include' : 'same-origin', ...init });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }
  if (response.ok) return response;

  const body = await response.json().catch(() => null);
  if (response.status === 401 && path !== '/auth/signin') window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  throw new ApiError(body?.error ?? 'The server is not answering. Please try again in a minute.', response.status);
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const response = await send(path, {
    method,
    headers: body === undefined || form ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  return response.json();
}

const byId = (path: string, id: string) => `${path}/${encodeURIComponent(id)}`;

export type SignUpDetails = {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  age: string;
  gender: string;
};
export type ReminderDraft = { label: string; description: string; time: string; repeat: string; startDate: string };
export type VitalDraft = { type: string; value: number; value2?: number };

export const api = {
  me: () => call<{ user: User | null }>('GET', '/auth/me').then((data) => data.user),
  signIn: (username: string, password: string) =>
    call<{ user: User }>('POST', '/auth/signin', { username, password }).then((data) => data.user),
  signUp: (details: SignUpDetails) => call<{ user: User }>('POST', '/auth/signup', details).then((data) => data.user),
  signOut: () => call('POST', '/auth/signout'),

  updateProfile: (changes: Partial<User>) =>
    call<{ user: User }>('PATCH', '/account', changes).then((data) => data.user),
  changePassword: (currentPassword: string, newPassword: string) =>
    call('POST', '/account/password', { currentPassword, newPassword }),
  deleteAccount: (password: string) => call('DELETE', '/account', { password }),
  exportData: () => send('/account/export').then((response) => response.blob()),
  stats: () => call<{ stats: Stats }>('GET', '/account/stats').then((data) => data.stats),

  conversations: () =>
    call<{ conversations: Conversation[] }>('GET', '/chat/conversations').then((data) => data.conversations),
  conversation: (id: string) =>
    call<{ messages: SavedMessage[] }>('GET', byId('/chat/conversations', id)).then((data) => data.messages),
  deleteConversation: (id: string) => call('DELETE', byId('/chat/conversations', id)),

  reminders: () => call<{ reminders: Reminder[] }>('GET', '/reminders').then((data) => data.reminders),
  addReminder: (draft: ReminderDraft) =>
    call<{ reminder: Reminder }>('POST', '/reminders', draft).then((data) => data.reminder),
  tickReminder: (id: string, date: string, done: boolean) =>
    call<{ reminder: Reminder }>('PATCH', byId('/reminders', id), { date, done }).then((data) => data.reminder),
  deleteReminder: (id: string) => call('DELETE', byId('/reminders', id)),

  vitals: () => call<{ vitals: Vital[] }>('GET', '/vitals').then((data) => data.vitals),
  addVital: (draft: VitalDraft) => call<{ vital: Vital }>('POST', '/vitals', draft).then((data) => data.vital),
  deleteVital: (id: string) => call('DELETE', byId('/vitals', id)),

  reports: () => call<{ reports: Report[]; acceptsPhotos: boolean }>('GET', '/reports'),
  addReport: (file: Blob, filename: string, language: string) => {
    const form = new FormData();
    form.append('language', language);
    form.append('report', file, filename);
    return call<{ report: Report }>('POST', '/reports', form).then((data) => data.report);
  },
  deleteReport: (id: string) => call('DELETE', byId('/reports', id)),

  healthAlerts: () => call<{ items: HealthAlert[] }>('GET', '/health-updates').then((data) => data.items),

  transcribe: (audio: Blob, filename: string, language: string) => {
    const form = new FormData();
    form.append('language', language);
    form.append('audio', audio, filename);
    return call<{ text: string }>('POST', '/transcribe', form).then((data) => data.text);
  },
};

export type ChatResult = {
  conversationId: string;
  urgency: Urgency;
  suggestions: string[];
  causes?: Cause[];
  saved: boolean;
};
type ChatEvent = { text?: string; done?: ChatResult; error?: string };

/** Ask a question. `onText` runs for each piece of the reply as it arrives. */
export async function askQuestion(
  question: {
    message: string;
    language: string;
    conversationId: string | null;
    causes: Pick<Cause, 'name' | 'chance'>[];
    history: { role: string; content: string }[];
  },
  onText: (piece: string) => void,
  signal: AbortSignal,
): Promise<ChatResult> {
  const response = await send('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(question),
    signal,
  });

  let result: ChatResult | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as ChatEvent;
    if (event.error) throw new ApiError(event.error, 502);
    if (event.text) onText(event.text);
    if (event.done) result = event.done;
  };

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handle);
    }
    handle(buffer);
  } catch (error) {
    if (error instanceof ApiError || signal.aborted) throw error;
    throw new ApiError('The connection dropped before the answer finished. Please try again.', 0);
  }
  if (!result) throw new ApiError('The answer was cut off. Please try again.', 0);
  return result;
}
