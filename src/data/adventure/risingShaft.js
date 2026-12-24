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
//   stair, pile, away: Rocco's and his helpers' way in and out (systems/adventure/shaftDressing.js
//     shaftWay): a doorway in the right pillar on the beam, a stair outside down to the ground, the
//     stone pile at its foot, and where they run off to at the end;
//   and Sidi's lever is her job (with starts: 'shaft'), outside, away from Rocco.

// leadMs: from the lever to the water gushing (the pipe gurgles first); restartMs: likewise, after
// he's back at the checkpoint (the lever's already turned), so he has time to get on the raft.
// rowsPerSecond: how fast the water rises. steer: the raft's speed (px a second) as he steers it.
// raftHits: stones the raft takes; the last breaks it. shelfHits: stones a shelf on the walls takes;
//   the last breaks it and it falls (the owner's wish: cover once, never a safe place to wait in).
//   It's whole again when Pix is back at the checkpoint.
// stone: how often Rocco drops one (ms between, from the foot to the top: quicker as he rises), how
//   long he holds it up first, its shadow showing where it'll land (warnMs, likewise: no longer than
//   his Lift move, the owner's wish: they throw without waiting), how hard it falls (px a second, a
//   second: slow, the owner's wish, so there's time to see them coming, its shadow still showing,
//   but many of them), and its size (px across: the biggest; the owner's stones are
//   big and small, data/adventure/towerTrapArt.js).
//   gapMs: no two stones let go closer together than this, so there's always a way out between them.
//   throw: each is thrown, not dropped (the owner's wish): forward at where it's aimed and `down`
//   (px a second) to start, gravity bending its way into a curve; the thrower stands `aside` px
//   from where he aims (on his side of it), and throws no further across than `reach` px. Its
//   shadow is where it'll land, and stays there.
// rocco: how fast he walks along his beam after Pix (px a second); run: how fast he and his helpers
//   run off at the end (out the doorway, down the stair and away).
// helpers: Rocco's helper rats (`count`: three, the owner's wish) (the owner's picture, images/previews/tower-trap.png): from
//   `from` of the way up (0 the foot, 1 the top) they come from the stone pile on the landing
//   outside the doorway (close to Rocco) and in along the beam, each with a stone, aim at a spot a little to one side of Pix
//   (lead px: one left, one right, to box him in; the third, `wide` times as far, on the left), hold it up (the stone's warning) and throw it,
//   then run back for another. speed: their run (px a second); everyMs: the time between
//   their stones (from `from` to the top: their trip there and back is taken off their wait at the
//   pile, never under pileMinMs).
//   The last joins later, from `lastFrom` of the way up: it gets harder as he rises.
// decoy: Sidi buzzing round Rocco's head (the help key, data/adventure/sidiBrain.js 'distract'):
//   for `ms` no one starts a new stone (stones already held up still drop); she hovers `above` rows
//   over the beam, `side` columns to his side, swaying `sway` px; then she rests `restMs`.
export const SHAFT = {
  leadMs: 700,
  restartMs: 2500,
  rowsPerSecond: 0.6,
  steer: 260,
  raftHits: 3,
  shelfHits: 1,
  stone: { everyMs: [600, 300], warnMs: [500, 500], gravity: 160, size: 56, gapMs: 350, throw: { down: 80, aside: 110, reach: 200 } },
  rocco: { speed: 200, run: 330 },
  helpers: { count: 3, from: 0.35, lastFrom: 0.6, speed: 400, everyMs: [1000, 500], lead: 110, wide: 2.2, pileMinMs: 150 },
  decoy: { ms: 3500, above: 2.2, side: 0.9, sway: 46, swayMs: 600, restMs: 7000 },
};

// What Rocco says (his stand-in until his art).
export const SHAFT_LINES = {
  locked: 'The door slammed shut!',
  flood: 'Water! Get on the raft!',
  start: 'Rocco: "You will never get out of this tower!"',
  rally: 'Rocco: "Come on, guys, let\'s do it!"',
  helpers: 'Rocco: "Boys! More rocks!"',
  lastHelper: 'Rocco: "Everybody! ROCKS!"',
  decoy: 'Rocco: "Shoo! Get away from me, you pest!"',
  cracked: 'Your raft is cracking!',
  broke: 'Your raft broke!',
  end: 'Rocco: "Out of rocks?! Next time, cat!"',
  escaped: 'Rocco: "He got out! RUN!"',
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
  const doors = shaft.pillars?.right?.doors ?? [];
  if (!shaft.stair || !shaft.pile || shaft.away === undefined) errors.push("Rocco and his helpers need their way: the shaft's stair, pile and away");
  else if (!doors.some(([first, last]) => last === shaft.stair.top - 1 && last - first >= 1)) errors.push("the right pillar needs a doorway on the beam (its last row over the stair's top), at least 2 rows tall");
  // The balcony (a picture over its tiles): from the right pillar out past the stair's foot and
  // where they run off to, on the stair's foot's row; its tiles hidden, so no ground shows or grows.
  const balcony = shaft.balcony;
  if (balcony && shaft.stair) {
    const { cols: [from, to], row } = balcony;
    if (from !== shaft.pillars.right.cols[1] + 1) errors.push("the balcony must start right beside the right pillar");
    if (row !== shaft.stair.bottom) errors.push("the balcony must be on the stair's foot's row");
    if (to < shaft.stair.cols[1] + 1 || to < shaft.away) errors.push("the balcony must reach past the stair's foot and where they run off to");
    if (!(level.hiddenTiles ?? []).some((h) => h.row === row && h.cols[0] <= from && h.cols[1] >= to)) errors.push("the balcony's tiles must be hidden (level.hiddenTiles): its picture is what shows");
    // Rocco's balloon (systems/adventure/AdventureRoccoBalloon.js; `col`, `row`: its basket's rim's
    // middle, in tiles): tied off the balcony's end, out in the open sky, its rim a little under the
    // balcony's floor, so they jump down into it from where they run off to.
    const balloon = shaft.balloon;
    if (balloon) {
      const edge = to + 1, floor = row;
      if (shaft.away !== to) errors.push("with a balloon, they run off to the balcony's end, to jump into it");
      if (balloon.col < edge + BALLOON_REACH.clear || balloon.col > edge + BALLOON_REACH.far) errors.push(`the balloon's basket must hang ${BALLOON_REACH.clear} to ${BALLOON_REACH.far} tiles past the balcony's end`);
      if (balloon.row < floor || balloon.row > floor + BALLOON_REACH.below) errors.push(`the balloon's rim must be up to ${BALLOON_REACH.below} tiles under the balcony's floor`);
    }
  }
  return errors;
}

// Where the balloon can hang (tiles): its basket's middle this far past the balcony's end, at least
// (its basket's half width and a gap, for the rope it's tied by) and at most (a jump they make), and
// its rim up to this far under the balcony's floor.
export const BALLOON_REACH = { clear: 2.5, far: 4.5, below: 2 };
