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

// Her moves: the strip each is cut from (`file`, in images/sprites/sidi), its frames (in `rows`, read
// left to right, row after row, if the sheet has more than one), how fast it plays (frames a second)
// and whether it loops. `air`: she does it flying (the propeller spins);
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
  // Her air strike: flying in fast, her fist drawn back, a punch, and her fist held out after it.
  Lunge: { file: 'lunge', frames: 8, rows: 2, fps: 14, air: true },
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

// ----- Sidi in a level (systems/adventure/AdventureSidi.js and AdventureSidiJobs.js) -----
//
// She flies beside Pix all through a level, a little behind him and above, and does jobs that open
// his way:
// - scene spots: as he comes up, he stops, and she flies ahead to the job with the camera following;
//   she does it and flies back to him. A scene plays until the level is first finished; after that
//   the job is done before he gets there. Jump or slide skips it, and the job is done at once;
// - call spots: a sign shows over the job when he's near, and the help key sends her to do it;
// - near gunners, the help key sends her as a decoy: they shoot at her for a while instead of him.

// Her picture's place: her frame's feet row and middle column as a fraction of it (its origin), and
// the size she's shown at (Pix's ADVENTURE_HERO.scale, so she stands a little taller than him).
export const SIDI_LOOK = { scale: 0.8, originX: SIDI_FRAME.middle / SIDI_FRAME.w, originY: SIDI_FRAME.feet / SIDI_FRAME.h, depth: 5.5 };
// Her propeller's spin (systems/adventure/AdventureSidiPropeller.js), over the blur drawn in her
// frames (the owner: it looked still). Seen from the side, its two blades sweep to and fro across
// the disc the blur shows: `revsPerSecond` turns a second (slow enough to see, as a real one's spin
// can't be), each blade a streak `width` px wide (before her scale) in `colour`, with `ghosts`
// fainter copies trailing it, `trailRad` apart. The blade on the blur's side is drawn over her; the
// other passes behind her head. A soft `glint` flashes along the disc as the blades lie flat across it.
export const SIDI_PROPELLER = {
  revsPerSecond: 6,
  width: 3.5,
  colour: 0xfff3cf,
  alpha: 0.9,
  ghosts: 3,
  trailRad: 0.35,
  glint: { colour: 0xffffff, alpha: 0.35 },
};
// Her body, for the gunners to aim at and their shots to hit (px, before her scale): around her
// middle when she flies.
export const SIDI_BODY = { w: 70, h: 90, offsetUp: 120 };

// Following Pix: where she flies from him (px: `behind` him, the way he isn't facing, and `above`
// his feet), how softly she catches up (`smoothMs`: the longer, the softer) and her top speed. She
// bobs `bob` px up and down every `bobMs`. Further than `jumpTo` from her place (after a fall back
// to a checkpoint), she's put there at once. Now and then, when he stands still for `idleMs`, she
// cheers a moment, at most every `cheerEveryMs`.
// Free flight near Pix (systems/adventure/sidiWander.js): she isn't fixed to one place beside him.
// - Wandering: she picks a spot near him (from `back` px behind to `ahead` px ahead of him, `up`
//   px above his feet: always over his gun's line, so she's never in front of his shots), flies
//   there gently (`pace`), hovers `hoverMs` (shortest, longest), and picks another.
// - Leash: further than `leash` px from him, or when he runs faster than `keepUpSpeed` px a
//   second, she drops what she's doing and keeps up, at her following speed (SIDI_FOLLOW).
// - Curious: every `look.everyMs` or so she flies over to something near him (within `look.reach`, inside the leash,
//   px) she hasn't looked at yet, hovers `look.over` px over it for `look.ms`, facing it.
// - Resting: when he stands still for `rest.afterMs`, she lands on the ground `rest.side` px beside
//   him and stands there until he moves.
export const SIDI_WANDER = {
  back: 140, ahead: 220, up: [100, 200], hoverMs: [700, 1800],
  pace: { smoothMs: 650, maxSpeed: 300, jumpTo: 1400 },
  leash: 300, keepUpSpeed: 280,
  look: { everyMs: 5000, reach: 240, ms: 1500, over: { coin: 70, chest: 90, enemy: 150, job: 90, item: 70 } },
  rest: { afterMs: 6000, side: 90 },
};

export const SIDI_FOLLOW = {
  behind: 80, above: 120, smoothMs: 220, maxSpeed: 1100, bob: 7, bobMs: 1100, jumpTo: 1400,
  idleMs: 2500, cheerEveryMs: 9000,
};

export const SIDI_HELP = {
  key: 'E', // the help key
  flySpeed: 560, // px a second, flying to a job or to the gunners
  flyMinMs: 350, // the shortest flight, so a short hop isn't a jump cut
  // Her flying frames are drawn higher in her frame than her landing's first: flying in to land,
  // she arrives this far (px, on screen) below her place, so the landing starts where the flight ends.
  flyLow: 16,
  jobBeatMs: 250, // a moment's hold on her job's last frame, so the player sees what it did
  cheerMs: 600, // her cheer in the air after a job, before she flies back to Pix
  scenePanMs: 600, // the camera's glide to her in a scene, and back
  // A call spot's sign shows while Pix is within these many cells of it.
  callReach: { across: 5, up: 4 },
  // The decoy: Pix calls her when a gunner is within `reach` cells of him (no call spot near). She
  // hovers `above` cells over the nearest gunner, on Pix's side by `side` cells, swaying `sway` px,
  // for `ms`, then flies back. Gunners within `pulls` cells of her shoot at her. A hit makes her
  // dizzy for `dizzyMs` (she can't be hurt): the gunners turn back to Pix, and she flies back after.
  // She needs `restMs` before she can be a decoy again.
  decoy: { reach: 9, above: 2.5, side: 1.5, sway: 40, swayMs: 700, ms: 3000, pulls: 10, dizzyMs: 1500, restMs: 6000 },
};

