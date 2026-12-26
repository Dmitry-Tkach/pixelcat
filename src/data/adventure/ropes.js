// Ropes the cat slides along, hanging from them, as Rayman Legends' zip lines go (the owner's choice,
// 2026-11-27): systems/adventure/AdventureRopes.js, its rules in systems/adventure/ropes.js. A rope is
// tied between two posts; it sags, and dips under his weight. He catches it by himself as his paws pass
// it in a jump or a fall, and slides along it by himself: down a sloping rope, or along a level one the
// way he was going. Faster downhill, slower uphill. The player doesn't steer him on it: Jump hops off
// (keeping his speed), Down drops. Where his feet meet the ground he lets go and runs on; at a rope's
// end he's flung off it. While he hangs his paws are busy: no shooting, no claws.
//
// A level lists its ropes (mapBuilder's rope()): { from: [col, row], to: [col, row], sag }. Each end is
// the cell its post stands in (its floor is that cell's bottom); [col, row, 'tall'] ties that end to a
// tall pole instead of a short post. A zip line needs its ends high: hanging, his feet are about
// 150 px under his paws, so the end he slides to wants a tall pole, or he'd hit the ground before it. sag: px the middle hangs below the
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
  segmentPx: 16, // px between the points it's drawn through
  // Its colours, matched to the autumn pack's rope (its rope post and rope planks).
  colours: { outline: 0x5a2e12, shadow: 0xa8621f, base: 0xe0a040, light: 0xf6c766 },
};

// The posts a rope's ends are tied to, per world, short and tall: the picture, and where the rope
// leaves it, in the picture's px. The short post has the rope wrapped round it, drawn (a right-hand
// one is the same picture flipped); the tall pole is the walkways' timber post, the rope tied just under
// its iron band, its wrap drawn by the game (wrap). A world with no posts here gets a plain knot.
export const ROPE_POSTS = {
  autumn: {
    short: { picture: 'post-rope', w: 55, h: 70, tie: { x: 40, y: 27 } },
    tall: { picture: 'scaffold-post', w: 62, h: 315, tie: { x: 31, y: 22 }, wrap: true },
  },
};
// How high over its floor a rope is tied, in a world without post pictures.
export const ROPE_KNOT_HEIGHT = { short: 43, tall: 293 };

// How he hangs and slides.
export const HANG = {
  // His slide, in px a second along the rope (his run is 420): he starts at `start` (or his own speed,
  // if faster), gains `pull` px/s a second for each unit the rope drops (as a slope: down over across),
  // loses it climbing, and stays between `min` and `max`. A rope counts as sloping, so he always slides
  // down it, if its ends are `slopeFrom` px apart in height; on a level one he goes the way he was
  // going, or faced.
  slide: { start: 340, min: 260, max: 640, pull: 1500, slopeFrom: 40 },
  // At a rope's end he's flung off, on at his speed and up at this speed (px a second).
  endPop: -420,
  endInset: 30, // px: he's let go this far from a post
  // He catches the rope when his paws cross it, give or take this many px.
  catchMargin: 10,
  // After letting go he can't catch the same rope again until his paws are this far from it.
  leaveBand: 26,
  // Jump: a hop off, this share of his jump's speed, carrying on at his sliding speed. He has his double
  // jump after it: catching a rope gives it back, as landing does.
  hopShare: 0.7,
  grabMs: 286, // the catch: how long its pose shows before he hangs (its 2 frames at 7 a second)
  // He swings from his paws like a pendulum, drawn by the game (stepSwing in systems/adventure/
  // ropes.js), so the drawings needn't move his body: radians, and a second.
  //   period: one swing there and back. damping: how quickly a swing dies down (a share a second).
  //   catchKick: the swing his speed across gives him as he catches the rope, per px/s, up to maxAngle.
  //   lean: sliding, his body trails behind his paws, this far at his top speed (less, slower).
  swing: { period: 1.5, damping: 1.8, catchKick: 0.0007, maxAngle: 0.3, lean: 0.16 },
};

// A zip line's obstacles (the owner's zip-line runs, 2026-11-29; a level gives them by column,
// mapBuilder's rope()), drawn in code for now (systems/adventure/ropeObstacles.js), till the owner's art:
// - knot: a thorny knot on the rope. Sliding into it, hanging, hurts him (he holds on and slides on):
//   he hops over it. reach: px either side of its middle his paws mustn't pass; size: px across.
// - branch: a low branch hanging over the rope, its tip `clear` px over it: hanging, he passes under
//   it; hopping there, he hits it (hurt, he falls back onto the rope). width: px across what hurts;
//   tall: px up from its tip it's drawn (off the top of the view).
// - gap: the rope broken: sliding into it he falls; he hops across and catches it past it. Its ends
//   fray and droop (px), drawn.
// Hit, he loses a heart but keeps hold and slides on (the owner's choice): the ride goes on.
export const ROPE_OBSTACLES = {
  knot: { reach: 26, size: 60 },
  branch: { width: 50, clear: 20, tall: 520 },
  gap: { fray: 16, droop: 22 },
};

// The route checker's share of what he can really do, as for its jumps (systems/adventureRoutes.js),
// so a player who isn't perfect still makes it.
export const JUMP_REACH_SAFE_SHARE = 0.8;
