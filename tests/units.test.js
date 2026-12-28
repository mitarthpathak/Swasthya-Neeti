import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReplySplitter } from '../server/lib/healthChat.js';
import { parseOutbreaks } from '../server/lib/healthUpdates.js';
import { providers } from '../server/lib/llm.js';
import { hashPassword, verifyPassword } from '../server/lib/passwords.js';
import { audioExtension, isLikelySilence } from '../server/lib/transcription.js';
import { assessVital } from '../shared/vitals.js';

describe('ReplySplitter', () => {
  const run = (text, size) => {
    const splitter = new ReplySplitter();
    let visible = '';
    for (let at = 0; at < text.length; at += size) visible += splitter.push(text.slice(at, at + size));
    const { rest, ...meta } = splitter.finish();
    return { visible: visible + rest, ...meta };
  };

  it('hides the JSON however the text is cut up', () => {
    const text = 'Drink water [1] [[note]].\n[[META]]{"urgency":"urgent","suggestions":["Yes","No","Since today"]}';
    for (let size = 1; size <= text.length; size += 1) {
      expect(run(text, size)).toEqual({
        visible: 'Drink water [1] [[note]].\n',
        urgency: 'urgent',
        suggestions: ['Yes', 'No', 'Since today'],
        causes: [],
      });
    }
  });

  it('keeps the whole reply when the model forgets the marker', () => {
    expect(run('Rest well [[ME', 3)).toEqual({
      visible: 'Rest well [[ME',
      urgency: 'none',
      suggestions: [],
      causes: [],
    });
  });

  it('survives broken or hostile JSON', () => {
    expect(run('Hi[[META]]{"urgency":', 4)).toEqual({ visible: 'Hi', urgency: 'none', suggestions: [], causes: [] });
    expect(run('Hi[[META]]{"urgency":"relax","suggestions":[1,"",{"a":1},"ok"]}', 4)).toEqual({
      visible: 'Hi',
      urgency: 'none',
      suggestions: ['ok'],
      causes: [],
    });
  });

  it('keeps only sensible possible causes, most likely first and never certain', () => {
    const meta = {
      causes: [
        { name: ' Flu ', chance: 20.4, serious: true },
        { name: 'Cold', chance: 100, why: ' You\n sneeze. ', check: 7 },
        { name: 'cold', chance: 9 },
        { name: '', chance: 5 },
        { name: 'X', chance: '50' },
        { name: 'Y', chance: -3 },
        null,
      ],
    };
    expect(run(`Hi[[META]]${JSON.stringify(meta)}`, 5).causes).toEqual([
      { name: 'Cold', chance: 95, why: 'You sneeze.', check: '', serious: false },
      { name: 'Flu', chance: 20, why: '', check: '', serious: true },
    ]);
  });
});

describe('providers', () => {
  afterEach(() => vi.unstubAllEnvs());
  const setup = (env) => {
    for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GROQ_API_KEY', 'GROQ_MODEL'])
      vi.stubEnv(name, env[name] ?? '');
    return providers().map((provider) => `${provider.name}:${provider.model}`);
  };

  it('tries Gemini first and keeps Groq as backup', () => {
    expect(setup({ GEMINI_API_KEY: 'a', GROQ_API_KEY: 'b' })).toEqual([
      'gemini:gemini-3.5-flash-lite',
      'groq:openai/gpt-oss-120b',
    ]);
  });
  it('replaces models that were switched off', () => {
    expect(setup({ GROQ_API_KEY: 'b', GROQ_MODEL: 'groq/compound-mini' })).toEqual(['groq:openai/gpt-oss-120b']);
  });
  it('respects a model that is still alive', () => {
    expect(setup({ GROQ_API_KEY: 'b', GROQ_MODEL: 'openai/gpt-oss-20b' })).toEqual(['groq:openai/gpt-oss-20b']);
  });
  it('ignores placeholders copied from .env.example', () => {
    expect(setup({ GEMINI_API_KEY: 'your_gemini_api_key_here' })).toEqual([]);
  });
});

describe('passwords', () => {
  it('accepts the right password only', async () => {
    const stored = await hashPassword('correct horse');
    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('wrong', stored)).toBe(false);
    expect(await verifyPassword('anything', undefined)).toBe(false);
    expect(await verifyPassword('anything', 'damaged')).toBe(false);
  });
  it('still accepts passwords saved by version 1', async () => {
    const { scryptSync } = await import('node:crypto');
    expect(await verifyPassword('secret1', `abcd1234:${scryptSync('secret1', 'abcd1234', 64).toString('hex')}`)).toBe(
      true,
    );
  });
});

describe('voice', () => {
  it('drops phrases Whisper invents for silence', () => {
    expect(isLikelySilence({ text: 'Thank you.' })).toBe(true);
    expect(isLikelySilence({ text: ' ' })).toBe(true);
    expect(isLikelySilence({ text: 'hmm', segments: [{ no_speech_prob: 0.95 }] })).toBe(true);
  });
  it('keeps real speech in any script', () => {
    expect(isLikelySilence({ text: 'fever', segments: [{ no_speech_prob: 0.1 }] })).toBe(false);
    expect(isLikelySilence({ text: 'मुझे दो दिन से बुखार है', segments: [{ no_speech_prob: 0.9 }] })).toBe(false);
  });
  it('names the file by its real type', () => {
    expect(audioExtension('audio/mp4', 'blob')).toBe('mp4');
    expect(audioExtension('audio/mpeg', '')).toBe('mp3');
    expect(audioExtension('', '')).toBe('webm');
  });
});

describe('assessVital', () => {
  it.each([
    ['temperature', 98.6, null, 'ok'],
    ['temperature', 100.4, null, 'watch'],
    ['temperature', 104, null, 'urgent'],
    ['bloodPressure', 118, 76, 'ok'],
    ['bloodPressure', 138, 80, 'watch'],
    ['bloodPressure', 142, 85, 'watch'],
    ['bloodPressure', 130, 92, 'watch'],
    ['bloodPressure', 150, 122, 'urgent'],
    ['oxygen', 97, null, 'ok'],
    ['oxygen', 92, null, 'urgent'],
    ['oxygen', 88, null, 'emergency'],
    ['sugar', 50, null, 'emergency'],
    ['sugar', 65, null, 'urgent'],
    ['sugar', 100, null, 'ok'],
    ['sugar', 320, null, 'urgent'],
    ['weight', 60, null, 'info'],
  ])('%s %s/%s is %s', (type, value, value2, level) => {
    expect(assessVital(type, value, value2).level).toBe(level);
  });
});

it('parseOutbreaks puts India first and strips markup', () => {
  const row = (Title, day, Summary) => ({ Title, ItemDefaultUrl: `/${Title}`, PublicationDateAndTime: day, Summary });
  const items = parseOutbreaks({
    value: [
      row('Mpox - Congo', '2026-12-20', '<p>Cases&nbsp;rise</p>'),
      row('Nipah - India', '2026-12-18', 'x'),
      { ItemDefaultUrl: '/no-title' },
    ],
  });
  expect(items.map((item) => item.title)).toEqual(['Nipah - India', 'Mpox - Congo']);
  expect(items[1].summary).toBe('Cases rise');
  expect(items[0].url).toBe('https://www.who.int/emergencies/disease-outbreak-news/item/Nipah - India');
  expect(parseOutbreaks(null)).toEqual([]);
});
