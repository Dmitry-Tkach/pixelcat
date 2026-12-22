// Swinging ropes (the owner's idea, 2026-12-22): a rope hangs from a beam and swings by itself, left
// to right and back, like a pendulum. Pix catches it as his paws touch it in a jump or a fall, slides
// down to near its end and swings with it; Jump throws him off with the rope's own speed added, so
// letting go at the right moment is the skill; Down drops him. Catching one gives his double jump
// back, as landing does. The game side is systems/adventure/AdventureSwings.js; its rules (no
// Phaser) systems/adventure/swings.js.
//
// A level lists its swinging ropes (mapBuilder's swing()): { col, row, length, swingDeg, periodMs,
// phaseMs }. (col, row) is the cell its beam is in, right under ground or an island it hangs from
// (the level check insists): the beam sits at the top of the cell, the rope hangs from its middle. length: in cells. swingDeg: how far it swings each way from hanging straight down.
// periodMs: one swing there and back. phaseMs: where it is in its swing as the level starts, so
// ropes side by side can swing out of step. Left out, they're SWING.defaults.

export const SWING = {
  defaults: { length: 4, swingDeg: 38, periodMs: 2800, phaseMs: 0 },
  // Catching it: with his upper body, from his paws down to `catchReach` of the way to his feet (the
  // owner: hitting a rope's middle with his body went through it, when only his paws, over his head,
  // could catch it). Touching it (within `catchMargin` px) or crossing it between two frames, at
  // least `minGrip` of its length below the beam. He takes hold where he touches it, then slides
  // down it at `slideSpeed` px a second to hang `holdInset` px above its end.
  catchMargin: 18,
  catchReach: 0.6,
  minGrip: 0.1,
  slideSpeed: 700,
  holdInset: 18,
  // After letting go he can't catch the same rope again until his paws are this far from it (px).
  leaveBand: 40,
  // Jumping off: his jump (this share of a full jump's speed up), plus the rope's speed where his paws
  // are (`fling`: this share of it). The faster it's swinging his way as he lets go, the further.
  jumpShare: 0.85,
  fling: 1,
  // Hanging, his feet are this far under his paws (px): his frame's feet row less its grip row
  // (data/adventure/heroes.js PAWS_FRAME.feet, ROPE_GRIP), at the size he's shown (ADVENTURE_HERO).
  // Kept here, as the level checks can't load the hero's settings; a test keeps it in step.
  hangDepth: 152,
  grabMs: 286, // the catch: how long its pose shows before he hangs (his RopeGrab, 2 frames at 7 a second)
  // Its look: the zip line's braided rope (data/adventure/ropes.js ROPE), from a wooden beam drawn in
  // code until there's art: the beam's size (px) and colours, and a knot at the rope's end.
  depth: 3,
  beam: { w: 84, h: 24, bark: 0x6b3f1f, wood: 0x9a6233, rings: 0xc79a5b },
  endKnot: 8,
};
