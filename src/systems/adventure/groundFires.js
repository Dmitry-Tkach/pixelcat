// Fires on the ground in the Storm Owl's last fight (the owner's choice, 2026-11-29: to make it
// harder): where one of its burning feathers or rockets lands (on the ground or an island's top), a
// small fire burns a while, and touching it hurts the cat. Its storm's feathers light none: a wave
// covers the whole floor but its gap, so their fires would leave him no way to the next gap.
// Plain code, no Phaser, in the world's px: AdventureGroundFires.js shows them and checks the cat.

// lifeS: how long one burns; dieS: its last part, dying down; wide, tall: what touches him (px across
// at its base, px up from it); most: how many at once (the oldest goes out first); apart: a new one
// this near an old one (px) only makes that one burn again.
export const GROUND_FIRE = { lifeS: 2.6, dieS: 0.5, wide: 60, tall: 50, most: 14, apart: 40 };

export class GroundFires {
  constructor(settings = GROUND_FIRE) {
    this.settings = settings;
    this.fires = []; // { x, y (its base: the top of what it's on), age }
  }

  // A fire lights at (x, y). Returns it (a new one, or the one already burning there).
  light(x, y) {
    const S = this.settings, near = this.fires.find((f) => Math.abs(f.x - x) < S.apart && Math.abs(f.y - y) < 8);
    if (near) { near.age = 0; return near; }
    const fire = { x, y, age: 0 };
    this.fires.push(fire);
    if (this.fires.length > S.most) this.fires.shift();
    return fire;
  }

  // How strong one is now: 1, then down to 0 as it dies.
  strength(fire) {
    const S = this.settings;
    return Math.max(0, Math.min(1, (S.lifeS - fire.age) / S.dieS));
  }

  update(dt) {
    for (const f of this.fires) f.age += dt;
    this.fires = this.fires.filter((f) => f.age < this.settings.lifeS);
  }

  // Whether one burns into a box ({ left, right, top, bottom }, world px): only while it's strong.
  touches(box) {
    const S = this.settings;
    return this.fires.some((f) => this.strength(f) > 0.3 && box.right > f.x - S.wide / 2 && box.left < f.x + S.wide / 2 && box.bottom > f.y - S.tall && box.top < f.y);
  }

  // The ones from `left` to `right` at height y (what they burned on is gone: an island broken) go out.
  putOut(left, right, y) {
    this.fires = this.fires.filter((f) => !(f.x >= left && f.x <= right && Math.abs(f.y - y) < 8));
  }

  clear() { this.fires = []; }
}
