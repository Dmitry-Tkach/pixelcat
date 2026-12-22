// The angry flower's rules, without Phaser (its settings are data/adventure/traps.js, flower; the
// game side is AdventureFlowers.js): where it is in its time, which frame it shows, where the cat
// stands on its bud and where it bites.
// Its time goes round: closed (breathing, safe to stand on), the warning (it shakes, still safe),
// open (biting) and closing (safe again).

// The biting frames, round and round while it's open (frames 6, 7, 8 and back to 7; 0-based).
const CHOMP = [5, 6, 7, 6];
const BREATH_FRAMES = 4; // frames 1-4: the closed bud breathing
const WARN_FRAME = 4; // frame 5: the bud about to open, shown in the warning and as it closes

/** How long one round of its time takes (ms). */
export const flowerPeriod = (r) => r.closedMs + r.warnMs + r.openMs + r.closingMs;

/**
 * The flower at `ms` into its time: { phase ('closed', 'warn', 'open' or 'closing'), frame (0-7),
 * solid (he can stand on it), bites, shakes }.
 */
export function flowerAt(ms, r) {
  const period = flowerPeriod(r);
  let t = ((ms % period) + period) % period;
  if (t < r.closedMs) return { phase: 'closed', frame: Math.floor(t / r.breathMs) % BREATH_FRAMES, solid: true, bites: false, shakes: false };
  t -= r.closedMs;
  if (t < r.warnMs) return { phase: 'warn', frame: WARN_FRAME, solid: true, bites: false, shakes: true };
  t -= r.warnMs;
  if (t < r.openMs) return { phase: 'open', frame: CHOMP[Math.floor(t / r.chompMs) % CHOMP.length], solid: false, bites: true, shakes: false };
  return { phase: 'closing', frame: WARN_FRAME, solid: true, bites: false, shakes: false };
}

/** Which way it faces as it opens: toward the cat (-1 left, 1 right). */
export const flowerFacing = (catX, x) => (catX < x ? -1 : 1);

/**
 * Where he stands on its bud ({ left, right, top }, px) in `frame`, for a flower whose middle is at
 * `x` and whose picture's bottom (its feet) is at `base`.
 */
export function flowerStand(x, base, frame, r) {
  const half = (r.size.w * r.standShare) / 2;
  return { left: x - half, right: x + half, top: base - r.tops[frame] + r.standDip };
}

/** Where it bites ({ left, right, top, bottom }, px) in `frame`, facing `facing` (-1 left, 1 right). */
export function flowerBite(x, base, frame, facing, r) {
  const left = x - r.size.w / 2;
  const back = left + r.biteBack * r.size.w;
  const front = left + r.biteFront * r.size.w;
  const [from, to] = facing > 0 ? [back, front] : [2 * x - front, 2 * x - back];
  return { left: from, right: to, top: base - r.tops[frame], bottom: base - r.biteBottom };
}
