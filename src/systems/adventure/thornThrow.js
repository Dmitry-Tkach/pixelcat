import { ONE_WAY, TILE } from '../adventureMap.js';

// Where a hit on thorns throws the cat: off them, onto safe ground beside them, on the side he came from. A plain knock-back
// isn't enough: in a pit deeper than it's high he fell back on the thorns, to be hurt again and again. Plain code, no Phaser.

export const THORN_THROW = {
  look: 3, // how many cells past the thorns' end safe ground is looked for
  up: 6, // and how many rows over them, and down under them
  down: 2,
  overPx: 60, // how far over the higher of its two ends the throw rises
  minMs: 380, // the shortest and the longest throw
  maxMs: 800,
  offPx: 44, // with no safe ground beside them (thorns covering a whole island): this far off their end, to fall from there
};

const solid = ({ tiles, rows, cols }, c, r) => c < 0 || c >= cols || (r >= 0 && r < rows && tiles[r][c] >= 0 && !ONE_WAY.has(tiles[r][c]));
const floor = ({ tiles, rows }, c, r) => r >= 0 && r < rows && tiles[r][c] >= 0;

/** The row of thorns this one is part of: { row, from, to }, in cells. spikes: a Set of 'col,row'. */
export function thornBed(spikes, col, row) {
  let from = col, to = col;
  while (spikes.has(`${from - 1},${row}`)) from -= 1;
  while (spikes.has(`${to + 1},${row}`)) to += 1;
  return { row, from, to };
}

/** The nearest safe place to stand past the thorns' end on one side (-1 left, 1 right), as { x, feet } in px, or null. */
export function safeBeside(layout, spikes, bed, side) {
  const end = side < 0 ? bed.from : bed.to;
  const stands = (c, r) => c >= 0 && c < layout.cols && floor(layout, c, r + 1) && !solid(layout, c, r) && !solid(layout, c, r - 1)
    && !spikes.has(`${c},${r}`) && !spikes.has(`${c},${r - 1}`);
  const rows = [];
  for (let up = 0; up <= THORN_THROW.up; up++) rows.push(bed.row - up);
  for (let down = 1; down <= THORN_THROW.down; down++) rows.push(bed.row + down);
  for (let away = 1; away <= THORN_THROW.look; away++) {
    const c = end + side * away;
    const r = rows.find((row) => stands(c, row));
    if (r === undefined) continue;
    // A little further on, if there's more of the same ground, so he isn't left on its very edge.
    const further = stands(c + side, r) ? TILE / 2 : 0;
    return { x: (c + 0.5) * TILE + side * further, feet: (r + 1) * TILE };
  }
  return null;
}

/**
 * Where he's thrown: { x, feet, lands } in px. stoodX: where he last stood safely. free({ x, feet }): whether nothing but the
 * map's own ground is in the way there (a block, a closed door). The side he came from first, so thorns are never a way past.
 */
export function thornLanding(layout, spikes, { col, row }, stoodX, free = () => true) {
  const bed = thornBed(spikes, col, row);
  const middle = ((bed.from + bed.to + 1) / 2) * TILE;
  const side = stoodX < middle ? -1 : 1;
  for (const way of [side, -side]) {
    const spot = safeBeside(layout, spikes, bed, way);
    if (spot && free(spot)) return { ...spot, lands: true };
  }
  return { x: (side < 0 ? bed.from : bed.to + 1) * TILE + side * THORN_THROW.offPx, feet: row * TILE, lands: false };
}

/** The throw from one place to another, as a jump would fly: { ms, at(ms) → { x, feet } }. gravity: px/s². */
export function throwArc(from, to, gravity) {
  const top = Math.min(from.feet, to.feet) - THORN_THROW.overPx;
  const rise = Math.sqrt((2 * (from.feet - top)) / gravity), fall = Math.sqrt((2 * (to.feet - top)) / gravity);
  const ms = Math.min(THORN_THROW.maxMs, Math.max(THORN_THROW.minMs, (rise + fall) * 1000));
  return {
    ms,
    at(now) {
      const share = Math.min(1, now / ms);
      const t = share * (rise + fall); // the same curve, in its own time
      return { x: from.x + (to.x - from.x) * share, feet: share === 1 ? to.feet : top + (gravity * (t - rise) ** 2) / 2 };
    },
  };
}
