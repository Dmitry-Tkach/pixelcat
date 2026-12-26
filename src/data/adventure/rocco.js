// Rocco the Rat King, Pix and Sidi's rival: his moves, from the owner's ChatGPT sheets
// (images/sprites/rocco: speek, throw, run and laugh, 2026-12-24, each 8 frames, or 6, in two rows;
// his walk still from the first sheet, tower-trap-moves, drawn smaller and in his first look, until
// the owner draws it again; prompts in prompts/story/sprites), cut by tools/cut-rocco.mjs
// (data/adventure/stripCharacter.js says how).
//
// He's in the Rising Shaft (systems/adventure/AdventureRisingShaft.js): walking his beam after Pix,
// lifting stones and throwing them, talking, laughing when one hits, and running away at the end.
import { stripCharacter } from './stripCharacter.js';

export const ROCCO = stripCharacter('rocco', {
  folder: 'rocco',
  // He stands a little taller than Pix (120), as in the owner's scene picture.
  frame: { w: 200, h: 200, feet: 190, middle: 100 },
  height: 136,
  sheets: [
    {
      // The first sheet: only its walk is still used (drawn at 0.445 of the new sheets' size).
      file: 'tower-trap-moves',
      drawn: 0.445,
      rows: [
        { move: 'Walk', frames: 7 },
        { move: 'Drop', frames: 8, cut: false },
        { move: 'Shout', frames: 6, cut: false },
        { move: 'Run', frames: 7, cut: false },
      ],
    },
    { file: 'speek', rows: [{ move: 'Speak', frames: 4 }, { move: 'Speak', frames: 4 }] },
    { file: 'throw', rows: [{ move: 'Hurl', frames: 3 }, { move: 'Hurl', frames: 3 }] },
    { file: 'run', rows: [{ move: 'Flee', frames: 4 }, { move: 'Flee', frames: 4 }] },
    { file: 'laugh', rows: [{ move: 'Laugh', frames: 4 }, { move: 'Laugh', frames: 4 }] },
  ],
  // He stands straight, mouth shut, in the talking sheet's first frame.
  stand: { move: 'Speak', frame: 1 },
  // Hurl is two halves: Lift (reaching, the stone raised over his head and held there: the warning)
  // and Throw (thrown forward, and he stands back). Shout is his talking; Run his scared dash off.
  anims: {
    Stand: { move: 'Speak', frames: [1], fps: 1, loop: true },
    Walk: { move: 'Walk', frames: [1, 2, 3, 4, 5, 6, 7], fps: 12, loop: true },
    Lift: { move: 'Hurl', frames: [1, 2, 3], fps: 6 },
    Throw: { move: 'Hurl', frames: [4, 5, 6], fps: 8 },
    Shout: { move: 'Speak', frames: [2, 3, 4, 5, 6, 7], fps: 8, loop: true },
    Laugh: { move: 'Laugh', frames: [1, 2, 3, 4, 5, 6, 7, 8], fps: 10 },
    Run: { move: 'Flee', frames: [1, 2, 3, 4, 5, 6, 7, 8], fps: 14, loop: true },
  },
  // His hands are empty in the owner's frames: the game's stone goes in them, frame by frame
  // (from his feet's point, facing right; measured from the cut frames), and leaves them as he
  // throws.
  hands: {
    Lift: [{ x: 30, up: 78 }, { x: 38, up: 102 }, { x: 22, up: 128 }],
    Throw: [{ x: 48, up: 110 }],
  },
  // The stone over his head in Lift's last frame.
  holds: { x: 22, up: 128 },
});
