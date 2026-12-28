import { describe, expect, it, vi, afterEach } from 'vitest';
import { askQuestion } from '../src/lib/api';
import { dayKey, fromDayKey } from '../src/lib/dates';
import { describeSchedule, isDueOn, toCalendarFile } from '../src/lib/reminders';
import { parseHash } from '../src/lib/route';
import { speakable } from '../src/lib/speech';
import { niceTicks } from '../src/components/health/charts';
import type { Reminder } from '../src/types';

const reminder = (changes: Partial<Reminder>): Reminder => ({
  _id: 'r1',
  label: 'Tablet',
  time: '08:00',
  repeat: 'once',
  startDate: '2026-03-02',
  createdAt: '2026-03-01T10:00:00Z',
  ...changes,
});

describe('reminders', () => {
  it('knows which days a reminder is due', () => {
    expect(isDueOn(reminder({}), '2026-03-02')).toBe(true);
    expect(isDueOn(reminder({}), '2026-03-03')).toBe(false);
    expect(isDueOn(reminder({ repeat: 'daily' }), '2026-03-01')).toBe(false);
    expect(isDueOn(reminder({ repeat: 'daily' }), '2027-01-01')).toBe(true);
    expect(isDueOn(reminder({ repeat: 'weekly' }), '2026-03-09')).toBe(true);
    expect(isDueOn(reminder({ repeat: 'weekly' }), '2026-03-10')).toBe(false);
    expect(isDueOn(reminder({ time: null, repeat: 'daily' }), '2026-03-09')).toBe(false);
  });

  it('describes the schedule in words', () => {
    expect(describeSchedule(reminder({ repeat: 'daily' }))).toMatch(/^Every day at 8:00/);
    expect(describeSchedule(reminder({ repeat: 'weekly' }))).toMatch(/^Every Monday at/);
    expect(describeSchedule(reminder({ time: null }))).toBe('Note, no time set');
  });

  it('writes a calendar file that calendar apps accept', () => {
    const file = toCalendarFile(
      reminder({
        label: 'Tablet; after food, with water',
        description: 'दवा खाने के बाद लें और खूब पानी पिएँ, रोज़ सुबह नाश्ते के ठीक बाद\nLine two',
        repeat: 'daily',
      }),
    );
    expect(file).toContain('DTSTART:20260302T080000\r\n');
    expect(file).toContain('RRULE:FREQ=DAILY\r\n');
    expect(file).toContain('SUMMARY:Tablet\\; after food\\, with water\r\n');
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(file.replaceAll('\r\n ', '')).toContain('नाश्ते के ठीक बाद\\nLine two');
  });
});

describe('small helpers', () => {
  it('round-trips a day in local time', () => {
    expect(dayKey(fromDayKey('2026-01-05'))).toBe('2026-01-05');
  });
  it('keeps old links working', () => {
    expect(parseHash('#chatpage').page).toBe('chat');
    expect(parseHash('#chat-page').page).toBe('about-chat');
    expect(parseHash('#low-resources').page).toBe('lite');
    expect(parseHash('#first-aid/burns')).toEqual({ page: 'first-aid', detail: 'burns' });
    expect(parseHash('#constructor').page).toBe('home');
    expect(parseHash('').page).toBe('home');
  });
  it('removes marks before reading aloud', () => {
    expect(speakable('**Call 112** now.\n\n- Rest\n- *Drink* water 💧')).toBe('Call 112 now.\n\nRest\nDrink water');
  });
  it('picks round chart ticks that cover the data', () => {
    expect(niceTicks(0, 4)).toEqual([0, 1, 2, 3, 4]);
    for (const [low, high] of [
      [97.2, 103.9],
      [60, 190],
      [5, 5.01],
      [0, 137],
    ]) {
      const ticks = niceTicks(low, high);
      expect(ticks[0]).toBeLessThanOrEqual(low);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(high);
      expect(ticks.length).toBeLessThanOrEqual(7);
    }
  });
});

describe('reading a streamed answer', () => {
  afterEach(() => vi.unstubAllGlobals());
  const question = { message: 'hi', language: 'English', conversationId: null, causes: [], history: [] };
  const respond = (bytes: Uint8Array[]) =>
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          new ReadableStream({
            start(stream) {
              bytes.forEach((part) => stream.enqueue(part));
              stream.close();
            },
          }),
        ),
    );
  const encode = (text: string) => new TextEncoder().encode(text);

  it('joins pieces split in the middle of a line and of a Hindi letter', async () => {
    const all = encode(
      '{"text":"नमस्ते "}\n{"text":"जी"}\n{"done":{"conversationId":"c1","urgency":"routine","suggestions":[],"saved":false}}\n',
    );
    respond([all.slice(0, 11), all.slice(11, 13), all.slice(13, 60), all.slice(60)]);
    let text = '';
    const result = await askQuestion(
      question,
      (piece) => {
        text += piece;
      },
      new AbortController().signal,
    );
    expect(text).toBe('नमस्ते जी');
    expect(result.conversationId).toBe('c1');
  });
  it('reports an error sent half way', async () => {
    respond([encode('{"text":"a"}\n{"error":"The assistant is busy."}\n')]);
    await expect(askQuestion(question, () => {}, new AbortController().signal)).rejects.toThrow(
      'The assistant is busy.',
    );
  });
  it('never treats a cut-off answer as complete', async () => {
    respond([encode('{"text":"Do not')]);
    await expect(askQuestion(question, () => {}, new AbortController().signal)).rejects.toThrow();
  });
});
