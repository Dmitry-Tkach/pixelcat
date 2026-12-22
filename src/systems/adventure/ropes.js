// The rules of the ropes the cat hangs from (data/adventure/ropes.js): where a rope is, the shape it
// hangs in, the dip under his weight as a spring, when he catches it, and the cells he can reach on it
// for the route checker. Plain code, no Phaser, so the tests can check it. AdventureRopes.js draws the
// ropes and moves him on them.
//
// A rope's shape: it sags between its ends in a curve, `sag` px lower in the middle than the straight
// line between them. Under the cat it's pulled down further, into two near-straight lengths meeting at
// his paws: the dip, deepest when he's in the middle and none at the ends, where the posts hold it.
import { TILE } from '../adventureMap.js';
import { MOVEMENT } from '../../config/gameConfig.js';
import { HERO_JUMP } from '../../data/adventure/heroJump.js';
import { JUMP_REACH_SAFE_SHARE, ROPE, ROPE_KNOT_HEIGHT, ROPE_OBSTACLES, ROPE_POSTS } from '../../data/adventure/ropes.js';

// The post a rope's end is tied to in this world ('short' or 'tall'), or none (a plain knot).
export const ropePost = (world, kind = 'short') => ROPE_POSTS[world]?.[kind] ?? null;

// How high over its floor a rope's end is tied, in this world, to a 'short' post or a 'tall' pole.
export function tieHeight(world, kind = 'short') {
  const post = ropePost(world, kind);
  return post ? post.h - post.tie.y : ROPE_KNOT_HEIGHT[kind];
}

// A rope in px: its ends (x1, y1) and (x2, y2), left to right, and its sag. Each post stands in the
// middle of its cell; the rope leaves it at the post's tie point (a right-hand post is flipped).
// An end is [col, row] or [col, row, 'tall'].
export function ropeSpan(def, world) {
  const [a, b] = def.from[0] <= def.to[0] ? [def.from, def.to] : [def.to, def.from];
  const end = ([col, row, kind = 'short'], side) => {
    const post = ropePost(world, kind);
    const lean = post ? post.tie.x - post.w / 2 : 0;
    return { x: col * TILE + TILE / 2 + side * lean, y: (row + 1) * TILE - tieHeight(world, kind) };
  };
  const left = end(a, 1), right = end(b, -1);
  const sag = def.sag ?? Math.min(ROPE.sagMax, ROPE.sagShare * (right.x - left.x));
  return { x1: left.x, y1: left.y, x2: right.x, y2: right.y, sag };
}

// A rope's obstacles in px (data/adventure/ropes.js, ROPE_OBSTACLES; the level gives them by column):
// { knots: [x], branches: [x] (their middles), gaps: [[from, to]] (where it's broken) }.
export function ropeObstacles(def) {
  const middle = (col) => col * TILE + TILE / 2;
  return {
    knots: (def.knots ?? []).map(middle),
    branches: (def.branches ?? []).map(middle),
    gaps: (def.gaps ?? []).map(([a, b]) => [a * TILE, (b + 1) * TILE]),
  };
}

// Whether x is in one of a rope's gaps (obstacles: ropeObstacles'), give or take `margin` px.
export const inGap = (obstacles, x, margin = 0) => (obstacles?.gaps ?? []).some(([a, b]) => x > a - margin && x < b + margin);

// The knot his paws reach at x, hanging (within the knot's reach), or none.
export const knotAt = (obstacles, x) => (obstacles?.knots ?? []).find((k) => Math.abs(k - x) <= ROPE_OBSTACLES.knot.reach) ?? null;

// Whether a box ({ left, right, top, bottom }) reaches into a branch over the rope (its tip at the
// rope's height there less `clear`): { x } of the branch hit, or none.
export function branchHit(obstacles, box, ropeHeightAt) {
  const B = ROPE_OBSTACLES.branch;
  for (const x of obstacles?.branches ?? []) {
    if (box.right < x - B.width / 2 || box.left > x + B.width / 2) continue;
    if (box.top < ropeHeightAt(x) - B.clear) return { x };
  }
  return null;
}

// How far along the rope x is, from 0 at its left end to 1 at its right.
const along = (span, x) => Math.min(1, Math.max(0, (x - span.x1) / (span.x2 - span.x1)));

// Its resting height at x: the straight line between its ends, sagging in the middle.
export function restY(span, x) {
  const t = along(span, x);
  return span.y1 + (span.y2 - span.y1) * t + 4 * span.sag * t * (1 - t);
}

// How much the rope gives at x: none at the posts, all of it in the middle.
export function give(span, x) {
  const t = along(span, x);
  return Math.sqrt(4 * t * (1 - t));
}

