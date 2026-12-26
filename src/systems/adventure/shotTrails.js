// A streak behind a gunner's shot, so a thin one (the elf archer's arrow) is easy to see as it flies:
// soft glowing dots left where it has been, shrinking and fading (data/adventure/gunners.js, `trail`).
// The streak stops with the shot and fades out after it, then is cleared away.

/**
 * Starts a streak behind `shot` (a sprite), as `trail` says: { color, everyMs, lifeMs, size, alpha }.
 * size: the dots' scale as they're left (of the 32 px soft dot, fx-dot), shrinking to nothing.
 */
export function trailShot(scene, shot, trail) {
  const streak = scene.add.particles(0, 0, 'fx-dot', {
    follow: shot, frequency: trail.everyMs, lifespan: trail.lifeMs,
    scale: { start: trail.size, end: 0 }, alpha: { start: trail.alpha, end: 0 },
    tint: trail.color, blendMode: 'ADD',
  }).setDepth(shot.depth - 1);
  shot.once('destroy', () => {
    streak.stop();
    scene.time.delayedCall(trail.lifeMs, () => streak.destroy());
  });
  return streak;
}
