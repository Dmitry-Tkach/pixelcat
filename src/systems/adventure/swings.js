// Swinging ropes' rules, with no Phaser, so they can be tested (their settings and what they are:
// data/adventure/swings.js; the game side: AdventureSwings.js). Angles are in radians, measured from
// hanging straight down, positive when the rope swings to the right.
import { SWING } from '../../data/adventure/swings.js';

/** A level's swinging rope with its defaults filled in, and its beam's point (px): { ...def, x, y, length (px) }. */
export function swingOf(def, tile, swing = SWING) {
  const d = { ...swing.defaults, ...def };
  // The beam sits at the top of its cell, right under what it hangs from; the rope hangs from its
  // bottom.
  return { ...d, x: d.col * tile + tile / 2, y: d.row * tile + swing.beam.h, length: d.length * tile, amplitude: (d.swingDeg * Math.PI) / 180 };
}

/** Its angle `ms` into the level, and how fast it's turning (radians a second): { angle, turn }. */
export function swingAt(s, ms) {
  const w = (2 * Math.PI) / s.periodMs;
  const phase = w * (ms + s.phaseMs);
  return { angle: s.amplitude * Math.sin(phase), turn: s.amplitude * w * 1000 * Math.cos(phase) };
}

/** The point `along` px down the rope from its beam, at `angle`. */
export function pointOn(s, angle, along) {
  return { x: s.x + along * Math.sin(angle), y: s.y + along * Math.cos(angle) };
}

/**
 * Where on the rope (px from its beam) a point is, and how far from it: { along, off }. A point past
 * either end is measured to that end.
 */
export function nearestOn(s, angle, p) {
  const dx = Math.sin(angle), dy = Math.cos(angle);
  const along = Math.max(0, Math.min(s.length, (p.x - s.x) * dx + (p.y - s.y) * dy));
  const q = pointOn(s, angle, along);
  return { along, off: Math.hypot(p.x - q.x, p.y - q.y) };
}

/**
 * Whether his paws (`grip`, px) catch the rope at `angle`: near it, low enough down it. Returns how
 * far down it he catches it (px), or null.
 */
export function catchAt(s, angle, grip, swing = SWING) {
  const { along, off } = nearestOn(s, angle, grip);
  if (off > swing.catchMargin || along < s.length * swing.minGrip) return null;
  return Math.min(along, holdAlong(s, swing));
}

/** Which side of the rope at `angle` a point is: px across from its line (+ right of it, looking down it). */
export function sideOf(s, angle, p) {
  return (p.x - s.x) * Math.cos(angle) - (p.y - s.y) * Math.sin(angle);
}

/**
 * Whether his paws crossed the rope between two frames, both moving: from `from` with the rope at
 * `angleBefore`, to `to` with it at `angleNow`. However fast he goes (a dash), or the frames come
 * (a slow computer), a crossing isn't missed. Returns how far down it he catches it (px), or null:
 * it must be low enough down the rope, and not past its end.
 */
export function crossAt(s, angleBefore, from, angleNow, to, swing = SWING) {
  const before = sideOf(s, angleBefore, from);
  const now = sideOf(s, angleNow, to);
  if (before === 0 || Math.sign(before) === Math.sign(now)) return null;
  const t = before / (before - now); // where between the frames he crossed it
  const angle = angleBefore + (angleNow - angleBefore) * t;
  const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  const along = (p.x - s.x) * Math.sin(angle) + (p.y - s.y) * Math.cos(angle);
  if (along < s.length * swing.minGrip || along > s.length + swing.catchMargin) return null;
  return Math.min(along, holdAlong(s, swing));
}

/**
 * Whether he catches the rope with his upper body, between two frames: his paws moved from `from` to
 * `to`, his body hanging under them (straight down, as he's upright in the air) `reach` px of it
 * able to catch (paws first). Each point of it is checked for a crossing, then for a touch now.
 * Returns how far down the rope his paws take hold (px: where it touched him, less how far below
 * his paws that was), or null.
 */
