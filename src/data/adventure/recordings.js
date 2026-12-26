// The adventure's recorded music (the owner's own tunes, as audio files), for scenes that have a tune
// of their own instead of the level's composed one (data/music.js). Each: `source`, the owner's file
// (never changed); `file`, the copy the game plays (public/), made by tools/adventure-music.mjs (part
// of npm run assets) at RECORDING_KBPS; and `loop`, as game music is: its opening plays once, then
// the part from `start` to `end` (seconds) over and over, with no gap (audio/adventureTune.js); or
// `once`, a tune made to end, played through once. The copy ends at `end`: what's after it is never heard. Over its last `fade` seconds the tool blends it
// into what comes just before `start`, so the jump back is never heard (the owner's tunes don't
// repeat exactly, sample for sample). Loop points are found by tools/adventure-music-loop.mjs.
//
// Every tune plays at the same loudness (RECORDING_LOUDNESS: the owner's wish, 2026-12-24, so the
// game's sounds, shots and jumps, are heard over it): `loudness` is its own (its copy's, measured as
// RMS, dB: tools/adventure-music.mjs prints it), and recordingVolume() brings it down to it.
export const RECORDING_LOUDNESS = -20; // the owner's: lowered from -15 and -16.5 (the effects drowned), to -23, then a bit louder

/** The volume (0 to 1) that plays `recording` at RECORDING_LOUDNESS; 1 for one not measured, or quieter. */
export function recordingVolume(recording) {
  if (recording.loudness === undefined) return 1;
  return Math.min(1, 10 ** ((RECORDING_LOUDNESS - recording.loudness) / 20));
}

export const ADVENTURE_RECORDINGS = {
  // The Rising Shaft's (autumn-2): from the tower's door shutting behind Pix till he's out of the room.
  // Its build-up once, then 0:32.5 to 2:39.3 (the owner's 5 minutes shortened, their wish).
  'tower-trap': {
    source: 'images/audio/tower-trap.mp3',
    file: 'assets/adventure/music/tower-trap.m4a',
    loop: { start: 32.51, end: 159.341, fade: 1.6 },
    loudness: -11.7,
  },
  // The forest level's music (wood-1, Into the Roots: the owner's second, 2026-12-26). A short tune
  // (30 s, ending in its own fade from 0:25): its opening once, then 0:06.57 to 0:21.21 over and over
  // (the loop finder's best inside it: notes 0.79, beats over the fade 0.29), blended where it joins.
  'into-the-roots': {
    source: 'images/audio/forest-level/level-1-part-1-ambilight.mp3',
    file: 'assets/adventure/music/into-the-roots.m4a',
    loop: { start: 6.57, end: 21.21, fade: 1.6 },
    short: true, // the owner's tune is 30 s: its loop is under the usual 60
    loudness: -16.6,
  },
  // Mill Falls' music (wood-2: the owner's, 2026-12-24). Its opening once, then 0:37.62 to 1:40.20
  // over and over (the loop finder's best: notes 0.94, beats over the fade 1.00).
  'mill-falls': {
    source: 'images/audio/forest-level/ambilight-sound-l2.mp3',
    file: 'assets/adventure/music/mill-falls.m4a',
    loop: { start: 37.62, end: 100.197, fade: 1.6 },
    loudness: -18.0,
  },
  // Heart of the Tree's music (wood-3, until the Rootbreaker's fight: the owner's second, 2026-12-26).
  // Its opening once, then 0:24.85 to 2:01.06 over and over (the loop finder's best: notes 0.97,
  // beats over the fade 0.93).
  'heart-of-the-tree': {
    source: 'images/audio/forest-level/level1-part-3-ambilight.mp3',
    file: 'assets/adventure/music/heart-of-the-tree.m4a',
    loop: { start: 24.85, end: 121.063, fade: 1.6 },
    loudness: -22,
  },
  // The Forgotten Village's music (autumn-1: the owner's, 2026-12-26). A short tune (76 s, its last
  // 2 s a fade): its opening once, then 0:12.65 to 1:07.52 over and over (the loop finder's best long
  // loop: notes 0.77, beats over the fade 0.39), blended where it joins.
  'forgotten-village': {
    source: 'images/audio/autumn-level/level1-part-1-ambilight.mp3',
    file: 'assets/adventure/music/forgotten-village.m4a',
    loop: { start: 12.65, end: 67.519, fade: 1.6 },
    short: true, // the owner's tune is 76 s: its loop is just under the usual 60
    loudness: -13,
  },
  // The Hidden Dam's music (autumn-2: the owner's, 2026-12-26), before and after the Rising Shaft's own.
  // Its opening once, then 0:33.02 to 2:06.52 over and over (the loop finder's longest of its best:
  // notes 0.88, beats over the fade 0.30).
  'hidden-dam': {
    source: 'images/audio/autumn-level/level1-part-2-ambilight.mp3',
    file: 'assets/adventure/music/hidden-dam.m4a',
    loop: { start: 33.02, end: 126.524, fade: 1.6 },
    loudness: -18.2,
  },
  // The owl level's music (autumn-3, the Storm Owl's: the owner's, 2026-12-24). It repeats itself
  // every 66.1 s: its opening once, then 0:48.85 to 1:54.97 over and over (the loop finder's best:
  // notes 0.93, beats over the fade 0.91).
  'owl-level': {
    source: 'images/audio/autumn-level/owl-ambilight-sound.mp3',
    file: 'assets/adventure/music/owl-level.m4a',
    loop: { start: 48.85, end: 114.971, fade: 1.6 },
    loudness: -8.4,
  },
  // The stone guardian's music (wood-1's end, from when he wakes: the owner's, 2026-12-24). Its
  // opening once, then 1:00.6 to 2:40.4 over and over (the loop finder's best over the whole tune:
  // notes 0.96, beats over the fade 0.43).
  'stone-guardian': {
    source: 'images/audio/stone-guardian/stone-guardian.mp3',
    file: 'assets/adventure/music/stone-guardian.m4a',
    loop: { start: 60.6, end: 160.418, fade: 1.6 },
    loudness: -16.4,
  },
  // The Rootbreaker's fight music (wood-3's boss, from the fight's start: the owner's, 2026-12-25).
  // Its opening once, then 0:31.7 to 1:37.0 over and over (the loop finder's best over the whole
  // tune: notes 0.87, beats over the fade 0.37).
  rootbreaker: {
    source: 'images/audio/stone-guardian/ambilight-sound.mp3',
    file: 'assets/adventure/music/rootbreaker.m4a',
    loop: { start: 31.74, end: 96.966, fade: 1.6 },
    loudness: -9.8,
  },
  // The opening story's, in the village (data/adventure/storyOpening.js STORY_MUSIC): the owner's
  // 33 s, made for its three village shots, played once (it ends by itself).
  'story-village': {
    source: 'images/audio/story-willage.mp3',
    file: 'assets/adventure/music/story-village.m4a',
    once: true,
    loudness: -15.1,
  },
  // The legend book's (data/adventure/storyOpening.js STORY_MUSIC): the owner's, 2026-12-26. The
  // book (about 6 min, unread) is longer than the tune (4:37): it plays from its start to 4:21, then
  // 2:31.5 to 4:21 over and over (the loop finder's best that keeps most of the tune: notes 0.87,
  // beats over the fade 0.32), fading out as the book closes.
  'story-legend': {
    source: 'images/audio/Adventure-story.mp3',
    file: 'assets/adventure/music/story-legend.m4a',
    loop: { start: 151.53, end: 261.055, fade: 1.6 },
    loudness: -18.6,
  },
};

