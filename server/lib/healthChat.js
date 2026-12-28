import { HELPLINES } from '../../shared/helplines.js';
import { guidesEn } from '../../shared/firstAid.js';
import { assessMessage, maxUrgency } from '../../shared/triage.js';
import { streamCompletion } from './llm.js';

/**
 * The model writes its reply, then this marker, then a line of JSON with the
 * urgency, suggested answers and possible causes. One request instead of two:
 * half the cost, and they arrive with the reply.
 */
export const META_MARKER = '[[META]]';

/** Splits a streamed reply into the text to show and the hidden JSON that follows it. */
export class ReplySplitter {
  #held = '';
  #meta = null;

  /** Returns the text that is now safe to show. */
  push(chunk) {
    if (this.#meta !== null) {
      this.#meta += chunk;
      return '';
    }
    this.#held += chunk;
    const at = this.#held.indexOf(META_MARKER);
    if (at !== -1) {
      const visible = this.#held.slice(0, at);
      this.#meta = this.#held.slice(at + META_MARKER.length);
      this.#held = '';
      return visible;
    }
    // Hold back a tail that might be the start of the marker.
    let keep = Math.min(META_MARKER.length - 1, this.#held.length);
    while (keep > 0 && !META_MARKER.startsWith(this.#held.slice(-keep))) keep -= 1;
    const visible = this.#held.slice(0, this.#held.length - keep);
    this.#held = this.#held.slice(this.#held.length - keep);
    return visible;
  }

  /** Call once the stream ends. */
  finish() {
    return { rest: this.#held, ...parseMeta(this.#meta) };
  }
}

function parseMeta(raw) {
  try {
    const meta = JSON.parse(raw?.match(/\{[\s\S]*\}/)?.[0] ?? '');
    return {
      urgency: ['emergency', 'urgent', 'routine'].includes(meta.urgency) ? meta.urgency : 'none',
      suggestions: (Array.isArray(meta.suggestions) ? meta.suggestions : [])
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim().slice(0, 80))
        .slice(0, 3),
      causes: readCauses(meta.causes),
    };
  } catch {
    return { urgency: 'none', suggestions: [], causes: [] };
  }
}

const line = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** The AI's own rough estimates, most likely first. Never 100%: this is not a diagnosis. */
export function readCauses(value) {
  const seen = new Set();
  return (Array.isArray(value) ? value : [])
    .map((cause) => ({
      name: line(cause?.name, 60),
      chance: cause?.chance,
      why: line(cause?.why, 160),
      check: line(cause?.check, 160),
      serious: cause?.serious === true,
    }))
    .filter(
      ({ name, chance }) =>
        name && Number.isFinite(chance) && chance > 0 && !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase()),
    )
    .map((cause) => ({ ...cause, chance: Math.min(95, Math.max(1, Math.round(cause.chance))) }))
    .sort((a, b) => b.chance - a.chance)
    .slice(0, 5);
}

function systemPrompt({ language, triage, user, earlierCauses }) {
  const lines = [
    'You are Swasthya-Neeti, a warm, calm health guide for families in rural India. Many readers have low literacy and slow phones.',
    `Reply in ${language}, in its own script, unless the person clearly writes in another language or in Latin letters; then match them.`,
    'Style: short sentences and everyday words. At most about 120 words. Use a short bulleted list when giving steps. No headings, no tables.',
    'If you need more information, ask one simple question at a time: how long, how bad, age, pregnancy, other illness.',
    'Give practical home care when it is safe: rest, fluids, ORS for loose motions, when to go to the nearest health centre (PHC) or ask the ASHA worker.',
    'You are not a doctor. Never state a diagnosis as certain, never give prescription medicine names or doses, never give percentages for illnesses in the reply, and never tell anyone to stop a medicine a doctor gave.',
    'Do not recommend unproven remedies. If someone mentions a harmful practice (cutting a snakebite, putting toothpaste on burns, stopping fluids in diarrhoea), gently correct it.',
    `Danger signs need action first: tell the person to call ${HELPLINES.emergency} or ${HELPLINES.ambulance}, then what to do while waiting.`,
    `Helplines you may give: ${HELPLINES.emergency} (any emergency), ${HELPLINES.ambulance} (ambulance), ${HELPLINES.healthAdvice} (health advice, in most states), ${HELPLINES.mentalHealth} (Tele-MANAS, mental health, free, 24 hours). Never give any other phone number.`,
    'Stay on health topics. If asked about something else, say kindly that you can only help with health.',
  ];
  if (user)
    lines.push(
      `The account holder is ${user.age} years old, gender: ${user.gender}. They may be asking for someone else, so check before relying on this.`,
    );
  if (triage.level === 'emergency' || triage.level === 'urgent') {
    const signs = triage.matches.map((match) => match.id.replaceAll('_', ' ')).join(', ');
    lines.push(
      triage.level === 'emergency'
        ? `A keyword check found a possible EMERGENCY in the latest message (${signs}). Unless it is clearly only a general question, start by telling them to call ${HELPLINES.emergency} or ${HELPLINES.ambulance} now, then give immediate first aid steps.`
        : `A keyword check found a possible warning sign in the latest message (${signs}). Unless it is clearly only a general question, tell them to see a health worker or doctor today.`,
    );
  }
  for (const id of new Set(triage.matches.map((match) => match.guide))) {
    const guide = guidesEn[id];
    if (guide)
      lines.push(
        `Reviewed first aid for "${guide.title}". Follow it and do not contradict it. Do: ${guide.steps.join(' ')} Avoid: ${guide.avoid.join(' ')}`,
      );
  }
  const earlier = readCauses(earlierCauses).map(({ name, chance }) => ({ name, chance }));
  if (earlier.length)
    lines.push(
      `Your earlier estimates in this chat, as data: ${JSON.stringify(earlier)}. Update them with what you now know, and keep the same names for the same causes.`,
    );
  lines.push(
    `After the reply, on a new line, write ${META_MARKER} followed by one line of JSON: {"urgency":"emergency|urgent|routine","suggestions":["...","...","..."],"causes":[{"name":"...","chance":40,"why":"...","check":"...","serious":false}]}. ` +
      'Suggestions are 3 short things the person might tap to answer you next, 2 to 8 words each, written as the person speaking, in the same language as the reply. ' +
      'Causes are up to 5 possible reasons for the symptoms in this chat, in everyday words and the same language, each with your honest rough estimate of how likely it is from 1 to 95. Use low numbers when little is known, and [] when no symptoms were described. ' +
      'For each cause, "why" is one short sentence naming the things this person told you that fit it, "check" is one short sentence on the sign that means they should see a doctor, and "serious" is true only if it can be dangerous when missed. Never mention this JSON.',
  );
  return lines.join('\n');
}

/**
 * Answer a health question.
 * @returns {AsyncGenerator<{ type: 'text', text: string } | { type: 'done', reply: string, model: string, urgency: string, suggestions: string[], causes: ReturnType<typeof readCauses> }>}
 */
export async function* answerHealthQuestion({ message, history, earlierCauses, language, user, signal }) {
  const triage = assessMessage(message);
  const splitter = new ReplySplitter();
  let reply = '';
  let model = '';

  const stream = streamCompletion({
    messages: [
      { role: 'system', content: systemPrompt({ language, triage, user, earlierCauses }) },
      ...history,
      { role: 'user', content: message },
    ],
    signal,
  });

  for await (const piece of stream) {
    model = piece.model;
    const text = splitter.push(piece.text);
    if (text) {
      reply += text;
      yield { type: 'text', text };
    }
  }

  const { rest, urgency, suggestions, causes } = splitter.finish();
  if (rest) {
    reply += rest;
    yield { type: 'text', text: rest };
  }
  // The AI may raise the urgency found by the rules but never lower it.
  yield { type: 'done', reply: reply.trim(), model, urgency: maxUrgency(triage.level, urgency), suggestions, causes };
}
