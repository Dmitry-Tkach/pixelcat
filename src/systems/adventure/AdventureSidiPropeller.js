// Sidi's propeller, spinning (the owner: it looked still, as each of her frames draws the same blur).
// Two thin layers of code-drawn blades follow her: one just over her, for the blade on the blur's
// side, and one just under her, for the blade passing behind her head, so her head hides it. Where
// the propeller is in each frame was measured from her art (tools/adventure-sidi-propeller.mjs);
// in a frame without it (on the ground, her strike's crisp blades), nothing is drawn. Its look is
// data/adventure/sidi.js SIDI_PROPELLER; its sums systems/adventure/sidiPropeller.js.
import { SIDI_FRAME, SIDI_LOOK, SIDI_PROPELLER } from '../../data/adventure/sidi.js';
import { SIDI_PROPELLER_FRAMES } from '../../data/adventure/sidiPropellerFrames.js';
import { bladeEnds, frameToWorld } from './sidiPropeller.js';

const LAYER = 0.01; // how far over and under her own depth the two layers are

export class AdventureSidiPropeller {
  constructor(scene, sprite) {
    this.sprite = sprite;
    this.front = scene.add.graphics().setDepth(SIDI_LOOK.depth + LAYER);
    this.back = scene.add.graphics().setDepth(SIDI_LOOK.depth - LAYER);
    this.phase = 0;
  }

  // Each frame, after she has moved: the blades turned on, drawn where her frame has the propeller.
  update(ms) {
    const { sprite, front, back } = this;
    front.clear();
    back.clear();
    this.phase = (this.phase + (2 * Math.PI * SIDI_PROPELLER.revsPerSecond * ms) / 1000) % (2 * Math.PI);
    const at = SIDI_PROPELLER_FRAMES[sprite.frame?.texture?.key];
    if (!at || !sprite.visible || sprite.alpha <= 0) return;
    const place = { x: sprite.x, y: sprite.y, ox: SIDI_FRAME.middle, oy: SIDI_FRAME.feet, scale: sprite.scaleX, flip: sprite.flipX };
    const world = (p) => frameToWorld(p, place);
    const hub = world({ x: at.hub[0], y: at.hub[1] });
    const { width, colour, alpha, ghosts, trailRad, glint } = SIDI_PROPELLER;
    const fade = sprite.alpha;
    // The blades, newest brightest, the ghosts trailing behind.
    for (let g = ghosts; g >= 0; g--) {
      const ends = bladeEnds(at, this.phase - g * trailRad);
      const a = alpha * fade * (1 - g / (ghosts + 1));
      const w = width * place.scale * (1 - g / (ghosts + 2));
      const tip = world(ends.front), far = world(ends.back);
      front.lineStyle(w, colour, a).lineBetween(hub.x, hub.y, tip.x, tip.y);
      back.lineStyle(w, colour, a).lineBetween(hub.x, hub.y, far.x, far.y);
    }
    // A glint along the disc as the blades lie across it, flat to the eye: it flashes twice a turn.
    const flash = Math.abs(Math.cos(this.phase)) ** 8;
    const tip = world({ x: at.tip[0], y: at.tip[1] });
    front.lineStyle(at.thick * place.scale, glint.colour, glint.alpha * flash * fade).lineBetween(hub.x, hub.y, tip.x, tip.y);
  }

  destroy() {
    this.front.destroy();
    this.back.destroy();
  }
}