// The adventure's recorded sounds that go on (the owner's own, as audio files): looped as the tunes
// are, played through the game's sound volume (not the music's), at `volume` (0 to 1). `boost`: dB
// its copy is made louder by, for a file recorded too quietly (tools/adventure-music.mjs).
export const ADVENTURE_SOUNDS = {
  // The water pouring into the Rising Shaft, from the pipe Sidi opens, till it's full.
  waterfall: {
    source: 'images/audio/waterfall-sound.mp3',
    file: 'assets/adventure/sounds/waterfall.m4a',
    loop: { start: 2, end: 28.9, fade: 1.5 },
    volume: 0.6,
  },
  // The forest's birds and leaves, all through the forest level (wood-1's `ambience`): the owner's
  // second take (2026-12-24). Looped between two quiet moments, before its fade at the end; as soft
  // under the music as the first take was (its copy about -33 dB).
  forest: {
    source: 'images/audio/forest-sound-ambilight-2.mp3',
    file: 'assets/adventure/sounds/forest.m4a',
    loop: { start: 5.5, end: 51, fade: 3 },
    volume: 0.3,
  },
  // The forest by its waterfall, all through Mill Falls (wood-2's `ambience`): 1.5 minutes of the
  // owner's 4.8, looped, to keep the game light.
  forestFalls: {
    source: 'images/audio/forest-water-ambilight.mp3',
    file: 'assets/adventure/sounds/forest-falls.m4a',
    loop: { start: 4, end: 100, fade: 3 },
    volume: 0.6,
  },
  // The wizard's fire crackling, all through the shots in his room (data/adventure/storyOpening.js
  // STORY_AMBIENCE: the owner's, 2026-12-26): 1.5 minutes of their 5, looped, to keep the game light.
  fireplace: {
    source: 'images/audio/intro/wizard/fireplace.mp3',
    file: 'assets/adventure/sounds/fireplace.m4a',
    loop: { start: 4, end: 100, fade: 3 },
    volume: 0.8, // a soft recording (its copy -32 dB): heard under the words, not over them
  },
};

