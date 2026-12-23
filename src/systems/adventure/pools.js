// A level's pools: water with a floor, that can rise (levers, a flood) and carry floating bridges
// (floats). The owner (2026-12-23): the cat doesn't swim any more, so a pool's water costs a heart
// and sends him back to his checkpoint, as the bottomless gaps' water does (systems/adventure/
// water.js), unless the pool says { swim: true } (data/adventure/swim.js: kept for a pool that
// wants it). Plain code, no Phaser, so the scene, the route checker and the tests share it.
//
// A level lists them as pools: [{ cols: [from, to], bottom, surface, stages, swim }]:
//   cols: the columns the water fills; bottom: its lowest row (the floor is under it);
//   surface: the row its surface is at, at first (the water fills that row and down);
//   stages: the rows its surface rises to, one a stage (a lever opening a dam gate: levers), in order.
//   flood: { from, above, top, rowsPerSecond }: a flood (the dam bursting): when the cat first passes
//     column `from`, standing on row `above` or higher (not from a cave under it, which it would trap
//     him in), the water rises on its own, steadily, rowsPerSecond, to row `top`. While it rises it's
//     rushing water, too strong to swim: caught in it, he loses a heart and goes back to his
//     checkpoint, and it sinks back to its surface (systems/adventure/AdventureFlood.js). Over ground
//     it rises over, each column's water stops at the ground under it (poolSegments).
//   rises: true: its water is moved by a set piece of its own (the Rising Shaft, data/adventure/
//     risingShaft.js), not by the levers' stages. Such a pool may start empty: its surface the row
//     under its bottom (the floor's).
// A level's levers: [{ col, row, sidi }]: each pulled raises the water a stage (the dam's gates). A
// lever with sidi: true is Sidi's to pull, not his (out of his reach, on the Grand Dam's top): her
// job that `pulls` it (systems/adventure/AdventureSidiJobs.js) says where he must be for her to.
// A level's floats: [{ from, to, pool, rocks, end }]: a floating deck across columns from..to on pool
// `pool` (its index in pools), riding its surface as it rises (systems/AdventurePlatforms.js).
//   With rocks, it's a raft (the owner's Hidden Dam, 2026-12-23): it drifts right while he stands on
//   it, until a rock sticking out of the water stops it (rocks: [{ col, top }], each rock's first
//   column and its top row, left to right), or, past them all, at column `end` (its right edge
//   there). As the water rises, the raft rises with it, over a rock it stopped at, and drifts on to
//   the next. He falls in: it's back where it started (from), for him to ride again.

/** Whether he swims in a pool's water; if not, it costs a heart, as a gap's water does. */
export const swimsIn = (pool) => pool?.swim === true;

/**
 * Whether he's drowned in a pool's water (one he doesn't swim in), its surface at surfaceY (px),
 * his body's top and bottom given: once his feet are wadePx under it, or, in a pool that fills
 * (rises), only once it's headPx over his head (data/adventure/water.js).
 */
export function drowned(pool, surfaceY, { top, bottom }, { wadePx, headPx }) {
  return pool.rises ? surfaceY < top - headPx + 1 : bottom > surfaceY + wadePx;
}

// A floating bridge's deck rides `ride` px over its pool's water: its planks (22 px thick, as a moving
// log's) clear of the water's wavy top and crest (12 px over the surface line), as the owner saw them
// half under it at first. So that its deck is on a tile row's top (level with the ground beside it,
// to walk on and off), a pool carrying a bridge has its water that much under its surface row's top:
// he stands on the deck on the row over the surface row, as the route checker has it.
// plank: how thick its planks are (px, from its top: as a moving log's), what a rock must be under to
// let a raft over it. drift: a raft's speed (px a second), with him on it.
export const FLOAT = { ride: 36, plank: 22, drift: 100 };

/**
 * Where a raft stops (px: its right edge there): at the first rock ahead of it (its left edge at or
 * past `right`, the raft's right edge now) that sticks up past the raft's underside (`underside`,
 * px), or, with none, at its end. tile: the cell size.
 */
export function raftLimit(float, underside, right, tile) {
  const rock = (float.rocks ?? []).find((r) => r.col * tile >= right - 0.5 && r.top * tile < underside);
  return (rock ? rock.col : float.end + 1) * tile;
}

/** The columns a raft can carry him over at water row `surface` (the route checker's): from..to. */
export function raftReach(float, surface, tile = 64) {
  const limit = raftLimit(float, surface * tile + FLOAT.plank, (float.to + 1) * tile, tile);
  return { from: float.from, to: limit / tile - 1 };
}

/** Where a pool's water is (px) with its surface at `row`: a row's top, or under it, carrying a bridge. */
export const waterY = (row, tile, carriesBridge) => row * tile + (carriesBridge ? FLOAT.ride : 0);

/** Whether pool number `index` carries a floating bridge (level.floats). */
export const carriesBridge = (floats, index) => (floats ?? []).some((f) => f.pool === index);

// The row a pool's surface is at, at water stage `stage` (0: as it starts).
export function poolSurface(pool, stage = 0) {
  if (!stage || !pool.stages?.length) return pool.surface;
  return pool.stages[Math.min(stage, pool.stages.length) - 1];
}