// Its height at x with a load at loadX pulling it `dip` px down (0 for none; less than 0 is the rope
// flicking up after he's left it). Two near-straight lengths from the posts to the load.
export function ropeY(span, x, loadX, dip) {
  if (!dip) return restY(span, x);
  const t = along(span, x), t0 = Math.min(0.98, Math.max(0.02, along(span, loadX)));
  const share = t <= t0 ? t / t0 : (1 - t) / (1 - t0);
  return restY(span, x) + dip * give(span, loadX) * share;
}

// The points to draw it through, `segmentPx` apart or a little less, from end to end.
export function ropePoints(span, loadX, dip, segmentPx = ROPE.segmentPx) {
  const count = Math.max(2, Math.ceil((span.x2 - span.x1) / segmentPx));
  const points = [];
  for (let i = 0; i <= count; i++) {
    const x = span.x1 + ((span.x2 - span.x1) * i) / count;
    points.push({ x, y: ropeY(span, x, loadX, dip) });
  }
  return points;
}

// The lengths of rope there are, end to end, between its gaps (obstacles: ropeObstacles'): [[from, to]],
// px across. One for a rope that isn't broken.
export function ropePieces(span, obstacles) {
  const pieces = [];
  let from = span.x1;
  for (const [a, b] of [...(obstacles?.gaps ?? [])].sort((p, q) => p[0] - q[0])) { pieces.push([from, a]); from = b; }
  pieces.push([from, span.x2]);
  return pieces.filter(([a, b]) => b - a > 1);
}

// The points to draw one piece through (from `a` to `b` px across), as ropePoints; where it ends at a
// gap (broken: not at a post) it frays and droops, `droop` px at its very end, over its last `fray` px.
export function piecePoints(span, loadX, dip, [a, b], { fray, droop }, segmentPx = ROPE.segmentPx) {
  const count = Math.max(2, Math.ceil((b - a) / segmentPx));
  const brokenLeft = a > span.x1 + 0.5, brokenRight = b < span.x2 - 0.5;
  const sink = (d) => (d < fray ? droop * (1 - d / fray) ** 2 : 0);
  const points = [];
  for (let i = 0; i <= count; i++) {
    const x = a + ((b - a) * i) / count;
    points.push({ x, y: ropeY(span, x, loadX, dip) + (brokenLeft ? sink(x - a) : 0) + (brokenRight ? sink(b - x) : 0) });
  }
  return points;
}

// Its length resting, along the curve: for its picture, so the braid isn't stretched.
export function ropeLength(span) {
  const points = ropePoints(span, 0, 0, 4);
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return length;
}

// Where along the rope he may hang: from inset px after its left post to inset px before its right.
export function clampAlong(span, x, inset) {
  return Math.min(span.x2 - inset, Math.max(span.x1 + inset, x));
}

// Whether his paws, at x, going from fromY to toY this step, cross the rope (as it is, with its load
// and dip), give or take `margin` px. Only between the insets: never at a post, nor where it's broken.
export function crosses(span, x, fromY, toY, { inset, margin, loadX = x, dip = 0, obstacles = null }) {
  if (x < span.x1 + inset || x > span.x2 - inset) return false;
  if (inGap(obstacles, x, margin)) return false;
  const y = ropeY(span, x, loadX, dip);
  return y >= Math.min(fromY, toY) - margin && y <= Math.max(fromY, toY) + margin;
}

// One step of the dip's spring towards `target` px, `ms` long: { dip, speed } in, the same out.
// Small steps, so a slow frame can't throw it.
export function stepDip({ dip, speed }, target, ms, { stiffness = ROPE.stiffness, damping = ROPE.damping } = {}) {
  let left = ms / 1000;
  while (left > 0) {
    const dt = Math.min(left, 1 / 120);
    speed += (stiffness * (target - dip) - damping * speed) * dt;
    dip += speed * dt;
    left -= dt;
  }
  return { dip, speed };
}

// Whether the spring has settled at `target`: close and barely moving, so the rope needn't be redrawn.
export const settled = ({ dip, speed }, target) => Math.abs(dip - target) < 0.2 && Math.abs(speed) < 2;

// For the route checker: the cells where his feet are as he hangs from the rope, one in each column
// he can hang in, with his weight on it (none where it's broken). hangDepth: px from his paws down to
// his feet.
export function hangCells(span, { inset, hangDepth, obstacles = null }) {
  const cells = [];
  for (let col = Math.floor(span.x1 / TILE); col <= Math.floor(span.x2 / TILE); col++) {
    const x = col * TILE + TILE / 2;
    if (x < span.x1 + inset || x > span.x2 - inset) continue;
    if (inGap(obstacles, x)) continue;
    const feet = ropeY(span, x, x, ROPE.loadDip) + hangDepth;
    cells.push({ col, row: Math.ceil(feet / TILE) - 1 });
  }
  return cells;
}

