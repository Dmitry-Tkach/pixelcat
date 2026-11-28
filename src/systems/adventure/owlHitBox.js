// The Storm Owl's body, as a box the cat's claws and rounds can hit in its fights: round the pictures
// it's drawn with now, so it fits the owl in every pose (its legs and talons down in the ground when
// it's stuck, its body squashed in a turn). Its wings don't count: spread, they'd make it far wider
// than it looks to be. Plain code, no Phaser, so the tests can check it (AdventureOwl.js uses it).

// The parts left out of its box: its wings (their names start with this).
const LEFT_OUT = ['wing'];

// The box round a list of drawn parts, or null if there's none: { left, top, right, bottom } (px, in
// the parts' own space). Each part: { key, x, y (its pivot), w, h (its picture's size), origin (its
// pivot, as shares of w and h), rotation (radians), scaleX, scaleY (below 0 mirrored) }.
export function owlBodyBox(parts) {
  let box = null;
  for (const p of parts) {
    if (LEFT_OUT.some((start) => p.key.startsWith(start))) continue;
    const cos = Math.cos(p.rotation), sin = Math.sin(p.rotation);
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      // A corner of its picture, from its pivot, scaled, then turned (as Phaser draws it).
      const dx = (u - p.origin.x) * p.w * p.scaleX, dy = (v - p.origin.y) * p.h * p.scaleY;
      const x = p.x + dx * cos - dy * sin, y = p.y + dx * sin + dy * cos;
      if (!box) box = { left: x, top: y, right: x, bottom: y };
      else { box.left = Math.min(box.left, x); box.top = Math.min(box.top, y); box.right = Math.max(box.right, x); box.bottom = Math.max(box.bottom, y); }
    }
  }
  return box;
}
