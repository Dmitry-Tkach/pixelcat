// An enemy that charges instead of swiping on the spot (data/adventure/enemies.js, charge): for the first frames of its attack
// it scrapes the ground, which is the player's warning, and from then on it runs straight ahead. It can't turn, so Pix can jump
// over it. Plain code, no Phaser: entities/AdventureEnemy.js uses it.

/** How close Pix must be, in front of it, for its attack to start: `swipe` px for one that doesn't charge. */
export const attackSees = (info, swipe) => info.charge?.sees ?? swipe;

/** How fast it runs (px a second) at a frame of its attack, such as 'attack-3'; 0 while it stands. */
export function chargeSpeed({ charge }, frameName) {
  const frame = Number(/^attack-(\d+)$/.exec(frameName)?.[1] ?? -1);
  return charge && frame >= charge.from ? charge.speed : 0;
}
