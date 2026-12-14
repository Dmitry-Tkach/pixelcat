// Sidi the fox, Pix's friend and helper in the adventure: her moves, from the owner's ChatGPT strips
// (images/sprites/sidi, prompts in prompts/sidi-helper), cut by tools/cut-sidi.mjs into her frames
// (images/sprites/sidi/frames, `<Move> (n).png`) and prepared into public/assets/sprites/sidi
// (`<move>-n.png`) by npm run assets. sidi-preview.html plays them.
//
// She flies beside Pix with the old wizard's propeller pack, and lands to work on the ground.

// Her frame: every frame is this size, her boots on row `feet` when she stands, her middle on column
// `middle`. She stands SIDI_HEIGHT tall in it (from the top of her ears to her boots), a little
// taller than Pix (120), as in the story's pictures.
export const SIDI_FRAME = { w: 200, h: 200, feet: 188, middle: 100 };
export const SIDI_HEIGHT = 128;

// Her moves: the strip each is cut from (`file`, in images/sprites/sidi), its frames, how fast it
// plays (frames a second) and whether it loops. `air`: she does it flying (the propeller spins);
// the others are on the ground (the propeller still). TakeOff is her landing played backwards, so
// it has no strip of its own (`reverse`).
export const SIDI_MOVES = {
  // Flying.
  Fly: { file: 'fly', frames: 6, fps: 10, loop: true, air: true },
  Carry: { file: 'carry', frames: 6, fps: 10, loop: true, air: true },
  Drop: { file: 'drop', frames: 6, fps: 10, air: true },
  Throw: { file: 'throw', frames: 6, fps: 12, air: true },
  CutRope: { file: 'cut-the-rope', frames: 6, fps: 9, air: true },
  PullChain: { file: 'pull-chain', frames: 6, fps: 9, air: true },
  Cheer: { file: 'cheer', frames: 6, fps: 10, loop: true, air: true },
  // Coming down, and back up.
  Land: { file: 'land', frames: 6, fps: 10 },
  TakeOff: { reverse: 'Land' },
  // On the ground.
  Stand: { file: 'stand', frames: 6, fps: 6, loop: true },
  ReadRune: { file: 'read-rune', frames: 6, fps: 8 },
  TurnLever: { file: 'turn-lever', frames: 6, fps: 8 },
  PushStone: { file: 'push-stone', frames: 8, fps: 8, loop: true },
  PressButton: { file: 'press-button', frames: 6, fps: 10 },
  DropLadder: { file: 'drop-ladder', frames: 6, fps: 8 },
};

/** The frames a move plays, in order: [{ move, frame }] (a reversed move plays another's backwards). */
export function sidiFrames(name) {
  const move = SIDI_MOVES[name];
  if (move.reverse) return sidiFrames(move.reverse).reverse();
  return Array.from({ length: move.frames }, (_, i) => ({ move: name, frame: i + 1 }));
}

/** How a move plays: its frame rate and whether it loops (a reversed move plays as the one it reverses). */
export function sidiTiming(name) {
  const move = SIDI_MOVES[name];
  return move.reverse ? { ...sidiTiming(move.reverse), loop: false } : { fps: move.fps, loop: Boolean(move.loop) };
}