// For the route checker: how many cells up he can get from hanging, hopping off (hopShare of his jump)
// and then using his double jump, cut to a safe share as the checker's jump limits are.
export function hopUpCells(hopShare) {
  const { GRAVITY, JUMP_VELOCITY, AIR_JUMP_VELOCITY } = MOVEMENT;
  const g = GRAVITY * HERO_JUMP.airSpeed ** 2;
  const hop = JUMP_VELOCITY * HERO_JUMP.airSpeed * Math.sqrt(HERO_JUMP.height) * hopShare;
  const second = AIR_JUMP_VELOCITY * HERO_JUMP.airSpeed;
  const px = (hop ** 2 + second ** 2) / (2 * g);
  return Math.floor((px * JUMP_REACH_SAFE_SHARE) / TILE);
}

// What's wrong with a level's ropes, as messages (for checkAdventureLevel): each post on the map,
// in an empty cell, standing on the ground or an island (tiles: the map's, from readAdventureMap);
// its ends at least two columns apart; and the rope, with him on it, clear of the ground.
export function ropeProblems(level, tiles) {
  const errors = [];
  const { map } = level;
  for (const [i, rope] of (level.ropes ?? []).entries()) {
    const name = `rope ${i + 1}`;
    const ends = [rope.from, rope.to];
    if (ends.some(([c, r]) => r < 0 || r >= map.length - 1 || c < 0 || c >= map[0].length)) { errors.push(`${name}'s posts must be on the map`); continue; }
    for (const [c, r] of ends) {
      if (map[r][c] !== '.') errors.push(`${name}'s post at column ${c}, row ${r} must be in an empty cell`);
      if ((tiles[r + 1]?.[c] ?? -1) < 0) errors.push(`${name}'s post at column ${c}, row ${r} isn't standing on anything`);
    }
    if (Math.abs(rope.to[0] - rope.from[0]) < 2) { errors.push(`${name} must span at least two columns`); continue; }
    const span = ropeSpan(rope, level.world);
    for (let x = span.x1 + TILE / 4; x < span.x2; x += TILE / 4) {
      const row = Math.floor(ropeY(span, x, x, ROPE.loadDip) / TILE), col = Math.floor(x / TILE);
      if (map[row]?.[col] === '#') { errors.push(`${name} runs into the ground at column ${col}, row ${row}`); break; }
    }
  }
  return errors;
}

// One step of his swing from the rope, `ms` long: a pendulum hanging from his paws, pulled towards
// `target` (radians: his lean as he moves along, or a gentle sway). { angle, speed } in, the same out.
// Small steps, so a slow frame can't throw it.
export function stepSwing({ angle, speed }, target, ms, { period, damping }) {
  const pull = (2 * Math.PI / period) ** 2;
  let left = ms / 1000;
  while (left > 0) {
    const dt = Math.min(left, 1 / 120);
    speed += (pull * (target - angle) - damping * speed) * dt;
    angle += speed * dt;
    left -= dt;
  }
  return { angle, speed };
}

// Where the middle of his frame goes, swung by `angle` round his paws at (x, y): `below` px under them
// when he hangs straight. Phaser turns a picture clockwise for a positive angle, y down.
export function swungCentre(x, y, below, angle) {
  return { x: x - below * Math.sin(angle), y: y + below * Math.cos(angle) };
}

// Which way he slides along a rope he's caught: down it, if it slopes (its ends `slopeFrom` px apart in
// height); along a level one, the way he was going (vx, px a second), or else the way he faces.
// 1 is right, -1 left.
export function slideWay(span, vx, facing, { slopeFrom }) {
  if (Math.abs(span.y2 - span.y1) >= slopeFrom) return Math.sign(span.y2 - span.y1);
  if (Math.abs(vx) > 40) return Math.sign(vx);
  return facing;
}

// How steeply the rope drops at x, going the way `way` (down over across, at rest: less than 0 is uphill).
export function dropAt(span, x, way) {
  const step = 4;
  return ((restY(span, x + way * step) - restY(span, x - way * step)) / (2 * step));
}

// One step of his slide, `ms` long: his speed along the rope gains downhill and loses uphill, kept
// between the slide's min and max.
export function stepSlide(speed, drop, ms, { pull, min, max }) {
  return Math.min(max, Math.max(min, speed + pull * drop * (ms / 1000)));
}
