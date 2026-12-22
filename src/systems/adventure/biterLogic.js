// The biting traps' rules, without Phaser: the angry flower and the angry mushroom (their settings
// are data/adventure/traps.js; the game side is AdventureBiters.js). Where one is in its time,
// which frame it shows, where the cat stands or bounces on it, and where it bites.
// Its time goes round: calm (safe: a bud to stand on, a cap to bounce off), the warning (still
// safe), open (biting) and closing (safe again).

/** How long one round of its time takes (ms). */
export const biterPeriod = (r) => r.closedMs + r.warnMs + r.openMs + r.closingMs;

// The frame `t` ms into a part of its time `ms` long, its frames `order` spread evenly over it.
const frameIn = (order, t, ms) => order[Math.min(order.length - 1, Math.floor((t * order.length) / ms))];

/**
 * The trap at `ms` into its time: { phase ('calm', 'warn', 'open' or 'closing'), frame (0-7), safe
 * (he can stand or bounce on it), bites, shakes }.
 */
export function biterAt(ms, r) {
  const period = biterPeriod(r);
  let t = ((ms % period) + period) % period;
  const { order } = r;
  if (t < r.closedMs) {
    return { phase: 'calm', frame: order.calm[Math.floor(t / r.calmFrameMs) % order.calm.length], safe: true, bites: false, shakes: false };
  }
  t -= r.closedMs;
  if (t < r.warnMs) return { phase: 'warn', frame: frameIn(order.warn, t, r.warnMs), safe: true, bites: false, shakes: r.shakePx > 0 };
  t -= r.warnMs;
  if (t < r.openMs) {
    return { phase: 'open', frame: order.open[Math.floor(t / r.chompMs) % order.open.length], safe: false, bites: true, shakes: false };
  }
  t -= r.openMs;
  return { phase: 'closing', frame: frameIn(order.closing, t, r.closingMs), safe: true, bites: false, shakes: false };
}

/**
 * Its time after a step of `step` ms: { ms, stunLeft }. Stunned (by Sidi), it's held at the start of
 * its calm, shut and safe, until the stun runs out, and goes on from there.
 */
export function biterStep(ms, stunLeft, step) {
  return stunLeft > 0 ? { ms: 0, stunLeft: Math.max(0, stunLeft - step) } : { ms: ms + step, stunLeft: 0 };
}

/** Whether it bites now or is about to (its warning): what Sidi looks at. */
export const biterThreat = (state) => state.phase === 'open' || state.phase === 'warn';

/** Which way it faces as it wakes: toward the cat (-1 left, 1 right). */
export const biterFacing = (catX, x) => (catX < x ? -1 : 1);

/**
 * Its top where he stands or bounces ({ left, right, top }, px) in `frame`: `place` is the kind's
 * stand or cap ({ share, dip }), for a trap whose middle is at `x` and whose feet are at `base`.
 */
export function biterTop(x, base, frame, place, r) {
  const half = (r.size.w * place.share) / 2;
  return { left: x - half, right: x + half, top: base - r.tops[frame] + place.dip };
}

/** Where it bites ({ left, right, top, bottom }, px) in `frame`, facing `facing` (-1 left, 1 right). */
export function biterBite(x, base, frame, facing, r) {
  const left = x - r.size.w / 2;
  const back = left + r.biteBack * r.size.w;
  const front = left + r.biteFront * r.size.w;
  const [from, to] = facing > 0 ? [back, front] : [2 * x - front, 2 * x - back];
  return { left: from, right: to, top: base - r.tops[frame], bottom: base - r.biteBottom };
}

/** Has he just landed on its top ({ left, right, top })? Falling, his feet crossing it this step, over it. */
export function landsOnTop({ prevBottom, bottom, vy, x }, top) {
  return vy > 0 && prevBottom <= top.top + 8 && bottom >= top.top && x >= top.left && x <= top.right;
}
