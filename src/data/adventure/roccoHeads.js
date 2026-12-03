// Rocco the Rat King's drawn heads, for his feelings (the owner's choice, 2026-12-03): his puppet body
// stays, and his puppet head (which blinks; data/adventure/rocco.js) is swapped for these, frame by
// frame, while he talks, laughs, shouts or is surprised. The owner's sheet images/sprites/rocco/
// emotions-2.png, cut by tools/cut-rocco-heads.mjs into ROCCO_HEADS_PATH.
export const ROCCO_HEADS_PATH = 'assets/adventure/story/rocco-heads';

// Each head's place on him, its middle (px, from his feet's middle, up negative), turn (degrees) and
// size, as the cutting tool matched it to the assembled Rocco's head (its rocco-heads.json: a test
// keeps them in step). They ride on his head bone, so they sway with him.
export const ROCCO_HEAD_FRAMES = {
  'head-talk-0': { x: -5, y: -796, turn: -1, size: 1.501 },
  'head-talk-1': { x: -24, y: -799, turn: 0, size: 1.501 },
  'head-talk-2': { x: -23, y: -799, turn: 0, size: 1.501 },
  'head-talk-3': { x: -23, y: -799, turn: 0, size: 1.501 },
  'head-talk-4': { x: -24, y: -799, turn: 0, size: 1.501 },
  'head-talk-5': { x: -43, y: -799, turn: 0, size: 1.501 },
  'head-laugh-0': { x: -5, y: -797, turn: 1, size: 1.501 },
  'head-laugh-1': { x: -3, y: -795, turn: -1, size: 1.501 },
  'head-laugh-2': { x: -2, y: -793, turn: 0, size: 1.501 },
  'head-laugh-3': { x: -1, y: -787, turn: -1, size: 1.501 },
  'head-laugh-4': { x: -3, y: -786, turn: -1, size: 1.501 },
  'head-laugh-5': { x: -21, y: -793, turn: -4, size: 1.501 },
  'head-angry-0': { x: 1, y: -796, turn: -2, size: 1.441 },
  'head-angry-1': { x: 2, y: -795, turn: -3, size: 1.441 },
  'head-angry-2': { x: 4, y: -787, turn: -1, size: 1.441 },
  'head-angry-3': { x: 3, y: -790, turn: -4, size: 1.441 },
  'head-angry-4': { x: -1, y: -791, turn: -2, size: 1.441 },
  'head-surprised-0': { x: 1, y: -788, turn: 0, size: 1.381 },
  'head-surprised-1': { x: 1, y: -791, turn: -3, size: 1.381 },
  'head-surprised-2': { x: 3, y: -782, turn: 1, size: 1.381 },
  'head-surprised-3': { x: 1, y: -786, turn: 0, size: 1.381 },
  'head-surprised-4': { x: 9, y: -786, turn: 0, size: 1.381 },
};

// His feelings: which row of heads each plays (head-<row>-<n>), how fast (frames a second), and in
// what order: its intro once, then its loop over and over.
// - talk: closed, half open, open, wide, teeth, "o", mixed so his mouth never moves in a pattern;
// - laugh: a grin, then the big laugh, his head thrown back;
// - angry: a frown building to a shout;
// - surprised: wide eyes, then his mouth falls open;
// - scared: wide eyes, then gritted teeth.
export const ROCCO_EMOTES = {
  talk: { row: 'talk', fps: 9, intro: [], loop: [0, 2, 1, 3, 4, 2, 0, 5, 1, 3] },
  laugh: { row: 'laugh', fps: 8, intro: [0, 1], loop: [2, 3, 4, 3] },
  angry: { row: 'angry', fps: 8, intro: [0, 1, 2], loop: [3, 4] },
  surprised: { row: 'surprised', fps: 8, intro: [0, 1], loop: [2, 3] },
  scared: { row: 'surprised', fps: 8, intro: [1], loop: [4] },
};

// The parts of his puppet head, hidden while a drawn head shows.
export const ROCCO_PUPPET_HEAD = ['ear-far', 'head', 'neck', 'eye-l', 'eye-r', 'brow-l', 'brow-r', 'hat', 'tooth', 'mouth'];
