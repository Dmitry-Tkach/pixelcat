// When a story shot's sounds play, without Phaser: a shot's `sounds` are cues ([{ t, sound }], the
// sound's name in data/sounds.js), and each plays as the shot's time passes it. The book shot's cues
// come from its timing (storyBook.js): the cover's creak and thump as it opens and shuts, and a
// swish for every page that turns. Both story scenes play them through the game's AudioManager, so
// they follow its sound switch.

import { bookTimes } from './storyBook.js';

// A jump in time longer than this (seconds) is the preview's slider, not playing: no sounds for it.
export const CUE_SKIP = 0.5;

/** The book's sounds as a shot's cues, at their times (storyBook.js bookTimes). */
export function bookSounds(book) {
  const { pages, open, close } = bookTimes(book);
  return [
    { t: open.start, sound: 'storyCoverCreak' },
    { t: open.end - 0.05, sound: 'storyCoverThump' },
    ...pages.slice(0, -1).map(({ end }) => ({ t: end, sound: 'storyPageTurn' })),
    { t: close.start, sound: 'storyCoverCreak' },
    { t: close.end - 0.05, sound: 'storyCoverThump' },
  ];
}

/**
 * The cues whose time has come as the shot's time went from `from` to `to` (after `from`, up to and
 * including `to`). None if time went back or jumped further than CUE_SKIP.
 */
export function cuesBetween(cues, from, to) {
  // (A shot starting over begins from before its start, which isn't a jump.)
  if (!cues || to <= from || to - Math.max(from, 0) > CUE_SKIP) return [];
  return cues.filter((cue) => cue.t > from && cue.t <= to);
}

/** Plays the cues passed between `from` and `to` through the game's `audio` (if there is one). */
export function playCues(audio, cues, from, to) {
  if (!audio) return;
  for (const cue of cuesBetween(cues, from, to)) audio.playSfx(cue.sound);
}
