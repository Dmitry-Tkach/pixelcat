import { GOLEM, GOLEM_ART, GOLEM_KEY, MIRROR_ART, golemAnim, mirrorKey } from '../../data/adventure/golem.js';
import { RAY_LOOK, RAY_MIRROR } from '../../data/adventure/rays.js';
import { TILE } from '../adventureMap.js';

// A first sight of the Stone Golem, before his room (the owner's plan for the quiet hall, 2026-12-30): a dark mirror; as Pix
// comes near, the golem shows in it, and his fist strikes the glass from inside. It cracks, and he's gone. It never
// hurts, and happens once. The level's golem names its place: glimpse: { col, row }, as a ray puzzle's mirrors.
const NEAR = 260; // px from its middle, across
const SHOWS = { alpha: 0.55, inMs: 500, outMs: 900 };
const LEVEL = TILE * 2; // Pix's feet are at most this far from its floor, up or down
const SHAKE = [260, 0.007];

export class AdventureGolemGlimpse {
  constructor(scene, { col, row }) {
    this.scene = scene;
    this.x = (col + RAY_MIRROR.cols / 2) * TILE;
    this.floor = (row + 1) * TILE;
    this.state = 'waiting';
    this.ms = 0;
    this.mirror = scene.add.image(this.x, this.floor, mirrorKey(MIRROR_ART.looks[0])).setOrigin(0.5, 1).setDepth(RAY_LOOK.depth.mirror);
    const { glass, foot } = MIRROR_ART;
    const { frame: { w, h, feet }, scale } = GOLEM_ART;
    this.him = scene.add.sprite(this.x, this.floor - foot, GOLEM_KEY, 'stand-0').setOrigin(0.5, feet / h).setDepth(GOLEM.depth.behindGlass).setAlpha(0)
      .setCrop((w * scale - glass.w) / 2, feet * scale - glass.h, glass.w, glass.h); // only what the glass shows of him
  }

  update(ms, cat) {
    if (this.state === 'done') return;
    const { scene, him } = this;
    this.ms += ms;
    if (this.state === 'waiting') {
      const dx = cat.body.center.x - this.x;
      if (Math.abs(dx) > NEAR || Math.abs(cat.body.bottom - this.floor) > LEVEL) return;
      him.setFlipX(dx > 0); // drawn looking left
      him.play(golemAnim('stand'));
      scene.tweens.add({ targets: him, alpha: SHOWS.alpha, duration: SHOWS.inMs });
      this.to('shows');
    } else if (this.state === 'shows' && this.ms >= SHOWS.inMs) {
      him.play(golemAnim('punch'));
      this.to('strikes');
    } else if (this.state === 'strikes' && this.ms >= GOLEM.punch.from) {
      this.mirror.setTexture(mirrorKey('cracked'));
      for (const sound of ['stoneSlam', 'islandCrack']) scene.audio.playSfx(sound);
      scene.cameras.main.shake(...SHAKE);
      scene.effects.dust(this.x, this.floor, 10);
      scene.tweens.add({ targets: him, alpha: 0, delay: GOLEM.punch.ms - GOLEM.punch.from, duration: SHOWS.outMs, onComplete: () => him.destroy() });
      this.to('done');
    }
  }

  to(state) {
    this.state = state;
    this.ms = 0;
  }
}
