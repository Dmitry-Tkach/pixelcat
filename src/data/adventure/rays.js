// The crystal ray puzzle (the owner's idea, 2026-12-27): a lamp shoots a ray of light, and pointing
// crystals send it on. Pix hits a crystal, with his claws or a round, and it turns to its next aim; the
// ray leaves from its tip. Turned the right way, one after another, the crystals make one long ray
// track to the crystal lock, and its door opens for good.
//
// A level lists its puzzles as rays: [{ lamp, crystals, lock, door }]:
//   lamp: { col, row, aim }            where the ray starts, and which way (RAY_AIMS)
//   crystals: [{ col, row, aims, start }]  each one's aims, in the order hits turn it through them, and
//                                      which it starts at (its place in aims, 0 if left out)
//   lock: { col, row }                 where the ray must arrive
//   door: { col, rows: [from, to] }    what opens: a slab filling these cells, sliding up into the
//                                      ground over it
// The lamp, the crystals and the lock are in the cell their light is in, one cell over the cell of the
// floor they stand on: the ground or island is two rows below them.
// Rules: systems/adventure/rayTrack.js. Shown by systems/adventure/AdventureRays.js.

// The eight ways a ray can go, in cells.
export const RAY_AIMS = {
  right: { dc: 1, dr: 0 }, downRight: { dc: 1, dr: 1 }, down: { dc: 0, dr: 1 }, downLeft: { dc: -1, dr: 1 },
  left: { dc: -1, dr: 0 }, upLeft: { dc: -1, dr: -1 }, up: { dc: 0, dr: -1 }, upRight: { dc: 1, dr: -1 },
};

// turnMs: how long a crystal takes to turn (less than a claw's cooldown, so every claw counts).
// quietMs: a burst from the minigun turns a crystal once: it turns again only after no round has hit it
// for this long. speed: how fast the light runs along its track (px a second), so the player's eye
// follows it to the next crystal. hit: how far round a crystal's middle a round or a claw hits it (px).
export const RAY = { turnMs: 260, quietMs: 260, speed: 2200, hit: 40 };

// How it looks. standUnder: the floor is this many rows under a crystal's cell. Depths: over the ground
// (2), behind Pix; the door behind the ground, so it slides up out of sight. width: the ray's, its glow's
// and its bright middle's. pulse: how much its glow breathes, and how long a breath takes.
export const RAY_LOOK = {
  standUnder: 2,
  depth: { door: 1.9, stand: 2.5, ray: 2.6, crystal: 2.8 },
  colour: 0x5fe9ff, core: 0xffffff, width: { glow: 26, core: 6 },
  pulse: { from: 0.75, ms: 700 },
  doorMs: 1100,
};