export function catchBody(s, angleBefore, from, angleNow, to, reach, swing = SWING) {
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const down = (reach * i) / steps;
    const a = { x: from.x, y: from.y + down };
    const b = { x: to.x, y: to.y + down };
    const along = crossAt(s, angleBefore, a, angleNow, b, swing) ?? catchAt(s, angleNow, b, swing);
    if (along !== null) return Math.max(s.length * swing.minGrip, along - down);
  }
  return null;
}

/** How far down the rope he hangs once he has slid down it (px). */
export const holdAlong = (s, swing = SWING) => s.length - swing.holdInset;

/** The rope's speed at `along` px down it (px a second, { x, y }), turning at `turn` radians a second. */
export function ropeVelocity(angle, turn, along) {
  return { x: along * turn * Math.cos(angle), y: -along * turn * Math.sin(angle) };
}

/**
 * His speed as he jumps off (px a second): the rope's where his paws are (`fling` of it), plus his
 * jump up (`jumpVelocity`, negative, times `jumpShare`).
 */
export function jumpOff(angle, turn, along, jumpVelocity, swing = SWING) {
  const v = ropeVelocity(angle, turn, along);
  return { x: v.x * swing.fling, y: jumpVelocity * swing.jumpShare + Math.min(0, v.y * swing.fling) };
}

/**
 * The cells his feet pass through as he hangs from it, over its whole swing (for the route checker):
 * [{ col, row }], in order from its left end to its right, no two the same. `hangDepth`: px from his
 * paws to his feet as he hangs. Sampled every `stepDeg` degrees.
 */
export function swingFeetCells(s, tile, { hangDepth = SWING.hangDepth, stepDeg = 2, swing = SWING } = {}) {
  const cells = [];
  const along = holdAlong(s, swing) + hangDepth;
  const step = (stepDeg * Math.PI) / 180;
  for (let a = -s.amplitude; a <= s.amplitude + 1e-9; a += step) {
    const feet = pointOn(s, a, along);
    const cell = { col: Math.floor(feet.x / tile), row: Math.floor((feet.y - 1) / tile) };
    if (!cells.some((c) => c.col === cell.col && c.row === cell.row)) cells.push(cell);
  }
  return cells;
}

/**
 * What's wrong with a level's swinging ropes, as messages (for checkAdventureLevel). solidAt(col,
 * row): whether a cell is ground. Its beam must be in an empty cell; and the rope, and Pix hanging
 * from it (swing.hangDepth px of him under his paws), clear of the ground all through its swing.
 */
export function swingProblems(level, tile, solidAt, swing = SWING, holdsAt = solidAt) {
  const { hangDepth } = swing;
  const errors = [];
  (level.swings ?? []).forEach((def, i) => {
    const s = swingOf(def, tile, swing);
    const name = `swinging rope ${i + 1} at (${def.col}, ${def.row})`;
    if (solidAt(def.col, def.row)) errors.push(`${name}: its beam is inside the ground`);
    // The owner: a rope must hang from something, not in the air under it.
    if (!holdsAt(def.col, def.row - 1)) errors.push(`${name}: nothing over its beam to hang from (ground or an island)`);
    const reach = holdAlong(s, swing) + hangDepth;
    const step = Math.PI / 90;
    for (let a = -s.amplitude; a <= s.amplitude + 1e-9 && errors.length < 50; a += step) {
      for (let along = tile / 2; along <= reach; along += tile / 4) {
        const p = pointOn(s, a, along);
        if (solidAt(Math.floor(p.x / tile), Math.floor(p.y / tile))) {
          errors.push(`${name}: it, or Pix on it, swings into the ground near (${Math.floor(p.x / tile)}, ${Math.floor(p.y / tile)})`);
          a = Infinity;
          break;
        }
      }
    }
  });
  return errors;
}
