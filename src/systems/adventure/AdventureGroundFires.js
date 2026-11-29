import { OWL_CHASE, owlFxKey } from '../../data/adventure/owl.js';
import { GroundFires } from './groundFires.js';

// The fires on the ground in the Storm Owl's last fight (groundFires.js says where and how long),
// shown with their own pictures (ground-fire-N, drawn by tools/cut-storm-owl.mjs in its burning
// feathers' colours), standing on where each burns, flickering through their frames, dying down. Touching
// one hurts the cat (hurt). AdventureOwl.js lights them where its feathers and rockets land.

// Their look: their size (a share of the pictures' drawn size, never bigger), where a picture's base
// is (a share of its height: its glow's middle, just into the ground), how often a frame changes
// (seconds), how much they wobble (a share), and how loud one lighting is.
const LOOK = { size: 0.7, base: 0.93, flickerS: 0.08, wobble: 0.08, frames: 4, volume: 0.45 };

export class AdventureGroundFires {
  // hurt(fromX): hurts the cat, from that side, saying whether it did.
  constructor(scene, { hurt }) {
    this.scene = scene;
    this.hurt = hurt;
    this.fires = new GroundFires();
    this.images = []; // one for each fire shown, reused
    this.time = 0;
  }

  // A fire lights at (x, y): world px, the top of what it landed on.
  light(x, y) {
    this.fires.light(x, y);
    this.scene.audio?.playSfx('ignite', LOOK.volume);
  }

  putOut(left, right, y) { this.fires.putOut(left, right, y); }

  update(s, cat) {
    this.time += s;
    this.fires.update(s);
    const b = cat.body;
    if (this.fires.touches({ left: b.left, right: b.right, top: b.top, bottom: b.bottom })) this.hurt(cat.x);
    this.draw();
  }

  draw() {
    const D = OWL_CHASE.depth, list = this.fires.fires;
    list.forEach((fire, i) => {
      const img = this.images[i] ?? (this.images[i] = this.scene.add.image(0, 0, owlFxKey('ground-fire-1')));
      const frame = 1 + (Math.floor(this.time / LOOK.flickerS + i * 1.7) % LOOK.frames);
      const wob = 1 + LOOK.wobble * Math.sin((this.time / LOOK.flickerS + i) * 2.1), strong = this.fires.strength(fire);
      const size = LOOK.size * (0.4 + 0.6 * strong);
      img.setTexture(owlFxKey(`ground-fire-${frame}`)).setDepth(D.back).setOrigin(0.5, LOOK.base).setPosition(fire.x, fire.y)
        .setScale(size * (2 - wob), size * wob).setAlpha(strong).setVisible(true);
    });
    for (let i = list.length; i < this.images.length; i++) this.images[i].setVisible(false);
  }

  clear() {
    this.fires.clear();
    this.draw();
  }

  destroy() {
    for (const img of this.images) img.destroy();
    this.images = [];
  }
}