// The adventure's recorded sound effects (the owner's own, as audio files): played once, in place of
// the game's made-up sound of the same name, if it has one (audio/adventureEffects.js). Each copy is
// trimmed (`trim`): from where it first gets louder than `quiet` dB, to where it last is louder than
// `tail` dB, faded there, so it starts the moment it's played and ends without a click. `volume`: 0
// to 1. `vary`: how much each play may be higher or lower (a share), so it's never quite the same.
// `standIn`: the made-up sound played till it's loaded.
export const ADVENTURE_EFFECTS = {
  // The wizard welcoming Pix and Sidi into his room (the owner's recording, 2026-12-26), as his
  // first words show (data/adventure/storyOpening.js, the-legend's `sounds`).
  wizardWelcome: {
    source: 'images/audio/intro/wizard/wizard-welcome.mp3',
    file: 'assets/adventure/sounds/wizard-welcome.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 200 },
    volume: 1,
  },
  // The cat's jump and his landing (the owner's, 2026-12-25), in place of the made-up jump sound.
  jumpUp: {
    source: 'images/audio/jump-up.mp3',
    file: 'assets/adventure/sounds/jump-up.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 60 },
    volume: 1, // soft already (its copy peaks at -15 dB): right for a sound heard at every jump
    vary: 0.06,
    standIn: 'jump',
  },
  jumpLand: {
    source: 'images/audio/jump-landing.mp3',
    file: 'assets/adventure/sounds/jump-land.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 80 },
    volume: 1, // soft already (its copy peaks at -19 dB)
    vary: 0.06,
    // Heard only when he lands falling at least this fast (px a second), so stepping down a little
    // bump or riding a log is quiet.
    fromFallSpeed: 300,
  },
  // A stone falling into the Rising Shaft's water (the owner's, 2026-12-24).
  stoneSplash: {
    source: 'images/audio/trap-tower/splash.mp3',
    file: 'assets/adventure/sounds/stone-splash.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 120 },
    volume: 0.8,
    vary: 0.06,
    standIn: 'splash',
  },
  // The stone guardian's roar as he wakes, and his laugh when he hits the cat (the owner's,
  // 2026-12-24). The roar starts after 0.7 s of quiet in the owner's file: trimmed away.
  stoneRoar: {
    source: 'images/audio/stone-guardian/roar.mp3',
    file: 'assets/adventure/sounds/stone-roar.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 300 },
    volume: 1,
    standIn: 'guardianRoar',
  },
  // The Rootbreaker's heavy blows: a fist on the floor, his fists clashing, a shoulder stone landing
  // (the owner's, forest-level/boss, 2026-12-25). Its long rumble is cut short, so blows close together
  // don't pile up.
  stoneSlam: {
    source: 'images/audio/forest-level/boss/hit.mp3',
    file: 'assets/adventure/sounds/stone-slam.m4a',
    trim: { quiet: -40, tail: -36, fadeMs: 400 },
    volume: 0.4, // the owner's file is loud (its copy -10.9 dB): with the other sounds, not over them
    vary: 0.05,
    standIn: 'smash',
  },
  // The Rootbreaker's arm breaking (the owner's, forest-level/boss, 2026-12-25), its rumble cut short.
  stoneArmBreak: {
    source: 'images/audio/forest-level/boss/arm-destroyed.mp3',
    file: 'assets/adventure/sounds/stone-arm-break.m4a',
    trim: { quiet: -40, tail: -36, fadeMs: 400 },
    volume: 0.4, // as loud as his blows
    standIn: 'shatter',
  },
  // His rockfall's rocks hitting the floor (the owner's, forest-level/boss, 2026-12-25): many at once,
  // so each a little different (`vary`).
  stoneRock: {
    source: 'images/audio/forest-level/boss/small-stone-attak.mp3',
    file: 'assets/adventure/sounds/stone-rock.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 80 },
    volume: 0.5,
    vary: 0.1,
    standIn: 'smash',
  },
  stoneLaugh: {
    source: 'images/audio/stone-guardian/laugn.mp3',
    file: 'assets/adventure/sounds/stone-laugh.m4a',
    trim: { quiet: -40, tail: -60, fadeMs: 200 },
    volume: 0.9,
  },
};

// The copies' quality: AAC at this many kbit a second (the owner's wish: lighter; still good music).
export const RECORDING_KBPS = 96;