// Her bombs: her energy fills by itself, a full bar (a bomb) every `chargeMs` (a small bar beside
// the hearts shows it, at `hud`, in `segments`). With a full bar, the help key near an enemy (within `reach` cells of Pix) sends her
// up over it, `above` cells over its head, carrying a bomb, and she drops it: it falls with
// `gravity` (px a second, each second), aimed ahead of an enemy on the move, and bursts on the
// ground or on an enemy, or after `fuseMs`. Its blast stuns every enemy within `blast` cells for
// `stunMs`: dizzy, still, and harmless to touch, for Pix to finish. It never hurts Pix.
// `paws`: where the bomb sits as she carries it, from her feet point (px, on screen, the way she
// faces, and up). `releaseAt`: the frame of her drop that lets go. Her cheer after it lasts `cheerMs`.
export const SIDI_BOMB = {
  chargeMs: 15000, segments: 10, reach: 9, above: 3, gravity: 1500, fuseMs: 1600, blast: 1.6, stunMs: 2200,
  paws: { x: 18, up: 40 }, releaseAt: 3, cheerMs: 500, scale: 0.9,
  hud: { x: 260, y: 36, segment: 9, gap: 2, height: 14 },
};

// Her air strike's dive (lunge.png; her brain chooses when: data/adventure/sidiBrain.js). She flies up `rise` cells over the target and `back` cells behind
// it, and dives at it, her Lunge playing: she follows it as it moves, and her fist reaches it on her
// Lunge's `hitFrame`, on its middle. `fist`: where her fist
// is in her Lunge, from her feet point (px, on screen, the way she faces, and up). After it she's
// thrown back `recoil` px (across, up) over `recoil.ms`, cheers `cheerMs`, and flies back to Pix.
export const SIDI_STRIKE = {
  rise: 2.5, back: 2.5, hitFrame: 5, fist: { x: 40, up: 75 },
  recoil: { x: 70, y: 50, ms: 260 }, cheerMs: 500, shake: { ms: 140, strength: 0.005 }, sound: 'sidiPunch',
};

// The help button: a small box at the bottom of the screen, in the story's look, that pops up
// whenever the help key would send her to do something, with her face, the key and what she'd do
// (the chosen action's `label`, data/adventure/sidiBrain.js). It can be tapped too. Its
// middle is `fromBottom` px above the screen's bottom. `face`: the part of her standing frame
// shown as her face (px, in the frame), at `faceScale`. It pops in over `popMs` and, while it
// shows, breathes in and out by `pulse` every `pulseMs`. Whether to show it is checked every
// `checkMs`, not every frame (a slow computer has enough to do).
export const SIDI_BUTTON = {
  fromBottom: 64, depth: 100, checkMs: 100, popMs: 220, pulse: 1.06, pulseMs: 520,
  face: { x: 68, y: 48, w: 80, h: 74 }, faceScale: 0.7,
};

// The dead tree she fells (a rope job): the owner's drawing (`sheet`), standing upright, its flat
// cut base at the bottom. tools/adventure-sidi-tree-art.mjs prepares it into the Wood world's art
// as `name`, `height` px tall (the longest tree a level has), its trunk's middle in the picture's
// middle, so it turns about its trunk. A tree of another length is shown scaled to it. Without the
// drawing, the game draws a stand-in (systems/adventure/sidiStandIns.js).
export const SIDI_TREE_ART = { sheet: 'images/levels/forest/falling-tree.png', name: 'sidi-tree', height: 564 };

// Her jobs: the move she does, and where she is for it. On the ground (lever, button, ladder): she
// lands beside the thing, `stand` px across from its middle (negative: to its left), facing it.
// In the air (`air`: the rope): she hovers with her hands at the cut, `hands` px from her feet
// point (across, the way she faces, and up). `actAt`: the frame of the move when the job happens
// (the lever flips, the ladder falls, the rope parts).
export const SIDI_JOBS = {
  lever: { move: 'TurnLever', stand: -38, actAt: 4 },
  button: { move: 'PressButton', stand: -34, actAt: 4 },
  ladder: { move: 'DropLadder', stand: -40, actAt: 4 },
  rope: { move: 'CutRope', air: true, hands: { x: 40, up: 54 }, actAt: 4 },
};

// The key of one of her frames, and of one of her moves' animation.
export const sidiFrameKey = (move, frame) => `sidi-${move.toLowerCase()}-${frame}`;
export const sidiFramePath = (move, frame) => `assets/sprites/sidi/${move.toLowerCase()}-${frame}.png`;
export const sidiAnimKey = (name) => `sidi-${name}`;

/** How long a move takes to play once (ms). */
export function sidiMoveMs(name) {
  return (sidiFrames(name).length / sidiTiming(name).fps) * 1000;
}
