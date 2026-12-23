// Rocco the Rat King, Pix and Sidi's rival: his moves, from the owner's ChatGPT sheet
// (images/sprites/rocco/tower-trap-moves.png, prompts in prompts/story/sprites/rocco-06 to 09), cut
// by tools/cut-rocco.mjs (data/adventure/stripCharacter.js says how).
//
// He's in the Rising Shaft (systems/adventure/AdventureRisingShaft.js): walking his beam after Pix,
// lifting stones and dropping them, shouting, and running away once the water's at the top.
import { stripCharacter } from './stripCharacter.js';

export const ROCCO = stripCharacter('rocco', {
  folder: 'rocco',
  // He stands a little taller than Pix (120), as in the owner's scene picture.
  frame: { w: 200, h: 200, feet: 190, middle: 100 },
  height: 136,
  // One sheet, a move a row. The stone lying by the Drop row's last frames is left out: the game
  // drops its own stone.
  sheets: [{
    file: 'tower-trap-moves',
    rows: [
      { move: 'Walk', frames: 7 },
      { move: 'Drop', frames: 8 },
      { move: 'Shout', frames: 6 },
      { move: 'Run', frames: 7 },
    ],
  }],
  // He stands straight in the Drop row's last frame: hands on hips, smug.
  stand: { move: 'Drop', frame: 8 },
  // Drop is two halves: Lift (crouch, pick a stone up, raise it over his head and hold it there:
  // the warning) and Throw (it's let go, and he stands back, pleased with himself).
  anims: {
    Stand: { move: 'Drop', frames: [8], fps: 1, loop: true },
    Walk: { move: 'Walk', frames: [1, 2, 3, 4, 5, 6, 7], fps: 12, loop: true },
    Lift: { move: 'Drop', frames: [1, 2, 3, 4, 5, 6], fps: 12 },
    Throw: { move: 'Drop', frames: [7, 8], fps: 8 },
    Shout: { move: 'Shout', frames: [1, 2, 3, 4, 5, 6], fps: 10, loop: true },
    Run: { move: 'Run', frames: [1, 2, 3, 4, 5, 6, 7], fps: 14, loop: true },
  },
  // The stone over his head in Lift's last frame (measured by tools/cut-rocco.mjs).
  holds: { x: -8, up: 127 },
});
