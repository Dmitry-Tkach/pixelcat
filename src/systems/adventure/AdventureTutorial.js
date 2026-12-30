// The tutorial in a level (data/adventure/tutorial.js; tutorialTips.js says when): when a key is first
// useful, Sidi says what it does in her speech bubble, and the key's picture floats over Pix's head,
// bobbing, until he presses it (it's learned: a little pop, and it never shows again) or its time is
// up (it comes back the next time it's useful, in a later level or try). One tip at a time.
// Fixed to the screen, as the speech bubbles are, so it keeps its size when the camera zooms.
import { TUTORIAL } from '../../data/adventure/tutorial.js';
import { TILE } from '../adventureMap.js';
import { heldKinds } from './ammoBelt.js';
import { toScreen } from './speechBubble.js';
import { KEYCAP, keycapWidth } from './keycaps.js';
import { TutorialProgress, nextTip, usesTip } from './tutorialTips.js';

const BOB = { px: 4, ms: 700 }; // the keys float up and down
const POP = { inMs: 220, outMs: 260, learnedScale: 1.35 };

export class AdventureTutorial {
  /**
   * scene: the level (its cat, enemies, moves, sidi, say()). quiet(): true while nothing should
   * interrupt (a camera shot, a celebration): tips wait. depth: drawn at, over the level.
   */
  constructor(scene, { quiet, depth, progress = new TutorialProgress() }) {
    this.scene = scene;
    this.quiet = quiet;
    this.depth = depth;
    this.progress = progress;
    this.shown = new Set(); // tips shown in this level: each once a level
    this.sinceStartMs = 0;
    this.waitMs = 0; // the gap before the next tip
    this.tip = null; // the tip showing
    this.leftMs = 0;
    this.keys = null; // its key pictures (a container)
    const onKey = (event) => this.pressed(event.code);
    scene.input.keyboard.on('keydown', onKey);
    scene.events.once('shutdown', () => scene.input.keyboard.off('keydown', onKey));
  }

  /** Each frame: the tip showing follows Pix and counts down; else the next one due shows. */
  update(ms) {
    if (!this.scene.playing) return;
    this.sinceStartMs += ms;
    if (this.tip) {
      this.leftMs -= ms;
      if (this.leftMs <= 0) this.end(false);
      else this.follow();
      return;
    }
    this.waitMs = Math.max(0, this.waitMs - ms);
    if (this.waitMs > 0 || this.quiet()) return;
    const tip = nextTip(this.progress, this.shown, this.state());
    if (tip) this.start(tip);
  }

  // What's happening, for tutorialTips.js tipDue.
  state() {
    const { scene } = this;
    const cat = scene.cat;
    let enemyNear = Infinity;
    for (const enemy of scene.enemies.getChildren()) {
      if (!enemy.active || enemy.dead || enemy.disguised) continue;
      enemyNear = Math.min(enemyNear, Math.hypot(enemy.x - cat.x, enemy.y - cat.y) / TILE);
    }
    return {
      levelId: scene.level.id,
      col: Math.floor(cat.x / TILE),
      sinceStartMs: this.sinceStartMs,
      enemyNear,
      armed: scene.moves.armed,
      ammoKinds: heldKinds(scene.moves.rounds).length,
      sidiHelp: !!scene.sidi.button?.shown,
    };
  }

  /** Whether tip `id` will be taught (not learned yet): the level's own hint can then leave its keys out. */
  willTeach(id) {
    return !this.progress.has(id) && !this.shown.has(id);
  }

  start(tip) {
    const { scene } = this;
    this.tip = tip;
    this.shown.add(tip.id);
    this.leftMs = TUTORIAL.showMs;
    const byTouch = scene.touch.on;
    scene.say('sidi', scene.sidi.sprite, byTouch ? tip.touch.say : tip.say, TUTORIAL.showMs * 0.6);
    if (byTouch) { // the button itself glows, under his thumb
      scene.touch.glow(tip.touch.buttons);
      return;
    }
    this.keys = this.drawKeys(tip);
    this.follow();
    this.keys.setScale(0.5).setAlpha(0);
    scene.tweens.add({ targets: this.keys, scale: 1, alpha: 1, duration: POP.inMs, ease: 'Back.Out' });
    scene.tweens.add({ targets: this.keys.list, y: `-=${BOB.px}`, duration: BOB.ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // A key of the tip showing was pressed: it's learned.
  pressed(code) {
    if (this.tip && usesTip(this.tip, code)) this.end(true);
  }

  // The same by touch: one of its buttons.
  touched(button) {
    if (this.tip?.touch.buttons.includes(button)) this.end(true);
  }

  // The tip goes: learned (a pop, bigger), or its time up (a fade).
  end(learned) {
    const { scene, tip, keys } = this;
    if (learned) this.progress.learn(tip.id);
    this.tip = null;
    this.keys = null;
    this.waitMs = TUTORIAL.gapMs;
    scene.touch.glow();
    if (!keys) return;
    scene.tweens.killTweensOf(keys);
    scene.tweens.add({
      targets: keys, alpha: 0, scale: learned ? POP.learnedScale : 0.8, duration: POP.outMs,
      onComplete: () => keys.destroy(),
    });
  }

  // The keys over Pix's head, where the camera shows him now.
  follow() {
    if (!this.keys) return;
    const cam = this.scene.cameras.main;
    const cat = this.scene.cat;
    const head = toScreen({ x: cat.body.center.x, y: cat.body.top }, cam.worldView, cam.zoom);
    this.keys.setPosition(head.x, head.y - TUTORIAL.above);
  }

  // The tip's keys in a row, each a keycap (keycaps.js), their bottom at the container's middle; with
  // "hold" under them for a key to keep pressed.
  drawKeys(tip) {
    const { scene } = this;
    const widths = tip.keys.map(keycapWidth);
    const total = widths.reduce((a, b) => a + b, 0) + KEYCAP.gap * (widths.length - 1);
    const parts = [];
    let x = -total / 2;
    tip.keys.forEach((label, i) => {
      const w = widths[i];
      const g = scene.add.graphics();
      const top = -KEYCAP.height - KEYCAP.depth;
      // Its side (the key's depth), then its face over it, outlined.
      g.fillStyle(KEYCAP.side, 1).fillRoundedRect(x, top + KEYCAP.depth, w, KEYCAP.height, KEYCAP.radius);
      g.fillStyle(KEYCAP.face, 1).fillRoundedRect(x, top, w, KEYCAP.height, KEYCAP.radius);
      g.lineStyle(KEYCAP.outline, KEYCAP.edge, 1).strokeRoundedRect(x, top, w, KEYCAP.height + KEYCAP.depth, KEYCAP.radius);
      const text = scene.add.text(x + w / 2, top + KEYCAP.height / 2, label, {
        fontFamily: KEYCAP.font, fontSize: `${KEYCAP.fontSize}px`, fontStyle: '700', color: KEYCAP.text,
      }).setOrigin(0.5);
      parts.push(g, text);
      x += w + KEYCAP.gap;
    });
    if (tip.hold) {
      parts.push(scene.add.text(0, 8, 'hold', {
        fontFamily: KEYCAP.font, fontSize: '16px', fontStyle: '700', color: '#ffffff', stroke: '#1e2a4a', strokeThickness: 4,
      }).setOrigin(0.5, 0));
    }
    return scene.add.container(0, 0, parts).setScrollFactor(0).setDepth(this.depth);
  }
}
