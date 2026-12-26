// An idol's dart falling away, spent (data/adventure/traps.js idol.dartFall), as a real arrow does:
// it flies on, ever slower, dropping faster and faster, its nose following its path down. No
// Phaser, so the curve can be tested.

/** One step of its fall: its speed and place `ms` on, and its turn (radians) along its path. */
export function fallStep({ x, y, vx, vy }, ms, { gravity, keep }) {
  const t = ms / 1000;
  const nvx = vx * keep ** t;
  const nvy = vy + gravity * t;
  return { x: x + ((vx + nvx) / 2) * t, y: y + ((vy + nvy) / 2) * t, vx: nvx, vy: nvy, angle: noseAngle(nvx, nvy) };
}

/**
 * The picture's turn so its nose points along (vx, vy). Its picture points right, and is mirrored
 * when it flies left, so a dart flying left turns the other way for the same drop.
 */
export function noseAngle(vx, vy) {
  return vx >= 0 ? Math.atan2(vy, vx) : Math.atan2(-vy, -vx);
}
