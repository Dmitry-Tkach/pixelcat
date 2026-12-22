// The biting traps in a level: the angry flowers and the angry mushrooms (their rules are
// biterLogic.js; their settings data/adventure/traps.js). Each stands on the ground, calm for a
// while: a flower's closed bud is a ledge the cat can land on and ride as it breathes; a mushroom's
// cap throws him up high when he lands on it. Then it warns (shaking), turns toward him, opens and
// bites anything touching it (the cat, or an enemy), and closes again. AdventureTraps makes them,
// with the level's other traps, and passes on its calls. Sidi can stun one (stun()): it stays shut.
import Phaser from 'phaser';
import { BITER_KINDS } from '../../data/adventure/traps.js';
import { landsFromAbove, staysOn } from '../adventurePlatformLanding.js';
import { TILE } from '../adventureMap.js';
import { biterAt, biterBite, biterFacing, biterStep, biterTop, landsOnTop } from './biterLogic.js';
import { spinStars } from './sidiStars.js';
import { rectsTouch } from './trapLogic.js';

const SOUNDS = { snap: 'bump', bounce: 'bounce' };
const HEARD_WITHIN = 900; // px from the camera's middle: further off, it makes no sound
const ENEMY_NEAR = 300; // px across: enemies further than this from a trap aren't checked
const LEDGE_HEIGHT = 16; // px: a flower's bud top he stands on, as a thin ledge

export class AdventureBiters {
  /** scene: the level. rules: its world's traps' settings. traps: the level's traps (only biters are taken). */
  constructor(scene, rules, traps, art, hurt, knockOut) {
    this.scene = scene;
    this.art = art;
    this.hurt = hurt;
    this.knockOut = knockOut;
    this.list = [];
    this.riding = null; // the flower he's standing on
    this.prevBottom = null; // his feet last frame, to see him land on a cap
    this.ledges = scene.physics.add.group({ allowGravity: false, immovable: true });
    for (const trap of traps) if (BITER_KINDS.includes(trap.kind) && rules[trap.kind]) this.build(trap, rules[trap.kind]);
  }

  build(trap, r) {
    const x = trap.col * TILE + TILE / 2;
    const base = (trap.row + 1) * TILE + r.sink; // its picture's bottom: its stones sit into the ground
    const ms = trap.phaseMs ?? (trap.col * 397) % 10000; // so biters side by side don't move in step
    const state = biterAt(ms, r);
    const image = this.scene.add.image(x, base, this.art(r.frames[state.frame])).setOrigin(0.5, 1).setDepth(r.depth);
    // The last frame, over the new one, fading out as it comes in (`blendMs`), so frames don't pop.
    const fade = r.blendMs ? this.scene.add.image(x, base, this.art(r.frames[state.frame])).setOrigin(0.5, 1).setDepth(r.depth + 0.01).setAlpha(0) : null;
    const biter = { image, fade, x, base, ms, facing: 1, state, rules: r, fadeLeft: 0, squashLeft: 0, lungeLeft: 0, stunLeft: 0 };
    // A flower's bud: a thin ledge at its top, moved as it breathes (addColliders).
    if (r.stand) {
      const top = biterTop(x, base, state.frame, r.stand, r);
      biter.ledge = this.scene.add.zone(x, top.top + LEDGE_HEIGHT / 2, top.right - top.left, LEDGE_HEIGHT);
      biter.ledge.biter = biter;
      this.ledges.add(biter.ledge);
    }
    this.list.push(biter);
  }

  // He lands on a flower's bud from above while it's safe, as on an island, and rides it as it
  // breathes. canLand(): whether he may land now (not while climbing or pulling himself up).
  addColliders(cat, enemies, canLand) {
    this.enemies = enemies;
    this.scene.physics.add.collider(cat, this.ledges, (cat_, ledge) => {
      if (cat.body.touching.down) {
        cat.body.blocked.down = true; // Phaser counts only tiles and still bodies as ground
        this.riding = ledge.biter;
      }
    }, (cat_, ledge) => ledge.biter.state.safe && canLand() && landsFromAbove({
      bottom: cat.body.bottom, prevBottom: cat.body.prev.y + cat.body.height, top: ledge.body.top, vy: cat.body.velocity.y,
    }));
  }

  /** Each frame, while play is on. catRect: his body ({ left, top, right, bottom }). */
  update(ms, cat, catRect) {
    for (const biter of this.list) this.updateBiter(biter, ms, cat, catRect);
    this.prevBottom = cat.body.bottom;
  }

  updateBiter(biter, ms, cat, catRect) {
    const { image, rules: r } = biter;
    const was = biter.state;
    Object.assign(biter, biterStep(biter.ms, biter.stunLeft, ms));
    const state = biterAt(biter.ms, r);
    biter.state = state;
    // As the warning starts, it turns toward him; as it opens, it snaps.
    if (state.phase === 'warn' && was.phase !== 'warn') {
      biter.facing = biterFacing(cat.x, biter.x);
      image.setFlipX(biter.facing < 0);
    }
    if (state.phase === 'open' && was.phase !== 'open') {
      this.sound('snap', biter);
      if (r.lunge) biter.lungeLeft = r.lunge.ms;
    }
    if (state.frame !== was.frame) this.showFrame(biter, was.frame, state.frame);
    this.updateLook(biter, ms);
    if (biter.ledge) this.updateLedge(biter, cat);
    if (r.cap) this.updateCap(biter, cat);
    if (state.bites) this.bite(biter, catRect);
  }

