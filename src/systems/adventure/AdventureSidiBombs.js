import Phaser from 'phaser';
import { EXPLOSION_KEY } from '../../data/adventure/ammo.js';
import { SIDI_BOMB } from '../../data/adventure/sidi.js';
import { TILE } from '../adventureMap.js';
import { energyAfter, inBlast, secondsToFull } from './sidiPlan.js';
import { spinStars } from './sidiStars.js';
import { SIDI_ART } from './sidiStandIns.js';

// Sidi's bombs (her side is AdventureSidi.js; settings in data/adventure/sidi.js SIDI_BOMB): her
// energy, filling by itself over time and shown as a small bar by the hearts; the bomb she carries and
// drops; its blast; and the enemies it stuns. The scene asks holds(enemy, ms) before moving each
// enemy (a stunned one stays still), and isStunned(enemy) when one touches Pix (it can't hurt him).
const HUD_COLORS = { empty: 0x1e2a4a, fill: 0xe0752d, full: 0xffd23a, border: 0xffffff };
const HUD_DEPTH = 100;
const ICON_SCALE = 0.8;
const FULL_PULSE = { scale: 1.12, ms: 450 };
const BLAST_LOOK = { scale: 0.7, depth: 7, shakeMs: 160, shake: 0.004 };
const STUN_DEPTH = 8;
const SPIN_DEG_PER_SECOND = 360; // the falling bomb turns slowly

export class AdventureSidiBombs {
  constructor(scene) {
    this.scene = scene;
    this.energy = 0; // 0 to 1: a full bar is a bomb
    this.segmentsShown = -1;
    this.stunned = new Map(); // enemy -> ms left
    this.bombs = scene.physics.add.group({ allowGravity: true, gravityY: SIDI_BOMB.gravity });
    scene.physics.add.collider(this.bombs, scene.groundLayer, (bomb) => this.burst(bomb));
    scene.physics.add.collider(this.bombs, scene.solids, (a, b) => this.burst(this.bombs.contains(a) ? a : b));
    scene.physics.add.overlap(this.bombs, scene.enemies, (a, b) => this.burst(this.bombs.contains(a) ? a : b));
    this.buildHud();
  }

  // ----- Energy -----

  get full() {
    return this.energy >= 1;
  }

  /** The seconds left until her bar holds `cost` (1: full). */
  secondsLeft(cost = 1) {
    return secondsToFull(this.energy, undefined, cost);
  }

  // Her bar fills a little each moment; it's drawn again only when a segment fills.
  updateEnergy(ms) {
    if (this.full) return;
    this.energy = energyAfter(this.energy, ms);
    if (this.litSegments() !== this.segmentsShown) this.drawHud();
  }

  litSegments() {
    return this.full ? SIDI_BOMB.segments : Math.floor(this.energy * SIDI_BOMB.segments);
  }

  /** Uses `cost` of her bar (1: all of it), for what her brain chose (data/adventure/sidiBrain.js). */
  spend(cost = 1) {
    this.energy = Math.max(0, this.energy - cost);
    this.drawHud();
  }

  buildHud() {
    const { hud } = SIDI_BOMB;
    const fixed = (o) => o.setScrollFactor(0).setDepth(HUD_DEPTH);
    this.corner = this.scene.hudCorner; // where the hearts are too (ui/hudCorner.js)
    this.icon = this.corner.add(fixed(this.scene.add.image(hud.x, hud.y, SIDI_ART.bomb)).setScale(ICON_SCALE));
    this.bar = this.corner.add(fixed(this.scene.add.graphics()));
    this.drawHud();
  }

