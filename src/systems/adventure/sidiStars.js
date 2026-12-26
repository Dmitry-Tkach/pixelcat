// Stars going round a head: Sidi's when a gunner's round makes her dizzy, and an enemy's when her
// bomb stuns it. They turn on a counting tween, so they go with the scene if it ends.
export const STARS = { count: 3, rx: 26, ry: 7, turnsPerSecond: 1.2, scale: 0.34 };

/**
 * Stars round `head()` (a point, asked each moment, as it may move) for `ms`. When `head()` gives
 * null (its owner is knocked out, or gone), the stars go at once.
 */
export function spinStars(scene, head, ms, depth, look = STARS) {
  const stars = Array.from({ length: look.count }, () => scene.add.image(0, 0, 'star').setScale(look.scale).setDepth(depth));
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    stars.forEach((star) => star.destroy());
  };
  scene.tweens.addCounter({
    from: 0, to: ms, duration: ms,
    onUpdate: (tween) => {
      const at = head();
      if (!at) {
        tween.stop(); // a stopped tween doesn't complete: the stars are cleared here
        clear();
        return;
      }
      const angle = (tween.getValue() / 1000) * look.turnsPerSecond * Math.PI * 2;
      stars.forEach((star, i) => {
        const a = angle + (i / look.count) * Math.PI * 2;
        star.setPosition(at.x + Math.cos(a) * look.rx, at.y + Math.sin(a) * look.ry);
      });
    },
    onComplete: clear,
  });
}
