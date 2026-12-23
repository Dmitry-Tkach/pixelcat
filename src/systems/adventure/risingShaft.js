import { SHAFT } from '../../data/adventure/risingShaft.js';

// The Rising Shaft's rules (data/adventure/risingShaft.js), plain: no Phaser, so tests can check them.

/** The water's row (fractions allowed) `ms` after it began to rise from `surface`, up to `top`. */
export function shaftWater(surface, top, ms, rules = SHAFT) {
  return Math.max(top, surface - (ms / 1000) * rules.rowsPerSecond);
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
  return Math.sqrt((2 * Math.max(0, px)) / rules.stone.gravity) * 1000;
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
export function crackRaft(hitsLeft) {
  return Math.max(0, hitsLeft - 1);
}

/** How many of Rocco's helpers are at work at progress u (0 before they come). */
export function helpersAt(u, rules = SHAFT) {
  return u >= rules.helpers.from ? rules.helpers.count : 0;
}

/** A helper's wait for his next stone at progress u (ms): shorter nearer the top. */
export function helperWait(u, rules = SHAFT) {
  const { from, everyMs } = rules.helpers;
  return lerp(everyMs, Math.max(0, (u - from) / (1 - from)));
}

/** Where helper i drops his stone: to one side of Pix (the first left, the second right), in the shaft. */
export function helperAim(catX, i, minX, maxX, rules = SHAFT) {
  return Math.max(minX, Math.min(maxX, catX + (i % 2 ? 1 : -1) * rules.helpers.lead));
}

/** Whether a stone may be let go now, `sinceMs` after the last: never two too close together. */
export function dropAllowed(sinceMs, rules = SHAFT) {
  return sinceMs >= rules.stone.gapMs;
}
