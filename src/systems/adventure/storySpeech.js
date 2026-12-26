// The story's speech bubbles, without Phaser (the owner's wish, 2026-12-26): narration stays in the
// dialog box at the bottom (storyWords.js), and a character's spoken line shows in a speech bubble over
// their head (speechBubble.js places it, as in the levels), when they're in the shot. A speaker who
// isn't (the wizard reading his book, Rocco far away) keeps the box, with their name on it.
// AdventureStorySpeech.js draws it in the game; tools/story-frame.mjs draws the same in pictures.
import { STORY_SPEAKERS } from '../../data/adventure/storyOpening.js';
import { SPEECH } from './speechBubble.js';

/** Whose speech a picture of the cast is ('pix-run' and 'pix' are Pix's): a STORY_SPEAKERS name, or null. */
export function speakerOf(who) {
  if (!who) return null;
  return Object.keys(STORY_SPEAKERS).find((name) => who === name || who.startsWith(`${name}-`)) ?? null;
}

// How a bubble pops in as its line starts: from `popFrom` of its size, over `popMs`, overshooting a
// little (an ease-out-back), and fading in over `fadeMs`. In seconds of the shot, so it keeps step with it.
export const STORY_BUBBLE = { popSeconds: SPEECH.popMs / 1000, fadeSeconds: 0.15, overshoot: 1.7 };

/** How big a bubble is at `since` seconds into its line: 0 (just started) grows to 1. */
export function bubblePop(since) {
  const k = Math.min(1, Math.max(0, since / STORY_BUBBLE.popSeconds));
  const s = STORY_BUBBLE.overshoot;
  const back = 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2; // ease-out-back
  return SPEECH.popFrom + (1 - SPEECH.popFrom) * back;
}

/** How see-through a bubble is at `since` seconds into its line (a shot's first line is there at once). */
export const bubbleAlpha = (since, lineT) => (lineT === 0 ? 1 : Math.min(1, Math.max(0, since / STORY_BUBBLE.fadeSeconds)));

/**
 * `text` broken into lines for a bubble, by a guess of the letters' width (for pictures drawn without a
 * browser to measure them): about `LETTER_WIDTH` of the font's size a letter, wrapping past SPEECH.wrap.
 */
export const LETTER_WIDTH = 0.5;
export function bubbleLines(text) {
  const most = Math.floor(SPEECH.wrap / (SPEECH.font.size * LETTER_WIDTH));
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > most) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}