// A flood's surface (a row, fractions allowed), `ms` after it began: rising from the pool's surface
// to its top.
export function floodSurface(pool, ms) {
  const { top, rowsPerSecond } = pool.flood;
  return Math.max(top, pool.surface - (ms / 1000) * rowsPerSecond);
}

// The pool a point (in cells, fractions allowed) is in, at `stage`, or null: inside its columns, at
// or under its surface's row, down to its bottom.
export function poolAt(pools, col, row, stage = 0) {
  return pools.find((pool) => col >= pool.cols[0] && col < pool.cols[1] + 1 && row >= poolSurface(pool, stage) && row < pool.bottom + 1) ?? null;
}

// Whether the cat, his middle at y (px) and the pool's surface at surfaceY (px), is swimming: his
// middle far enough under it. submerge: px (SWIM.submerge).
export const swimsAt = (y, surfaceY, submerge) => y > surfaceY + submerge;

// What a jump press does in the water: a stroke up, or, near the surface, a leap out onto the bank.
// top: his body's top (px); surfaceY: the pool's surface (px).
export function strokeSpeed(top, surfaceY, swim) {
  return top < surfaceY + swim.surfaceBand ? swim.outJump : swim.stroke;
}

// His speed in the water: across, a share of his top running speed; down, no faster than maxSink;
// up, no faster than maxRise.
export function swimVelocity(vx, vy, topSpeed, swim) {
  const across = topSpeed * swim.speedShare;
  return { vx: Math.max(-across, Math.min(across, vx)), vy: Math.max(-swim.maxRise, Math.min(swim.maxSink, vy)) };
}

// What's wrong with a level's pools and levers, as messages.
export function poolProblems(level) {
  const errors = [];
  const rows = level.map.length, cols = level.map[0].length;
  for (const [i, pool] of (level.pools ?? []).entries()) {
    const name = `pool ${i + 1}`;
    const [c0, c1] = pool.cols ?? [];
    if (!(c0 <= c1) || c0 < 0 || c1 >= cols) errors.push(`${name}'s columns must run from one to one at or after it, inside the map`);
    if (!(pool.surface <= pool.bottom + (pool.rises ? 1 : 0)) || pool.bottom >= rows) errors.push(`${name}'s surface must be at or above its bottom, inside the map`);
    const surfaces = [pool.surface, ...(pool.stages ?? [])];
    if (surfaces.some((row, k) => k > 0 && !(row < surfaces[k - 1]))) errors.push(`${name}'s stages must each be higher (a smaller row) than the one before`);
    if (pool.flood) {
      const { from, top, rowsPerSecond } = pool.flood;
      if (pool.stages?.length) errors.push(`${name} can't both rise by stages and flood`);
      if (!(top < pool.surface && top >= 0)) errors.push(`${name}'s flood must rise to a row over its surface, inside the map`);
      if (!(rowsPerSecond > 0)) errors.push(`${name}'s flood must rise (rowsPerSecond over 0)`);
      if (!(from >= 0 && from < cols)) errors.push(`${name}'s flood must begin at a column inside the map`);
      if (!(pool.flood.above >= 0 && pool.flood.above < rows)) errors.push(`${name}'s flood must say the row it begins on or over (above)`);
    }
  }
  for (const [i, float] of (level.floats ?? []).entries()) {
    const pool = level.pools?.[float.pool];
    if (!pool) errors.push(`floating bridge ${i + 1} must float on one of the level's pools`);
    else if (!(float.from >= pool.cols[0] && float.to <= pool.cols[1] && float.from <= float.to)) errors.push(`floating bridge ${i + 1} must lie inside its pool's columns`);
    else if (float.rocks) {
      if (!(float.end > float.to && float.end <= pool.cols[1])) errors.push(`raft ${i + 1}'s end must be past where it starts, inside its pool's columns`);
      if (float.rocks.some((r, k) => !(r.col > float.to && r.col <= float.end) || (k > 0 && !(r.col > float.rocks[k - 1].col)))) errors.push(`raft ${i + 1}'s rocks must be ahead of it, before its end, left to right`);
    }
  }
  for (const [i, lever] of (level.levers ?? []).entries()) {
    if (level.map[lever.row]?.[lever.col] !== '.') errors.push(`lever ${i + 1} must be in an empty cell`);
  }
  return errors;
}

// How a pool's water is drawn at a surface row, column by column: where the cell at the surface is
// open, the water's surface (its wavy top, its crest) is there; where ground covers it (a cave or a
// tunnel the water runs on into), the water starts under that ground, with no surface. It goes down
// to the first ground under it, or the pool's bottom (a flood risen over ground stops on it). solid(c,
// r): whether a cell is ground. Returns runs of columns with the same top and bottom: [{ from, to,
// top, bottom, open }] (the rows the water fills), leaving out columns that are ground all the way down.
export function poolSegments(pool, surfaceRow, solid) {
  const runs = [];
  for (let c = pool.cols[0]; c <= pool.cols[1]; c++) {
    let top = surfaceRow;
    while (top <= pool.bottom && solid(c, top)) top++;
    if (top > pool.bottom) continue;
    let bottom = top;
    while (bottom < pool.bottom && !solid(c, bottom + 1)) bottom++;
    const open = top === surfaceRow;
    const last = runs.at(-1);
    if (last && last.to === c - 1 && last.top === top && last.bottom === bottom) last.to = c;
    else runs.push({ from: c, to: c, top, bottom, open });
  }
  return runs;
}
