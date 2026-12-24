// Rocco's balloon's moves (systems/adventure/AdventureRoccoBalloon.js), plain: no Phaser, so tests can
// check them.

/**
 * A rat's jump into the basket: where he is, `t` of the way through it (0 to 1), from `from` to `to`
 * (px), rising `hop` px over the higher of the two at its top.
 */
export function boardArc(from, to, t, hop) {
  const k = Math.min(1, Math.max(0, t));
  const top = Math.min(from.y, to.y) - Math.max(1, hop);
  // A parabola, y = top + a (k - kTop)², through from (k 0) and to (k 1), at its top at kTop.
  const lift = Math.sqrt(from.y - top), drop = Math.sqrt(to.y - top);
  const kTop = lift / (lift + drop);
  const a = (from.y - top) / (kTop * kTop);
  return { x: from.x + (to.x - from.x) * k, y: top + a * (k - kTop) ** 2 };
}

/**
 * How far the balloon's gone `ms` after its rope was cut (px; up is minus): it speeds up by `accel`
 * px a second each second, up to `top` px a second, drifting on `drift` px for each px it rises.
 */
export function balloonRise(ms, { accel, top, drift }) {
  const t = Math.max(0, ms) / 1000;
  const full = top / accel; // seconds till it's at its top speed
  const up = t <= full ? 0.5 * accel * t * t : 0.5 * accel * full * full + top * (t - full);
  return { dx: up * drift, dy: -up };
}
