import { SHAFT } from '../../data/adventure/risingShaft.js';

// The Rising Shaft's rules (data/adventure/risingShaft.js), plain: no Phaser, so tests can check them.

/** The water's row (fractions allowed) `ms` after it began to rise from `surface`, up to `top`. */
export function shaftWater(surface, top, ms, rules = SHAFT) {
  return Math.max(top, surface - (ms / 1000) * rules.rowsPerSecond);
}

/**
 * Whether Pix is out of the shaft (his middle, px): past its right edge, in the right pillar's
 * doorway or out on the balcony (the pillar's solid under its doorways, and the left one's all
 * wall). Then Rocco and his helpers stop throwing and run off at once (the owner's wish), however
 * high the water is.
 */
export function outOfShaft(x, shaft, tile) {
  return x > (shaft.cols[1] + 1) * tile;
}

/** How far up it is: 0 at its start, 1 at the top. */
export function shaftProgress(surface, top, row) {
  return Math.max(0, Math.min(1, (surface - row) / (surface - top)));
}

const lerp = ([a, b], u) => a + (b - a) * u;

/** Rocco's stones, at progress u: { everyMs, warnMs }: quicker, with less warning, as Pix rises. */
export function stonePace(u, rules = SHAFT) {
  return { everyMs: lerp(rules.stone.everyMs, u), warnMs: lerp(rules.stone.warnMs, u) };
}

/** How long a stone takes to fall `px` (ms), from still. */
export function stoneFallMs(px, rules = SHAFT) {
  const g = rules.stone.gravity, down = rules.stone.throw?.down ?? 0;
  return ((-down + Math.sqrt(down * down + 2 * g * Math.max(0, px))) / g) * 1000;
}

/**
 * Where a thrower stands to throw at `targetX` (px), coming from `fromX`: `aside` px from it, on
 * his side (the right, if he's right over it), kept on the beam (minX to maxX).
 */
export function throwStand(targetX, fromX, minX, maxX, rules = SHAFT) {
  const side = fromX < targetX ? -1 : 1;
  return Math.max(minX, Math.min(maxX, targetX + side * rules.stone.throw.aside));
}

/**
 * A stone thrown from (x, y) at `targetX`, landing `drop` px under the hand: its speed as it's let
 * go (px a second: vx across, vy down) and how long (ms) it takes to land. No further across than
 * `reach`.
 */
export function throwSpeed(x, targetX, drop, rules = SHAFT) {
  const { reach, down } = rules.stone.throw;
  const dx = Math.max(-reach, Math.min(reach, targetX - x));
  const ms = Math.max(1, stoneFallMs(drop, rules));
  return { vx: dx / (ms / 1000), vy: down, ms };
}

/**
 * Where a stone thrown from `from` ({ x, y }) at `speed` ({ vx, vy }) lands, under `gravity`: the
 * first point on its curve where `hits(x, y)` (a shelf, the raft, the water), stepped `stepMs` at a
 * time, for at most `maxMs`. { x, y, ms }.
 */
export function arcLanding(from, speed, hits, rules = SHAFT, stepMs = 16, maxMs = 10000) {
  const g = rules.stone.gravity;
  let { x, y } = from, vy = speed.vy;
  for (let ms = 0; ms <= maxMs; ms += stepMs) {
    if (hits(x, y)) return { x, y, ms };
    const dt = stepMs / 1000;
    vy += g * dt;
    x += speed.vx * dt;
    y += vy * dt;
  }
  return { x, y, ms: maxMs };
}

/**
 * The stone Sidi guards Pix from (SHAFT.guard): of `stones` ([{ threat, ms, needMs }]: whether it'll
 * land on the raft or Pix, in how long, and how long she'd take to punch it), the one that will land
 * soonest that she can reach in time, `spareMs` to spare. Its index, or -1.
 */
export function guardPick(stones, rules = SHAFT) {
  let best = -1;
  stones.forEach((s, i) => {
    if (s.threat && s.ms >= s.needMs + rules.guard.spareMs && (best < 0 || s.ms < stones[best].ms)) best = i;
  });
  return best;
}

/** Where the raft is after steering (its left, px): `dir` -1, 0 or 1, kept between minX and maxX. */
export function steerRaft(x, dir, ms, minX, maxX, rules = SHAFT) {
  return Math.max(minX, Math.min(maxX, x + dir * rules.steer * (ms / 1000)));
}

/** Rocco along his beam, towards `target` (px), no faster than his speed. */
export function roccoStep(x, target, ms, rules = SHAFT) {
  const step = rules.rocco.speed * (ms / 1000);
  return x + Math.max(-step, Math.min(step, target - x));
}

/** A stone hits the raft: how many hits it has left; 0 is broken. */
/** The shelf (shaftDressing.js shaftShelves) with the cell [col, row] in it, if one has; else null. */
export function shelfAt(shelves, col, row) {
  return shelves.find((shelf) => shelf.cells.some(([c, r]) => c === col && r === row)) ?? null;
}

export function crackRaft(hitsLeft) {
  return Math.max(0, hitsLeft - 1);
}

/** How many of Rocco's helpers are at work at progress u (0 before they come). */
export function helpersAt(u, rules = SHAFT) {
  const { from, lastFrom, count } = rules.helpers;
  if (u < from) return 0;
  return u >= (lastFrom ?? from) ? count : count - 1; // the last joins later
}

/** A helper's wait for his next stone at progress u (ms): shorter nearer the top. */
export function helperWait(u, rules = SHAFT) {
  const { from, everyMs } = rules.helpers;
  return lerp(everyMs, Math.max(0, (u - from) / (1 - from)));
}

/** Where helper i drops his stone: to one side of Pix (the first left, the second right), in the shaft. */
export function helperAim(catX, i, minX, maxX, rules = SHAFT) {
  const { lead, wide } = rules.helpers;
  const far = i >= 2 ? wide : 1; // the third (and any more) further out
  return Math.max(minX, Math.min(maxX, catX + (i % 2 ? 1 : -1) * lead * far));
}

/** Whether a stone may be let go now, `sinceMs` after the last: never two too close together. */
export function dropAllowed(sinceMs, rules = SHAFT) {
  return sinceMs >= rules.stone.gapMs;
}

// ----- Rocco's and his helpers' way (shaftDressing.js shaftWay) -----

/** How long a route is (px): the sum of its legs. `points`: [{ x, y }]. */
export function pathLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return length;
}

/**
 * Where on a route someone is, `s` px along it (held to its ends): { x, y, dir } (dir: which way
 * its leg there goes across, 1 right or -1 left, for which way he faces going along it).
 */
export function pointAlong(points, s) {
  let left = Math.max(0, s);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const leg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= leg || i === points.length - 1) {
      const k = leg ? Math.min(1, left / leg) : 1;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dir: b.x >= a.x ? 1 : -1 };
    }
    left -= leg;
  }
  return { ...points[0], dir: 1 };
}

/**
 * A helper's wait at the stone pile (ms) at progress u: his wait between stones (helperWait), less
 * the time his trip in from the pile and back takes (`tripMs`), so his stones come as often as before
 * the pile was outside; never under `pileMinMs`.
 */
export function pileWait(u, tripMs, rules = SHAFT) {
  return Math.max(rules.helpers.pileMinMs, helperWait(u, rules) - tripMs);
}
