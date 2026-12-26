// Rocco's helper rats (the owner's design: images/sprites/rat-helper/design.png): their moves, from
// the owner's ChatGPT strips (images/sprites/rat-helper, prompts in
// prompts/story/sprites/helper-rat-02 to 04), cut by tools/cut-rat-helper.mjs
// (data/adventure/stripCharacter.js says how).
//
// Two of them help Rocco in the Rising Shaft (systems/adventure/AdventureRisingShaft.js): they run
// in along his beam with a stone on the shoulder, lift it and drop it, and scurry back for another.
import { stripCharacter } from './stripCharacter.js';

export const RAT_HELPER = stripCharacter('rat-helper', {
  folder: 'rat-helper',
  // A bit shorter than Rocco (136).
  frame: { w: 200, h: 200, feet: 190, middle: 100 },
  height: 112,
  // A strip a move. ChatGPT drew him smaller in two of them: `drawn` is how big, against the drop
  // strip, measured by his ear and his head (ear tip to chin).
  sheets: [
    { file: 'carry', drawn: 0.74, rows: [{ move: 'Carry', frames: 8 }] },
    { file: 'drop', rows: [{ move: 'Drop', frames: 6 }] },
    { file: 'run-away', drawn: 0.81, rows: [{ move: 'Run', frames: 8 }] },
  ],
  // He stands straight in Drop's last frame, giggling behind his paws.
  stand: { move: 'Drop', frame: 6 },
  // Drop is two halves: Lift (the stone from his shoulder up over his head, held there: the warning)
  // and Throw (let go; he giggles). Drop's fifth frame isn't played: the stone he lets fall is drawn
  // at his feet, joined to him (the game's stone falls from over his head). He scurries back for
  // another stone in his panicked run.
  anims: {
    // Waiting at the stone pile, or for Sidi to be gone: standing with a stone on his shoulder.
    Wait: { move: 'Drop', frames: [1], fps: 1, loop: true },
    Carry: { move: 'Carry', frames: [1, 2, 3, 4, 5, 6, 7, 8], fps: 14, loop: true },
    Lift: { move: 'Drop', frames: [1, 2, 3, 4], fps: 10 },
    Throw: { move: 'Drop', frames: [6], fps: 1 },
    Run: { move: 'Run', frames: [1, 2, 3, 4, 5, 6, 7, 8], fps: 16, loop: true },
  },
  // The stone over his head in Lift's last frame (measured by tools/cut-rat-helper.mjs).
  holds: { x: 8, up: 114 },
});
