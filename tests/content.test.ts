import { describe, expect, it } from 'vitest';
import { RULES } from '../shared/triage.js';
import { LANGUAGES } from '../shared/languages.js';
import { CALL_FIRST, guidesEn, guidesHi, type GuideId } from '../src/content/firstAid';
import { en } from '../src/i18n/en';
import { findGuides } from '../src/pages/FirstAid';

const ids = Object.keys(guidesEn) as GuideId[];

describe('first aid guide', () => {
  it('has a page for every danger sign the triage rules can find', () => {
    for (const { id, guide } of RULES) expect(ids, `rule ${id}`).toContain(guide);
    for (const id of CALL_FIRST) expect(ids).toContain(id);
  });

  it.each(ids)('%s says the same in Hindi: same number of steps and warnings, same phone numbers', (id) => {
    const [english, hindi] = [guidesEn[id], guidesHi[id]];
    expect(hindi.steps).toHaveLength(english.steps.length);
    expect(hindi.avoid).toHaveLength(english.avoid.length);
    const numbers = (steps: string[]) => steps.map((step) => (step.match(/\d+/g) ?? []).sort().join());
    expect(numbers(hindi.steps)).toEqual(numbers(english.steps));
  });

  it.each(ids.filter((id) => CALL_FIRST.has(id)))('%s tells people to call', (id) => {
    expect(guidesEn[id].steps.join(' ')).toMatch(/\b(112|108)\b/);
  });

  it('is found by plain words, Hindi words and romanised Hindi', () => {
    expect(findGuides('burn', guidesEn)).toContain('burns');
    expect(findGuides('saanp ne kaat liya', guidesEn)[0]).toBe('snakebite');
    expect(findGuides('दौरा', guidesHi)).toContain('seizure');
    expect(findGuides('', guidesEn)).toEqual(ids);
    expect(findGuides('xyzzy', guidesEn)).toEqual([]);
  });
});

describe('interface languages', () => {
  it.each(LANGUAGES.filter(({ code }) => code !== 'en'))(
    '$name has every text, its own script and the right numbers',
    async ({ code }) => {
      const { copy } = await import(`../src/i18n/${code}.ts`);
      expect(Object.keys(copy)).toEqual(Object.keys(en));
      for (const [key, english] of Object.entries(en)) {
        const text = [copy[key]].flat().join(' ');
        expect(text.trim(), key).not.toBe('');
        expect(text.match(/\d+/g) ?? [], key).toEqual([english].flat().join(' ').match(/\d+/g) ?? []);
        if (key !== 'greeting') expect(text, key).toMatch(/\P{ASCII}/u);
      }
      expect(copy.greeting).toContain('{name}');
      expect(copy.quickPrompts).toHaveLength(3);
    },
  );
});