  // Its segments light orange as it fills, gold when full; the bomb icon pulses when it's ready.
  drawHud() {
    const { hud, segments: coins } = SIDI_BOMB;
    const lit = this.litSegments();
    this.segmentsShown = lit;
    const left = hud.x + 22;
    const top = hud.y - hud.height / 2;
    const g = this.bar.clear();
    for (let i = 0; i < coins; i++) {
      const color = i < lit ? (this.full ? HUD_COLORS.full : HUD_COLORS.fill) : HUD_COLORS.empty;
      g.fillStyle(color, 1).fillRect(left + i * (hud.segment + hud.gap), top, hud.segment, hud.height);
    }
    g.lineStyle(2, HUD_COLORS.border, 0.9).strokeRect(left - 2, top - 2, coins * (hud.segment + hud.gap) + 2, hud.height + 4);
    this.pulse?.stop();
    const size = ICON_SCALE * this.corner.s;
    this.icon.setScale(size);
    if (this.full) this.pulse = this.scene.tweens.add({ targets: this.icon, scale: size * FULL_PULSE.scale, duration: FULL_PULSE.ms, yoyo: true, repeat: -1 });
  }

  // ----- The bomb -----

  /** The bomb in her paws, to follow her as she carries it. */
  carry() {
    return this.scene.add.image(0, 0, SIDI_ART.bomb).setScale(SIDI_BOMB.scale).setDepth(5.6);
  }

  /** Lets the carried picture go: it falls as a bomb from where it is, bursting where it lands. */
  drop(held) {
    const bomb = this.bombs.create(held.x, held.y, SIDI_ART.bomb).setScale(SIDI_BOMB.scale).setDepth(5.6);
    held.destroy();
    bomb.body.setSize(26, 26);
    bomb.setAngularVelocity(SPIN_DEG_PER_SECOND);
    bomb.fuse = this.scene.time.delayedCall(SIDI_BOMB.fuseMs, () => this.burst(bomb));
  }

  // The blast: the game's explosion, a little smaller, and every enemy near it stunned.
  burst(bomb) {
    if (!bomb.active) return;
    const { scene } = this;
    const { x, y } = bomb;
    bomb.fuse?.remove();
    bomb.destroy();
    const blast = scene.add.sprite(x, y, EXPLOSION_KEY, 'explosion-0').setScale(BLAST_LOOK.scale).setDepth(BLAST_LOOK.depth);
    blast.play(EXPLOSION_KEY).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => blast.destroy());
    scene.audio.playSfx('boom');
    scene.cameras.main.shake(BLAST_LOOK.shakeMs, BLAST_LOOK.shake);
    for (const enemy of scene.enemies.getChildren()) {
      if (!enemy.dead && inBlast(enemy.body, x, y, SIDI_BOMB.blast * TILE)) this.stun(enemy);
    }
  }

  // ----- Stunned enemies -----

  stun(enemy) {
    const again = this.stunned.has(enemy);
    this.stunned.set(enemy, SIDI_BOMB.stunMs);
    enemy.stunned = true;
    enemy.setVelocityX?.(0);
    enemy.anims?.pause();
    // Its stars go when it's knocked out or gone (a knocked-out gunner is gone, body and all, soon after).
    if (!again) spinStars(this.scene, () => (enemy.dead || !enemy.active || !enemy.body ? null : { x: enemy.x, y: enemy.body.top - 8 }), SIDI_BOMB.stunMs, STUN_DEPTH);
  }

  /** Whether an enemy is stunned, and so stays still this frame (counting its stun down). */
  holds(enemy, ms) {
    const left = this.stunned.get(enemy);
    if (left === undefined) return false;
    if (enemy.dead || !enemy.active) {
      // Knocked out while stunned: no longer held, its animation free again, so its fall plays.
      this.stunned.delete(enemy);
      enemy.stunned = false;
      enemy.anims?.resume();
      return true;
    }
    if (left - ms <= 0) {
      this.stunned.delete(enemy);
      enemy.stunned = false;
      enemy.anims?.resume();
      return false;
    }
    this.stunned.set(enemy, left - ms);
    enemy.setVelocityX?.(0);
    return true;
  }

  isStunned(enemy) {
    return this.stunned.has(enemy);
  }
}
