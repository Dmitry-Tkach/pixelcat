// Stars going round a head: Sidi's when a gunner's round makes her dizzy, and an enemy's when her
// bomb stuns it. They turn on a counting tween, so they go with the scene if it ends.
export const STARS = { count: 3, rx: 26, ry: 7, turnsPerSecond: 1.2, scale: 0.34 };

/** Stars round `head()` (a point, asked each moment, as it may move) for `ms`. */
export function spinStars(scene, head, ms, depth, look = STARS) {
  const stars = Array.from({ length: look.count }, () => scene.add.image(0, 0, 'star').setScale(look.scale).setDepth(depth));
  scene.tweens.addCounter({
    from: 0, to: ms, duration: ms,
    onUpdate: (tween) => {
      const at = head();
      const angle = (tween.getValue() / 1000) * look.turnsPerSecond * Math.PI * 2;
      stars.forEach((star, i) => {
        const a = angle + (i / look.count) * Math.PI * 2;
        star.setPosition(at.x + Math.cos(a) * look.rx, at.y + Math.sin(a) * look.ry);
      });
    },
    onComplete: () => stars.forEach((star) => star.destroy()),
  });
}
