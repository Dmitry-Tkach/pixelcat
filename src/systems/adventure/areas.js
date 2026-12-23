// Areas and doors (the owner's wish, 2026-12-23: the Rising Shaft's tower as a room of its own).
// A level may set areas: parts of its map shown on their own, the camera kept inside the one Pix is
// in, so no part ever shows another (a room put far from the rest of the map, as tall as it needs).
// Doors take him from one to another: as he steps onto a door's cells, the screen fades out, he's
// at its other end, and it fades in. Plain: no Phaser, so the route checker (systems/
// adventureRoutes.js) and the tests read them too; the game's doors are systems/adventure/
// AdventureDoors.js.
//
//   areas: [{ id, cols: [from, to], rows: [from, to] }]: the first holding his cell is his;
//     a level with none is one area, the whole map.
//   doors: [{ at: { cols: [from, to], row }, to: { col, row }, face? }]: `at`, the cells his feet
//     step onto (row: his feet's cell, over the ground), `to`, where he's put (his feet's cell),
//     facing `face` (1 right, the default, or -1 left). One way: a way back is another door.

/** The area holding cell (col, row): one of level.areas, or null (none holds it, or there are none). */
export function areaAt(level, col, row) {
  return (level.areas ?? []).find(({ cols, rows }) => col >= cols[0] && col <= cols[1] && row >= rows[0] && row <= rows[1]) ?? null;
}

/**
 * The px box the camera stays inside, for Pix at cell (col, row): his area's (falling under it,
 * still its: he falls out under its bottom), or the whole map's
 * (`mapCols` x `mapRows` cells) if he's in none. { x, y, w, h, bottom }.
 */
export function areaBox(level, col, row, tile, mapCols, mapRows) {
  // Out of every area (fallen under one, or jumped over its top): the one over or under him.
  const area = areaAt(level, col, row) ?? (level.areas ?? []).find(({ cols }) => col >= cols[0] && col <= cols[1]);
  const [c0, c1] = area?.cols ?? [0, mapCols - 1];
  const [r0, r1] = area?.rows ?? [0, mapRows - 1];
  const box = { x: c0 * tile, y: r0 * tile, w: (c1 - c0 + 1) * tile, h: (r1 - r0 + 1) * tile };
  return { ...box, bottom: box.y + box.h };
}

/** The door whose cells (col, row) is on, or null. */
export function doorAt(level, col, row) {
  return (level.doors ?? []).find(({ at }) => row === at.row && col >= at.cols[0] && col <= at.cols[1]) ?? null;
}

/** What's wrong with a level's areas and doors, as messages. map: its rows of letters. */
export function areaProblems(level) {
  const errors = [];
  const { map } = level;
  const rows = map.length, cols = map[0].length;
  const areas = level.areas ?? [];
  const within = ({ cols: [c0, c1], rows: [r0, r1] }) => c0 >= 0 && c1 < cols && r0 >= 0 && r1 < rows && c0 <= c1 && r0 <= r1;
  areas.forEach((area, i) => {
    if (!within(area)) errors.push(`area ${area.id} must be inside the map`);
    for (const other of areas.slice(i + 1)) {
      const apart = area.cols[1] < other.cols[0] || other.cols[1] < area.cols[0] || area.rows[1] < other.rows[0] || other.rows[1] < area.rows[0];
      if (!apart) errors.push(`areas ${area.id} and ${other.id} must not overlap`);
    }
  });
  // Where he stands: a clear cell, the one over it clear too (he's taller than a cell), on ground.
  const stands = (c, r) => r > 0 && r + 1 < rows && map[r][c] !== '#' && map[r - 1][c] !== '#' && map[r + 1][c] === '#';
  (level.doors ?? []).forEach(({ at, to }, i) => {
    for (let c = at.cols[0]; c <= at.cols[1]; c++) if (!stands(c, at.row)) errors.push(`door ${i}: he must stand at its cell ${c},${at.row}`);
    if (!stands(to.col, to.row)) errors.push(`door ${i}: he must stand where it puts him, ${to.col},${to.row}`);
    if (doorAt(level, to.col, to.row)) errors.push(`door ${i}: where it puts him mustn't be another door`);
    if (areas.length && areaAt(level, at.cols[0], at.row) === areaAt(level, to.col, to.row)) errors.push(`door ${i}: it must lead to another area`);
  });
  return errors;
}
