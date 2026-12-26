// Rocco's balloon (the owner's wish and drawing, 2026-12-24): how his gang get away. It hangs tied
// off the balcony's end (level.shaft.balloon), bobbing. When Pix gets out of the Rising Shaft they run
// to the balcony's end and jump into its basket (AdventureRisingShaft.fleeing calls board()); once
// they're all in, the rope's cut and it floats up and away, out of sight. Its moves are plain rules
// in systems/adventure/roccoBalloon.js.
//
// It's drawn in two parts (tools/adventure-tower-trap-art.mjs): the whole balloon behind the rats,
// and its basket's front wall over them, so they stand IN the basket, their heads and shoulders over
// its rim. Both are in one container, its middle at the balloon's top, so it sways from there, the
// way a balloon does.
import { SHAFT_FIT } from '../../data/adventure/towerTrapArt.js';
import { balloonRise, boardArc } from './roccoBalloon.js';

const BALLOON = {
  depth: 2.36, // in front of the stair (2.2), the balcony (2.25) and Rocco (2.35); behind the zip line (3) and Pix
  // Tied: it bobs `bob` px and sways `sway` degrees, over `bobMs`.
  bob: 5, sway: 1.2, bobMs: 2600,
  // Aboard, `show` px of each rat stands over the rim; across, his place: px from the rim's middle
  // (Rocco in the middle, his helpers round him). They face back at Pix.
  show: 64,
  slots: { rocco: -6, helpers: [-64, 50, 84] },
  // Their jump in: `ms` long, `hop` px over the higher end.
  leapMs: 520, hop: 70,
  // The last one in, the rope's cut after `cutMs`; then it rises (balloonRise: px a second each
  // second, top speed, drift on per px up), swaying `riseSway` degrees, till it's `gone` px over
  // the top of the view.
  cutMs: 450,
  rise: { accel: 80, top: 190, drift: 0.4 },
  riseSway: 2.5,
  gone: 40,
  // The rope it's tied by, from the basket's rim's left end (`from`: px from the rim's middle) to the
  // tie, sagging `sag` px; and the puff where it's cut.
  rope: { from: { x: -116, y: -10 }, sag: 14, width: 4, colour: 0x8a6a44, dark: 0x4a301b },
  puff: { count: 10, ms: 500, tint: [0xb9a58c, 0xd8c8b0] },
};

export class RoccoBalloon {
  /**
   * `rim`: where its basket's rim's middle hangs (px); `tie`: where its rope's tied, on the balcony's
   * end. `ready` is false if the owner's balloon isn't there: the gang then jump off the balcony.
   */
  constructor(scene, rim, tie) {
    this.scene = scene;
    const back = scene.art('rocco-balloon'), front = scene.art('rocco-balloon-front');
    this.ready = scene.textures.exists(back) && scene.textures.exists(front);
    if (!this.ready) return;
    const { rimX, rimY } = SHAFT_FIT.balloon;
    this.rimY = rimY;
    this.home = { x: rim.x, y: rim.y - rimY }; // the container's place: the balloon's top middle
    this.tie = tie;
    this.box = scene.add.container(this.home.x, this.home.y).setDepth(BALLOON.depth);
    this.back = scene.add.image(-rimX, 0, back).setOrigin(0, 0);
    this.front = scene.add.image(-rimX, 0, front).setOrigin(0, 0);
    this.box.add([this.back, this.front]);
    this.rope = scene.add.graphics().setDepth(BALLOON.depth - 0.01);
    // 'tied', 'cut' (waiting to rise), 'rising', 'gone'
    this.state = 'tied';
    this.ms = 0;
    this.leaps = []; // rats on their way in: { t, look, from, to, ms }
    this.aboard = 0;
    this.expected = Infinity; // how many are coming (expect())
  }

  /** How long (ms) it's been rising: 0 until its rope's cut and it's away. */
  get risingFor() {
    return this.state === 'rising' ? this.riseMs : this.state === 'gone' ? Infinity : 0;
  }

  /** How many rats are on their way to it: once they're all in, the rope's cut. */
  expect(count) {
    if (this.ready) this.expected = count;
  }

