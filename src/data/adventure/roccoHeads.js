// Rocco the Rat King's drawn heads, for his feelings (the owner's choice, 2026-12-03): his puppet body
// stays, and his puppet head (which blinks; data/adventure/roccoPuppet.js) is swapped for these, frame by
// frame, while he talks, laughs, shouts or is surprised. The owner's sheet images/sprites/rocco/
// emotions-2.png, cut by tools/cut-rocco-heads.mjs into ROCCO_HEADS_PATH.
export const ROCCO_HEADS_PATH = 'assets/adventure/story/rocco-heads';

// Each head's place on him, its middle (px, from his feet's middle, up negative), turn (degrees) and
// size, as the cutting tool matched it to the assembled Rocco's head (its rocco-heads.json: a test
// keeps them in step). They ride on his head bone, so they sway with him.
export const ROCCO_HEAD_FRAMES = {
  'head-talk-0': { x: -10.1, y: -781, turn: 0, size: 1.501 },
  'head-talk-1': { x: -10.1, y: -780.2, turn: 0, size: 1.501 },
  'head-talk-2': { x: -8.6, y: -781, turn: 0, size: 1.501 },
  'head-talk-3': { x: -8.6, y: -781, turn: 0, size: 1.501 },
  'head-talk-4': { x: -9.3, y: -781, turn: 0, size: 1.501 },
  'head-talk-5': { x: -28.9, y: -781, turn: 0, size: 1.501 },
  'head-laugh-0': { x: -1.8, y: -778.8, turn: 0, size: 1.501 },
  'head-laugh-1': { x: -3.7, y: -776.9, turn: 0, size: 1.501 },
  'head-laugh-2': { x: -1.8, y: -775, turn: 0, size: 1.501 },
  'head-laugh-3': { x: 0.4, y: -770.5, turn: 0, size: 1.501 },
  'head-laugh-4': { x: -3, y: -769.7, turn: 0, size: 1.501 },
  'head-laugh-5': { x: -25.9, y: -779.1, turn: 0, size: 1.501 },
  'head-angry-0': { x: -1.1, y: -778.1, turn: -3, size: 1.441 },
  'head-angry-1': { x: 0.1, y: -776, turn: -3, size: 1.441 },
  'head-angry-2': { x: -0.8, y: -772.7, turn: -3, size: 1.441 },
  'head-angry-3': { x: 1.4, y: -771, turn: -3, size: 1.441 },
  'head-angry-4': { x: -2.6, y: -771.9, turn: -3, size: 1.441 },
  'head-surprised-0': { x: -0.7, y: -771.1, turn: 0, size: 1.381 },
  'head-surprised-1': { x: -2.8, y: -770.8, turn: 0, size: 1.381 },
  'head-surprised-2': { x: 3.8, y: -765.9, turn: 0, size: 1.381 },
  'head-surprised-3': { x: 1, y: -768, turn: 0, size: 1.381 },
  'head-surprised-4': { x: 9.3, y: -768.7, turn: 0, size: 1.381 },
  'hat-drawn': { x: -8.6, y: -799, turn: 0, size: 1.501 },
};

// His feelings: which row of heads each plays (head-<row>-<n>), how fast (frames a second), and in
// what order: its intro once, then its loop over and over.
// - talk: closed, half open, open, wide, teeth, mixed so his mouth never moves in a pattern (not the
//   sheet's last talking head: a second closed mouth, but drawn with his hat's brim further out over
//   his face, a gap under it; the owner, 2026-12-03: "a transparent gap on the front of the hat");
// - laugh: a grin, then the big laugh, his head thrown back;
// - angry: a frown building to a shout;
// - surprised: wide eyes, then his mouth falls open;
// - scared: wide eyes, then gritted teeth.
// His quiet head: a drawn one too (the owner, 2026-12-03: "can we use the sprite idle image?"), the
// talking row's closed, sly mouth, so his head, hat and ear don't change as he starts or stops a
// feeling. (His puppet head, which blinks, stays for his puppet faces: ROCCO_FACES.)
export const ROCCO_IDLE_HEAD = 'head-talk-0';

export const ROCCO_EMOTES = {
  talk: { row: 'talk', fps: 9, intro: [], loop: [0, 2, 1, 3, 4, 2, 0, 1, 3] },
  laugh: { row: 'laugh', fps: 8, intro: [0, 1], loop: [2, 3, 4, 3] },
  angry: { row: 'angry', fps: 8, intro: [0, 1, 2], loop: [3, 4] },
  surprised: { row: 'surprised', fps: 8, intro: [0, 1], loop: [2, 3] },
  scared: { row: 'surprised', fps: 8, intro: [1], loop: [4] },
};

// The parts of his puppet head, hidden while a drawn head shows.
export const ROCCO_PUPPET_HEAD = ['ear-far', 'head', 'neck', 'eye-l', 'eye-r', 'brow-l', 'brow-r', 'hat', 'tooth', 'mouth'];
