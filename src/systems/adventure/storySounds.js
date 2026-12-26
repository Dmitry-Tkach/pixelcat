// When a story shot's sounds play, without Phaser: a shot's `sounds` are cues ([{ t, sound }], the
// sound's name in data/sounds.js), and each plays as the shot's time passes it: the magic as the
// wizard's book flies. (The book itself is quiet: the owner didn't want its cover or pages to make
// a sound.) Both story scenes play them through the game's AudioManager, so they follow its sound
// switch.

// A jump in time longer than this (seconds) is the preview's slider, not playing: no sounds for it.
export const CUE_SKIP = 0.5;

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
