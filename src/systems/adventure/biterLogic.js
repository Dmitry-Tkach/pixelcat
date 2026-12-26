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

/** Which way it faces as it wakes: toward the cat (-1 left, 1 right). */
export const biterFacing = (catX, x) => (catX < x ? -1 : 1);

/**
 * Its top where he stands ({ left, right, top }, px) in `frame`: `place` is the kind's stand
 * ({ share, dip }: a flower's bud), for a trap whose middle is at `x` and whose feet are at `base`.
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

// How far into a top his feet may have been a step ago and still land on it (px): a fast fall.
const LAND_SLACK = 8;

/**
 * A cap's top (px) `dx` px from its middle, in `frame`, for a trap whose feet are at `base`: a dome
 * (`r.cap`: { half, drop, dip }), highest in the middle; null past its rim.
 */
export function capTopAt(dx, base, frame, r) {
  const { half, drop, dip } = r.cap;
  if (Math.abs(dx) > half) return null;
  return base - r.tops[frame] + dip + drop * (dx / half) ** 2;
}

/**
 * Has he just landed on its cap? `feet`: { prevBottom, bottom, vy, left, right } (his body's sides).
 * Falling, his body over the cap by at least `r.cap.overlap` px, and his feet crossing the dome this
 * step where it's highest under him (its middle, or the nearest he comes to it).
 */
export function landsOnCap({ prevBottom, bottom, vy, left, right }, x, base, frame, r) {
  const { half, overlap } = r.cap;
  if (vy <= 0 || Math.min(right, x + half) - Math.max(left, x - half) < overlap) return false;
  const dx = left > x ? left - x : right < x ? right - x : 0;
  const top = capTopAt(Math.max(-half, Math.min(half, dx)), base, frame, r);
  return prevBottom <= top + LAND_SLACK && bottom >= top;
}
