// The owner's recorded voice for the story, without Phaser: where the speech and the pauses are in
// a recording (tools/story-voice.mjs finds them once and saves them in data/adventure/
// storyVoices.js), when each of a speaker's lines shows in the dialog box, so it changes at a pause
// in the voice, and which recording plays at a moment of a shot. AdventureStoryVoice.js plays them.

import { READ_LETTER, READ_PAUSE } from './storyWords.js';

// Finding the speech: a recording is measured in steps of VOICE_STEP seconds; a step is speech if
// it is louder than VOICE_QUIET of the loudest step, and quiet this long (VOICE_GAP seconds) or
// more between two pieces of speech is a pause.
export const VOICE_STEP = 0.02;
export const VOICE_QUIET = 0.04;
export const VOICE_GAP = 0.24;
// Timing the lines: a line shows this long before its words are heard (so the eye is there first),
// and at least VOICE_MIN_LINE seconds after the one before it. A line that can't start at a pause
// (more lines than pauses) shows where its words should fall; VOICE_MISS is how much worse that is
// than a pause a second away from it.
export const VOICE_EARLY = 0.1;
export const VOICE_MIN_LINE = 0.8;
export const VOICE_MISS = 2;

/**
 * The pieces of speech in a recording, from how loud each VOICE_STEP of it is (`levels`, any
 * scale): [[start, end], ...] in seconds.
 */
export function findParts(levels, step = VOICE_STEP) {
  const loudest = Math.max(0, ...levels);
  if (loudest === 0) return [];
  const gap = Math.round(VOICE_GAP / step);
  const parts = [];
  let start = null;
  let quiet = 0;
  levels.forEach((level, i) => {
    if (level > loudest * VOICE_QUIET) {
      if (start === null) start = i;
      quiet = 0;
    } else if (start !== null && ++quiet >= gap) {
      parts.push([start, i - quiet + 1]);
      start = null;
      quiet = 0;
    }
  });
  if (start !== null) parts.push([start, levels.length - quiet]);
  const round = (i) => Math.round(i * step * 1000) / 1000;
  return parts.map(([a, b]) => [round(a), round(b)]);
}

/**
 * When each of `lines` (text) shows, read aloud by `who` in a recording (`voice`: { seconds,
 * parts }) that starts `start` seconds into the shot: { lines: [{ t, who, text }], end }, `end`
 * when the recording ends. The first line shows as the speech starts; each of the others where its
 * words should fall (by its letters, across the speech), moved to the nearest pause, keeping them
 * in order and VOICE_MIN_LINE apart.
 */
export function voiceLines(who, lines, voice, start) {
  const parts = voice.parts.length ? voice.parts : [[0, voice.seconds]];
  const speech = { start: parts[0][0] };
  // Where each line's words should start: the time spent speaking (the pauses left out) shared out
  // by how long each line takes to read, then found in the recording, pauses and all.
  const speaking = parts.reduce((sum, [a, b]) => sum + b - a, 0);
  const inRecording = (s) => {
    for (const [a, b] of parts) {
      if (s <= b - a) return a + s;
      s -= b - a;
    }
    return parts.at(-1)[1];
  };
  const weights = lines.map((text) => text.length * READ_LETTER + READ_PAUSE);
  const total = weights.reduce((a, b) => a + b, 0);
  let sum = 0;
  const expected = weights.map((w) => {
    const t = inRecording((speaking * sum) / total);
    sum += w;
    return t;
  });
  // The pauses: where speech starts again after each one.
  const pauses = parts.slice(1).map(([a]) => a);
  // For each line, its choices (a pause, or where its words should fall) and what each costs; the
  // cheapest run of choices that keeps the lines in order (each line's best, given the one before).
  const choices = expected.map((e, i) => (i === 0
    ? [{ t: speech.start, cost: 0 }]
    : [...pauses.map((p) => ({ t: p, cost: Math.abs(e - p) })), { t: e, cost: VOICE_MISS }]));
  let best = choices[0].map((c) => ({ total: c.cost, times: [c.t] }));
  const cheapest = (list) => list.reduce((x, y) => (y.total < x.total ? y : x));
  for (let i = 1; i < choices.length; i++) {
    const next = choices[i].map((c) => {
      const before = best.filter((b) => b.times.at(-1) + VOICE_MIN_LINE <= c.t);
      if (!before.length) return null;
      const b = cheapest(before);
      return { total: b.total + c.cost, times: [...b.times, c.t] };
    }).filter(Boolean);
    // No room left (lines too short for their speech): it follows the line before, VOICE_MIN_LINE on.
    if (!next.length) {
      const b = cheapest(best);
      next.push({ total: b.total + VOICE_MISS, times: [...b.times, b.times.at(-1) + VOICE_MIN_LINE] });
    }
    best = next;
  }
  const { times } = cheapest(best);
  return {
    lines: lines.map((text, i) => ({ t: start + Math.max(0, times[i] - (i ? VOICE_EARLY : 0)), who, text })),
    end: start + voice.seconds,
  };
}

/**
 * The recording playing at `t` seconds of a shot, from its `voices` ([{ t, name, seconds }]):
 * { name, offset } (how far into it), or null between them.
 */
export function voiceAt(voices, t) {
  for (const v of voices ?? []) {
    if (t >= v.t && t < v.t + v.seconds) return { name: v.name, offset: t - v.t };
  }
  return null;
}