  /** Its head's top (px), as it is now: where Sidi's punch lands, and where its stars spin. */
  headTop(biter) {
    return biter.base - biter.rules.tops[biter.state.frame];
  }

  /** Sidi's punch: it shuts at once and stays shut, safe, for `ms`, dizzy stars over it. */
  stun(biter, ms) {
    const again = biter.stunLeft > 0;
    biter.stunLeft = ms;
    biter.lungeLeft = 0;
    if (!again) spinStars(this.scene, () => (biter.stunLeft > 0 ? { x: biter.x, y: this.headTop(biter) - 10 } : null), ms, biter.rules.depth + 1);
  }

  // Shows `frame`, with the last one (`from`) fading out over it.
  showFrame(biter, from, frame) {
    const { image, fade, rules: r } = biter;
    image.setTexture(this.art(r.frames[frame]));
    if (!fade) return;
    fade.setTexture(this.art(r.frames[from])).setAlpha(1);
    biter.fadeLeft = r.blendMs;
  }

  // Its look each frame: where it is (shaking in the warning), which way it faces, how the last
  // frame fades, and its height: breathing while calm, squashed as he lands, stretched as it lunges.
  // All worked out here, each frame, so they add up without fighting each other's tweens.
  updateLook(biter, ms) {
    const { image, fade, state, rules: r } = biter;
    const x = biter.x + (state.shakes ? Phaser.Math.FloatBetween(-r.shakePx, r.shakePx) : 0);
    let scaleY = 1;
    if (r.breathe && state.phase === 'calm') scaleY += r.breathe.share * (0.5 - 0.5 * Math.cos((2 * Math.PI * biter.ms) / r.breathe.ms));
    if (biter.squashLeft > 0) {
      biter.squashLeft = Math.max(0, biter.squashLeft - ms);
      scaleY *= 1 - (1 - r.squash.scaleY) * (biter.squashLeft / r.squash.ms);
    }
    if (biter.lungeLeft > 0) {
      biter.lungeLeft = Math.max(0, biter.lungeLeft - ms);
      const t = biter.lungeLeft / r.lunge.ms; // 1 as it opens, down to 0
      scaleY *= 1 + r.lunge.share * Math.sin(Math.PI * (1 - t)) * t * 2;
    }
    image.setPosition(x, biter.base).setScale(1, scaleY);
    if (!fade) return;
    biter.fadeLeft = Math.max(0, biter.fadeLeft - ms);
    fade.setPosition(x, biter.base).setScale(1, scaleY).setFlipX(image.flipX).setAlpha(r.blendMs ? biter.fadeLeft / r.blendMs : 0);
  }

  // A flower's ledge follows its bud's top as it breathes, and carries him with it.
  updateLedge(biter, cat) {
    const { state, rules: r } = biter;
    const top = biterTop(biter.x, biter.base, state.frame, r.stand, r);
    biter.ledge.setY(top.top + LEDGE_HEIGHT / 2);
    if (this.riding !== biter) return;
    const { body } = cat;
    if (state.safe && staysOn({ left: body.left, right: body.right, bottom: body.bottom, vy: body.velocity.y, top: top.top, logLeft: top.left, logRight: top.right })) {
      cat.y += top.top - body.bottom;
    } else {
      this.riding = null;
    }
  }

  // A mushroom's cap, while it's safe: landing on it throws him up high, and it squashes a moment.
  updateCap(biter, cat) {
    const { state, rules: r } = biter;
    if (!state.safe || this.prevBottom === null) return;
    const top = biterTop(biter.x, biter.base, state.frame, r.cap, r);
    if (!landsOnTop({ prevBottom: this.prevBottom, bottom: cat.body.bottom, vy: cat.body.velocity.y, x: cat.x }, top)) return;
    cat.bounce(r.bounce);
    biter.squashLeft = r.squash.ms; // it squashes, and springs back (updateLook)
    this.sound('bounce', biter);
  }

  // Open, it bites him, or any enemy, touching its mouth.
  bite(biter, catRect) {
    const { state, rules: r } = biter;
    const bite = biterBite(biter.x, biter.base, state.frame, biter.facing, r);
    if (rectsTouch(bite, catRect)) this.hurt(biter.x);
    if (!this.enemies) return;
    for (const enemy of this.enemies.getChildren()) {
      if (enemy.dead || !enemy.body || Math.abs(enemy.x - biter.x) > ENEMY_NEAR) continue;
      const { body } = enemy;
      if (rectsTouch(bite, { left: body.left, top: body.top, right: body.right, bottom: body.bottom })) this.knockOut(enemy);
    }
  }

  sound(key, biter) {
    const view = this.scene.cameras.main.worldView;
    if (Math.abs(biter.x - view.centerX) < HEARD_WITHIN && Math.abs(biter.base - view.centerY) < HEARD_WITHIN) this.scene.audio.playSfx(SOUNDS[key]);
  }
}
