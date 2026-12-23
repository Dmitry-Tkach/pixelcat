// The Rising Shaft (the owner's design for The Hidden Dam's end, 2026-12-23, in place of the flood):
// a tall tower, empty inside, a little water at its foot and a raft on it. Sidi flies to the top
// and turns a lever: water pours in and the shaft fills, steadily, lifting the raft. Pix rides it up,
// steering it left and right (while he's on it, the arrow keys move the raft, not him), dodging the
// stones Rocco drops from a beam at the top. A stone on Pix costs a heart; a stone on the raft cracks
// it, and the third breaks it (he falls in: back to the foot, the water down, the raft mended). At
// the top Rocco runs off, and the exit is on the clifftop. The rules are plain code (systems/
// adventure/risingShaft.js); systems/adventure/AdventureRisingShaft.js shows them.
//
// A level sets shaft: { pool, cols, top, beamRow, lever, rowsPerSecond? }:
//   pool: the index of the shaft's pool (in pools; its surface the water's start, `rises: true`,
//     as the shaft moves it, not the levers); its raft is a float on it with steer: true;
//   cols: [from, to]: the shaft's inside, where the raft and Rocco go;
//   top: the row the water stops at (its raft then level with the way out);
//   beamRow: the row of the beam Rocco walks on, over the shaft (drawn only: no one stands on it);
//   lever: { col, row }: where Sidi turns the lever (her job's, with starts: 'shaft').

// leadMs: from the lever to the water gushing (the pipe gurgles first); restartMs: likewise, after
// he's back at the checkpoint (the lever's already turned), so he has time to get on the raft.
// rowsPerSecond: how fast the water rises. steer: the raft's speed (px a second) as he steers it.
// raftHits: stones the raft takes; the last breaks it.
// stone: how often Rocco drops one (ms between, from the foot to the top: quicker as he rises), how
//   long he holds it up first, its shadow showing where it'll land (warnMs, likewise), how hard it
//   falls (px a second, a second), and its size (px across: the biggest; the owner's stones are
//   big and small, data/adventure/towerTrapArt.js). Each drops straight down from where
//   it's held, so its shadow never moves.
//   gapMs: no two stones let go closer together than this, so there's always a way out between them.
// rocco: how fast he walks along his beam after Pix (px a second); runMs: his running off at the end.
// helpers: Rocco's two helper rats (the owner's picture, images/previews/tower-trap.png): from
//   `from` of the way up (0 the foot, 1 the top) they run in along the beam from its right end,
//   each with a stone, stop over a spot a little to one side of Pix (lead px: one left, one right,
//   to box him in), hold it up (the stone's warning) and drop it, then run back for another. speed:
//   their run (px a second); everyMs: their wait for the next stone (from `from` to the top).
export const SHAFT = {
  leadMs: 700,
  tauntMs: 2600, // Rocco's taunt, this long after the water comes (the first line is the warning)
  restartMs: 2500,
  rowsPerSecond: 0.6,
  steer: 260,
  raftHits: 3,
  stone: { everyMs: [2400, 1300], warnMs: [1000, 550], gravity: 1500, size: 56, gapMs: 450 },
  rocco: { speed: 200, runMs: 1600 },
  helpers: { count: 2, from: 0.35, speed: 300, everyMs: [2600, 1600], lead: 110 },
};

// What Rocco says (his stand-in until his art).
export const SHAFT_LINES = {
  locked: 'The door slammed shut!',
  flood: 'Water! Get on the raft!',
  start: 'Rocco: "Going up, kitty? Have some rocks!"',
  helpers: 'Rocco: "Boys! More rocks!"',
  cracked: 'Your raft is cracking!',
  broke: 'Your raft broke!',
  end: 'Rocco: "Out of rocks?! Next time, cat!"',
};

// What's wrong with a level's shaft, as messages.
export function shaftProblems(level) {
  const shaft = level.shaft;
  if (!shaft) return [];
  const errors = [];
  const pool = level.pools?.[shaft.pool];
  if (!pool) return ["the shaft's pool must be one of the level's pools"];
  if (!pool.rises) errors.push("the shaft's pool must say rises: true (the shaft fills it, not levers)");
  if (!(shaft.top < pool.surface)) errors.push("the shaft's water must rise: its top over its pool's surface");
  if (!(shaft.beamRow < shaft.top - 2)) errors.push("Rocco's beam must be over the top of the water, with room for the raft and Pix");
  const raft = (level.floats ?? []).find((f) => f.pool === shaft.pool && f.steer);
  if (!raft) errors.push('the shaft needs a raft: a float on its pool with steer: true');
  if (!(shaft.cols[0] >= pool.cols[0] && shaft.cols[1] <= pool.cols[1])) errors.push("the shaft's columns must be inside its pool's");
  return errors;
}