  /** A rat (a thrower of AdventureRisingShaft: its look, its character) jumps in, from where he is. */
  board(t) {
    const { look, ch } = t;
    const slot = t.kind === 'rocco' ? BALLOON.slots.rocco : BALLOON.slots.helpers[t.i % BALLOON.slots.helpers.length];
    // In the container's own px (it hardly turns: its sway's left out here).
    const from = { x: look.x - this.box.x, y: look.y - this.box.y };
    const to = { x: slot, y: this.rimY + ch.height - BALLOON.show };
    look.setAngle(0);
    this.box.addAt(look, this.box.getIndex(this.front)); // behind the basket's front wall
    look.setPosition(from.x, from.y);
    this.leaps.push({ t, look, from, to, ms: 0 });
  }

  update(ms) {
    if (!this.ready || this.state === 'gone') return;
    this.ms += ms;
    for (const leap of [...this.leaps]) this.leaping(leap, ms);
    if (this.state === 'tied' || this.state === 'cut') {
      const wave = Math.sin((this.ms / BALLOON.bobMs) * Math.PI * 2);
      this.box.setPosition(this.home.x, this.home.y + wave * BALLOON.bob).setAngle(wave * BALLOON.sway);
      if (this.state === 'tied') this.drawRope();
      else if ((this.cutMs -= ms) <= 0) { this.state = 'rising'; this.riseMs = 0; }
      return;
    }
    // Rising, away.
    this.riseMs += ms;
    const { dx, dy } = balloonRise(this.riseMs, BALLOON.rise);
    const wave = Math.sin((this.ms / BALLOON.bobMs) * Math.PI * 2);
    this.box.setPosition(this.home.x + dx, this.home.y + dy).setAngle(wave * BALLOON.riseSway);
    const view = this.scene.cameras.main.worldView;
    if (this.box.y + this.front.y + this.front.height < view.top - BALLOON.gone) {
      this.state = 'gone';
      this.box.destroy(); // and the rats in it
    }
  }

  // A rat on his way in: along his jump, then standing in the basket, facing back at Pix.
  leaping(leap, ms) {
    leap.ms += ms;
    const k = leap.ms / BALLOON.leapMs;
    const at = boardArc(leap.from, leap.to, k, BALLOON.hop);
    leap.look.setPosition(at.x, at.y);
    if (k < 1) return;
    this.leaps.splice(this.leaps.indexOf(leap), 1);
    const { t } = leap;
    leap.look.setFlipX(true);
    // Rocco laughs; his helpers giggle, in their letting-go pose.
    if (t.kind === 'rocco' && t.ch.anims.Laugh) leap.look.play({ key: t.ch.animKey('Laugh'), repeat: -1 });
    else if (t.ch.anims.Throw) leap.look.play(t.ch.animKey('Throw'));
    if (++this.aboard >= this.expected && this.state === 'tied') this.cut();
  }

  // The rope's cut: gone, with a puff where it was tied; it rises after BALLOON.cutMs.
  cut() {
    this.state = 'cut';
    this.cutMs = BALLOON.cutMs;
    this.rope.destroy();
    const { scene, tie } = this;
    if (scene.textures.exists('fx-dot')) {
      const puff = scene.add.particles(tie.x, tie.y, 'fx-dot', {
        emitting: false, lifespan: BALLOON.puff.ms, speed: { min: 30, max: 90 }, scale: { start: 0.5, end: 0.2 },
        alpha: { start: 0.8, end: 0 }, tint: BALLOON.puff.tint,
      }).setDepth(BALLOON.depth + 0.01);
      puff.explode(BALLOON.puff.count);
      scene.time.delayedCall(BALLOON.puff.ms + 50, () => puff.destroy());
    }
  }

  // Its rope, from the basket's rim to the tie, sagging: drawn each frame, as the balloon bobs.
  drawRope() {
    const { rope, box, tie } = this;
    const { from, sag, width, colour, dark } = BALLOON.rope;
    const turn = box.rotation, lx = from.x, ly = this.rimY + from.y;
    const end = { x: box.x + lx * Math.cos(turn) - ly * Math.sin(turn), y: box.y + lx * Math.sin(turn) + ly * Math.cos(turn) };
    const mid = { x: (end.x + tie.x) / 2, y: (end.y + tie.y) / 2 + sag };
    rope.clear();
    for (const [w, c] of [[width + 2, dark], [width, colour]]) {
      rope.lineStyle(w, c, 1).beginPath().moveTo(tie.x, tie.y);
      for (let i = 1; i <= 12; i++) {
        const k = i / 12, a = (1 - k) * (1 - k), b = 2 * k * (1 - k), d = k * k;
        rope.lineTo(a * tie.x + b * mid.x + d * end.x, a * tie.y + b * mid.y + d * end.y);
      }
      rope.strokePath();
    }
  }
}
