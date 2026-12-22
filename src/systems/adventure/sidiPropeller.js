// Sidi's propeller, spinning (no Phaser, so it can be tested): where its two blades are, seen from
// the side, `phase` radians into a turn, in one of her frames (data/adventure/sidiPropellerFrames.js),
// and where a point of her frame is in the world.

/**
 * The two blades' ends at `phase`: each sweeps along the disc's line, from the hub out to as far as
 * the blur reaches (cos), and a little across it (sin: the disc is a thin ellipse seen edge-on).
 * front: the blade on the blur's side (drawn over her); back: the other (behind her head).
 */
export function bladeEnds({ hub, tip, thick }, phase) {
  const dx = tip[0] - hub[0], dy = tip[1] - hub[1];
  const reach = Math.hypot(dx, dy) || 1;
  const along = { x: dx / reach, y: dy / reach };
  const across = { x: -along.y, y: along.x };
  const out = reach * Math.cos(phase), side = (thick / 2) * Math.sin(phase);
  const v = { x: along.x * out + across.x * side, y: along.y * out + across.y * side };
  const a = { x: hub[0] + v.x, y: hub[1] + v.y }, b = { x: hub[0] - v.x, y: hub[1] - v.y };
  return out >= 0 ? { front: a, back: b } : { front: b, back: a };
}

/** A point of her frame (px) in the world, for her sprite at (x, y), its origin at (ox, oy) of the frame. */
export function frameToWorld(p, { x, y, ox, oy, scale, flip }) {
  return { x: x + (flip ? ox - p.x : p.x - ox) * scale, y: y + (p.y - oy) * scale };
}
