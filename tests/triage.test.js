import { describe, expect, it } from 'vitest';
import { assessMessage, maxUrgency } from '../shared/triage.js';

const ids = (message) => assessMessage(message).matches.map((match) => match.id);

describe('assessMessage finds emergencies', () => {
  it.each([
    ['I have chest pain and sweating', 'chest_pain'],
    ['pain in my left chest since morning', 'chest_pain'],
    ['mere seene me dard ho raha hai', 'chest_pain'],
    ['chhati mein bahut dard hai', 'chest_pain'],
    ['पिताजी को सीने में दर्द है', 'chest_pain'],
    ["my son can't breathe", 'breathing'],
    ['my son can’t breathe', 'breathing'],
    ['He has trouble breathing', 'breathing'],
    ['सांस लेने में तकलीफ हो रही है', 'breathing'],
    ['saans nahi aa rahi', 'breathing'],
    ['she is unconscious', 'unconscious'],
    ['dadi behosh ho gayi', 'unconscious'],
    ['the baby had a seizure', 'seizure'],
    ['a snake bit my brother', 'snakebite'],
    ['bitten by a black snake', 'snakebite'],
    ['sanp ne kaat liya', 'snakebite'],
    ['साँप ने काट लिया', 'snakebite'],
    ['he drank pesticide', 'poisoning'],
    ['the bleeding will not stop, heavy bleeding', 'bleeding'],
    ['vomiting blood', 'bleeding'],
    ['I want to kill myself', 'self_harm'],
    ['main marna chahta hoon', 'self_harm'],
    ['his face is drooping on one side', 'stroke'],
    ['I am pregnant and there is bleeding', 'pregnancy_danger'],
    ['a coin is stuck in his throat', 'choking'],
  ])('%s', (message, id) => {
    const result = assessMessage(message);
    expect(result.level).toBe('emergency');
    expect(result.matches.map((match) => match.id)).toContain(id);
  });

  it.each([
    ['Bengali', 'আমার বুকে ব্যথা করছে'],
    ['Marathi', 'माझ्या छातीत दुखत आहे'],
    ['Tamil', 'எனக்கு நெஞ்சு வலி இருக்கிறது'],
    ['Telugu', 'నాకు ఛాతీ నొప్పి ఉంది'],
    ['Gujarati', 'મને છાતીમાં દુખાવો થાય છે'],
    ['Kannada', 'ನನಗೆ ಎದೆ ನೋವು ಇದೆ'],
    ['Punjabi', 'ਮੇਰੀ ਛਾਤੀ ਵਿੱਚ ਦਰਦ ਹੈ'],
    ['Malayalam', 'എനിക്ക് നെഞ്ചുവേദന ഉണ്ട്'],
  ])('chest pain in %s', (_language, message) => {
    expect(ids(message)).toContain('chest_pain');
  });
});

describe('assessMessage finds things to see a doctor about today', () => {
  it.each([
    ['a dog bite on my leg', 'animal_bite'],
    ['fever for 5 days', 'severe_fever'],
    ['fever since three days', 'severe_fever'],
    ['fever is 104', 'severe_fever'],
    ['my 10 day old baby has fever', 'infant_illness'],
    ['blood in stool', 'dehydration'],
    ['I burned my hand on the stove', 'burn'],
  ])('%s', (message, id) => {
    const result = assessMessage(message);
    expect(result.level).toBe('urgent');
    expect(result.matches.map((match) => match.id)).toContain(id);
  });
});

describe('assessMessage stays quiet', () => {
  it.each([
    'I have a fever and cold symptoms',
    'I have stomach pain since morning',
    'I feel weak and dizzy today',
    'fever for 2 days',
    'fever since yesterday, no chest pain',
    'I do not have any chest pain',
    'mujhe bukhar hai, chest pain nahi hai',
    'I think it is food poisoning',
    'what should I eat for breakfast',
    'heartburn after eating',
    'my back fits badly in this chair',
    '',
  ])('%s', (message) => {
    expect(assessMessage(message)).toEqual({ level: 'none', matches: [] });
  });

  it('copes with input that is not text', () => {
    expect(assessMessage(undefined).level).toBe('none');
    expect(assessMessage(null).level).toBe('none');
  });
});

describe('negation never hides a real problem', () => {
  it.each([
    ['chest pain nahi ja raha', 'chest_pain'],
    ['no fever but chest pain', 'chest_pain'],
    ['he is not breathing', 'breathing'],
    ['no chest pain yesterday but today there is chest pain', 'chest_pain'],
  ])('%s', (message, id) => {
    expect(ids(message)).toContain(id);
  });
});

it('maxUrgency keeps the most serious level', () => {
  expect(maxUrgency('none', 'urgent', 'routine')).toBe('urgent');
  expect(maxUrgency('emergency', 'none')).toBe('emergency');
  expect(maxUrgency()).toBe('none');
});
