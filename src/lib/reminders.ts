import type { Reminder } from '../types';
import { dayKey, fromDayKey } from './dates';

const startDay = (reminder: Reminder) => reminder.startDate || dayKey(new Date(reminder.createdAt));

/** Reminders saved before version 2 have no time and never come due. */
export function isDueOn(reminder: Reminder, day: string) {
  if (!reminder.time) return false;
  const start = startDay(reminder);
  if (day < start) return false;
  if (reminder.repeat === 'daily') return true;
  if (reminder.repeat === 'weekly') return fromDayKey(day).getDay() === fromDayKey(start).getDay();
  return day === start;
}

export const isDoneOn = (reminder: Reminder, day: string) => reminder.doneDates?.includes(day) ?? false;

export function describeSchedule(reminder: Reminder) {
  if (!reminder.time) return 'Note, no time set';
  const [hours, minutes] = reminder.time.split(':').map(Number);
  const time = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (reminder.repeat === 'daily') return `Every day at ${time}`;
  const start = fromDayKey(startDay(reminder));
  if (reminder.repeat === 'weekly') return `Every ${start.toLocaleDateString('en-IN', { weekday: 'long' })} at ${time}`;
  return `${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} at ${time}`;
}

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Calendar lines may hold at most 75 bytes; longer ones continue on a line starting with a space. */
function foldLine(line: string) {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let part = '';
  for (const character of line) {
    if (encoder.encode(part + character).length > 73) {
      parts.push(part);
      part = '';
    }
    part += character;
  }
  return [...parts, part].join('\r\n ');
}

/**
 * A calendar file for the phone's own calendar app. Its alarm rings even when
 * this website is closed and there is no internet, which a web page cannot do.
 */
export function toCalendarFile(reminder: Reminder) {
  const start = `${startDay(reminder).replaceAll('-', '')}T${(reminder.time ?? '09:00').replace(':', '')}00`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Swasthya-Neeti//Reminders//EN',
    'BEGIN:VEVENT',
    `UID:${reminder._id}@swasthya-neeti`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${start}`, // No zone: rings at this time wherever the phone is.
    'DURATION:PT10M',
    ...(reminder.repeat === 'daily' ? ['RRULE:FREQ=DAILY'] : []),
    ...(reminder.repeat === 'weekly' ? ['RRULE:FREQ=WEEKLY'] : []),
    `SUMMARY:${escapeText(reminder.label)}`,
    ...(reminder.description ? [`DESCRIPTION:${escapeText(reminder.description)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    `DESCRIPTION:${escapeText(reminder.label)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
