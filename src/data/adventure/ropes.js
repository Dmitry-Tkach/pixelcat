// Ropes the cat hangs from and travels along, hand over hand (systems/adventure/AdventureRopes.js,
// its rules in systems/adventure/ropes.js). A rope is tied between two posts; it sags, and dips and
// bounces under his weight. He catches it by himself as his paws pass it in a jump or a fall, moves
// along it with Left and Right, drops with Down and hops off with Jump. While he hangs his paws are
// busy: no shooting, no claws.
//
// A level lists its ropes (mapBuilder's rope()): { from: [col, row], to: [col, row], sag }. Each end is
// the cell its post stands in (its floor is that cell's bottom). sag: px the middle hangs below the
// straight line between the ends; left out, ROPE.sagShare of the span, up to ROPE.sagMax.

export const ROPE = {
  thickness: 12, // px: the rope's width on screen
  depth: 3, // drawn over the ground, behind the cat (6): his paws close over it
  sagShare: 0.05, // how much it sags, as a share of its span, if the level doesn't say
  sagMax: 44, // px: never more than this
  // His weight: the rope dips this far under him in its middle, less towards its ends (none at them).
  loadDip: 30,
  // The dip is a spring: how stiff and how quickly it settles. A catch pushes it down by catchShare of
  // his fall speed (up to catchMax px/s); a hop off flicks it up at hopFlick px/s. Damped well, so it
  // gives once, softly, and settles: a calm rope (the owner, 2026-11-27: the first one jerked too much).
  stiffness: 150,
  damping: 19,
  catchShare: 0.18,
  catchMax: 220,
  hopFlick: -200,
  // Hand over hand, it bobs this many px, once a step: barely, a feeling of weight.
  stepBob: 1,
  segmentPx: 16, // px between the points it's drawn through
  // Its colours, matched to the autumn pack's rope (its rope post and rope planks).
  colours: { outline: 0x5a2e12, shadow: 0xa8621f, base: 0xe0a040, light: 0xf6c766 },
};

// The post each end is tied to, per world: its picture, and where the rope leaves it, in the picture's
// px (the front of its wrapped rope). A right-hand post is the same picture flipped. A world with no
// post here gets a plain knot, drawn by the game.
export const ROPE_POSTS = {
  autumn: { picture: 'post-rope', w: 55, h: 70, tie: { x: 40, y: 27 } },
};
// How high over its post's floor a rope is tied, in a world without a post picture.
export const ROPE_KNOT_HEIGHT = 43;

// How he hangs and moves.
export const HANG = {
  speed: 190, // px a second along the rope, hand over hand (his run is 420)
  stepMs: 333, // one hand over the other: how long a step takes, for the rope's bob (2 frames at 6 a second)
  endInset: 30, // px: he stops this far from a post
  // He catches the rope when his paws cross it, give or take this many px.
  catchMargin: 10,
  // After letting go he can't catch the same rope again until his paws are this far from it.
  leaveBand: 26,
  // Jump: a hop off, this share of his jump's speed, carrying him on at hopCarry of his top speed the
  // way he's steering. He has his double jump after it: catching a rope gives it back, as landing does.
  hopShare: 0.7,
  hopCarry: 0.8,
  grabMs: 286, // the catch: how long its pose shows before he hangs (its 2 frames at 7 a second)
  // He swings from his paws like a pendulum, drawn by the game (stepSwing in systems/adventure/
  // ropes.js), so the drawings needn't move his body: radians, and a second.
  //   period: one swing there and back. damping: how quickly a swing dies down (a share a second).
  //   catchKick: the swing his speed across gives him as he catches the rope, per px/s, up to maxAngle.
  //   lean: moving along, his body trails behind his paws this far. idle: hanging still, he sways
  //   gently this far either way, idleMs there and back, so he's never quite still.
  swing: { period: 1.5, damping: 1.8, catchKick: 0.0007, maxAngle: 0.3, lean: 0.07, idle: 0.025, idleMs: 3200 },
};

// The route checker's share of what he can really do, as for its jumps (systems/adventureRoutes.js),
// so a player who isn't perfect still makes it.
export const JUMP_REACH_SAFE_SHARE = 0.8;
