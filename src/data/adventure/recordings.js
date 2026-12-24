// The adventure's recorded music (the owner's own tunes, as audio files), for scenes that have a tune
// of their own instead of the level's composed one (data/music.js). Each: `source`, the owner's file
// (never changed); `file`, the copy the game plays (public/), made by tools/adventure-music.mjs (part
// of npm run assets) at RECORDING_KBPS; and `loop`, as game music is: its opening plays once, then
// the part from `start` to `end` (seconds) over and over, with no gap (audio/adventureTune.js); or
// `once`, a tune made to end, played through once. The copy ends at `end`: what's after it is never heard. Over its last `fade` seconds the tool blends it
// into what comes just before `start`, so the jump back is never heard (the owner's tunes don't
// repeat exactly, sample for sample). Loop points are found by tools/adventure-music-loop.mjs.
export const ADVENTURE_RECORDINGS = {
  // The Rising Shaft's (autumn-2): from the tower's door shutting behind Pix till he's out of the room.
  // Its build-up once, then 0:32.5 to 2:39.3 (the owner's 5 minutes shortened, their wish).
  'tower-trap': {
    source: 'images/audio/tower-trap.mp3',
    file: 'assets/adventure/music/tower-trap.m4a',
    loop: { start: 32.51, end: 159.341, fade: 1.6 },
  },
  // The opening story's, in the village (data/adventure/storyOpening.js STORY_MUSIC): the owner's
  // 33 s, made for its three village shots, played once (it ends by itself).
  'story-village': {
    source: 'images/audio/story-willage.mp3',
    file: 'assets/adventure/music/story-village.m4a',
    once: true,
  },
};

// The adventure's recorded sounds that go on (the owner's own, as audio files): looped as the tunes
// are, played through the game's sound volume (not the music's), at `volume` (0 to 1).
export const ADVENTURE_SOUNDS = {
  // The water pouring into the Rising Shaft, from the pipe Sidi opens, till it's full.
  waterfall: {
    source: 'images/audio/waterfall-sound.mp3',
    file: 'assets/adventure/sounds/waterfall.m4a',
    loop: { start: 2, end: 28.9, fade: 1.5 },
    volume: 0.6,
  },
};

// The copies' quality: AAC at this many kbit a second (the owner's wish: lighter; still good music).
export const RECORDING_KBPS = 96;
