import Phaser from 'phaser';
import { AMMO, EXPLOSION_KEY, LOADED } from '../data/adventure/ammo.js';
import { FLASH, FLASH_KEY } from '../data/adventure/gunners.js';
import { CHARACTERS } from '../data/characters.js';
import { CLAW, CLAW_SLASH, clawArea, crescentPath, overlaps } from './adventure/clawSwipe.js';
import { DASH_LOOK } from './adventure/dashLook.js';
import { ShotEffects } from './adventure/ShotEffects.js';
import { freezeEnemy, isFrozen } from './adventure/iceBlocks.js';
import { BURNED_OUT, igniteEnemy } from './adventure/burning.js';
import { BELT_ORDER, MAX_SLOT_KEYS, heldKinds, kindAfterEmpty, kindForSlot } from './adventure/ammoBelt.js';

// The battle cat's fighting moves in the adventure, from his sheet with the minigun:
//   X      shoot: a tap fires one shot, holding it fires a burst, while he has rounds; with bare
//          paws, or the minigun out of rounds, a claw swipe at whatever's in front of him
//   Q      switch to the next kind of ammunition he has (see data/adventure/ammo.js)
//   Shift  dash: a quick rush forward, once in the air until he lands, that knocks enemies out
// (The rage mushroom and the magic bolt on C are gone: the owner's choice, 2026-12-27.) The scene
// calls update every frame and asks it what he's doing, for when he meets enemies.

// muzzle: where the barrel's end is, from his middle and up from his feet, in the frame's pixels.
// The look's own `muzzle` (data/adventure/heroes.js) wins over this. flashScale: the size of his
// muzzle flash (the gunners' flash, data/adventure/gunners.js).
const GUN = { muzzleX: 57, muzzleY: 41, flashScale: 0.75 };
// Every bullet's hitbox. The rest (speed, range and so on) depends on its ammunition.
const BULLET = { w: 30, h: 12, depth: 5 };
// tapMs: how long a tap's shoot animation shows. holdMs: held this long, a tap becomes a burst.
// cooldownMs: the least time between taps. emptyHintMs: how often an empty minigun says so. runningSpeed: running at least this fast (px a
// second) on the ground, he fires on the run (his `runShoot` move, if his look has one).
const SHOOT = { tapMs: 375, holdMs: 300, cooldownMs: 260, emptyHintMs: 2500, runningSpeed: 60 };
const BLAST_SHAKE = { ms: 180, strength: 0.006 };
// The dash: its speed (px a second), how long it lasts, the least time between dashes. Its end keeps
// its speed (the owner's wish, 2026-11-28: it lost its rush, cut back to running speed at once): he
// slows from it as he always slows, so it eases out, and a jump out of it flies on further, as in the
// best platformers. carry: the share of its speed he keeps as it ends (1 all of it).
const DASH = { speed: 950, ms: 220, cooldownMs: 650, carry: 1 };

export class AdventureMoves {
  // art(name): an adventure image's texture key. onKnockOut(enemy): called for each enemy he knocks
  // out, so the scene can count it.
  // onAmmo(message): the rounds changed, with something to tell the player, or null.
  // touch: the touch buttons (ui/AdventureTouchPad.js), which work as the keys do.
  constructor(scene, cat, { art, groundLayer, solids, enemies, onKnockOut, onAmmo, touch = null }) {
    this.scene = scene;
    this.touch = touch;
    this.groundLayer = groundLayer;
    this.makeSlashTexture();
    this.cat = cat;
    this.art = art;
    this.onKnockOut = onKnockOut;
    this.onAmmo = onAmmo;
    this.emptyHintMs = 0;
    this.rounds = Object.fromEntries(Object.keys(AMMO).map((kind) => [kind, 0]));
    this.ammo = 'standard';
    this.keys = scene.input.keyboard.addKeys({ fire: 'X', dash: 'SHIFT', swap: 'Q' });
    // Keys 1, 2, 3... pick a kind of round straight from the belt (adventure/ammoBelt.js).
    const numbers = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
    this.slotKeys = numbers.slice(0, Math.min(BELT_ORDER.length, MAX_SLOT_KEYS)).map((name) => scene.input.keyboard.addKey(name));
    this.bullets = scene.physics.add.group({ allowGravity: false });
    this.shotFx = new ShotEffects(scene); // how the shots look (adventure/shotLook.js)
    // An enemy the fire has burned to its last hit point (adventure/burning.js) is knocked out.
    scene.events.on(BURNED_OUT, (enemy) => this.onKnockOut(enemy));
    scene.events.once('shutdown', () => scene.events.off(BURNED_OUT));
    scene.physics.add.collider(this.bullets, groundLayer, (bullet) => this.bulletStops(bullet));
    // Against a list of blocks, Phaser passes the block first and the bullet second, so the bullet is
    // whichever of the two is in the group.
    scene.physics.add.collider(this.bullets, solids, (a, b) => this.bulletStops(this.bullets.contains(a) ? a : b));
    scene.physics.add.overlap(this.bullets, enemies, (bullet, enemy) => this.shotHits(bullet, enemy));
    this.enemies = enemies;
    this.boss = null; // a boss to fight, if the level has one (see setBoss)
    this.onSwipe = null; // (area) => whether his claws struck something else there (the ray puzzle's crystals)

    this.fireHeldMs = 0;
    this.fireCooldownMs = 0;
    this.dashing = false;
    this.dashMs = 0;
    this.dashCooldownMs = 0;
    this.airDashUsed = false;
    this.swipeMs = 0; // how long his claw swipe has left to show
    this.swipeStruck = false; // whether this swipe has struck yet
    this.swipeCooldownMs = 0;
  }

  get facing() {
    return this.cat.flipX ? -1 : 1;
  }

  get isDashing() {
    return this.dashing;
  }

  // Whether he has the minigun: only that character can shoot.
  get armed() {
    return Boolean(CHARACTERS[this.cat.character].anims.shoot);
  }

  // Whether X shoots: with the minigun, and rounds for it. Otherwise it's his claws.
  get canShoot() {
    return this.armed && this.nextAmmo() !== null;
  }

  // ----- Ammunition -----

  // The minigun comes loaded.
  arm() {
    for (const [kind, n] of Object.entries(LOADED)) this.rounds[kind] += n;
    this.ammo = 'standard';
    this.onAmmo?.(null);
  }

  // A crate: its rounds, ready to fire. Found before the minigun, they're kept for it.
  addAmmo(kind) {
    this.rounds[kind] += AMMO[kind].rounds;
    this.ammo = kind;
    // With more than one kind on the belt, how to swap between them.
    const swap = this.armed && heldKinds(this.rounds).length > 1 ? `\n${this.touch?.on ? 'Tap your rounds' : `Q or 1-${BELT_ORDER.length}`} to swap` : '';
    this.onAmmo?.(`+${AMMO[kind].rounds} ${kind} rounds${this.armed ? '' : ' for the minigun'}${swap}`);
  }

  // The next kind after this one that he has rounds for, or null if he has none at all.
  nextAmmo(after = this.ammo) {
    const kinds = Object.keys(AMMO);
    const start = kinds.indexOf(after);
    for (let i = 1; i <= kinds.length; i++) {
      const kind = kinds[(start + i) % kinds.length];
      if (this.rounds[kind] > 0) return kind;
    }
    return null;
  }

  swapAmmo() {
    const next = this.nextAmmo();
    if (!next || next === this.ammo) return;
    this.ammo = next;
    this.onAmmo?.(`${next} rounds`);
  }

  // A number key: that kind of round, if he has any.
  pickAmmo(kind) {
    if (!kind || kind === this.ammo) return;
    if (this.rounds[kind] <= 0) {
      this.onAmmo?.(`No ${kind} rounds`);
      return;
    }
    this.ammo = kind;
    this.onAmmo?.(`${kind} rounds`);
  }

  // canAct: false while he climbs, so he only fights with his paws free.
  update(ms, { canAct }) {
    this.fireCooldownMs = Math.max(0, this.fireCooldownMs - ms);
    this.dashCooldownMs = Math.max(0, this.dashCooldownMs - ms);
    this.swipeCooldownMs = Math.max(0, this.swipeCooldownMs - ms);
    this.emptyHintMs = Math.max(0, this.emptyHintMs - ms);
    this.updateSwipe(ms);
    this.updateBullets(ms);
    if (this.cat.onGround) this.airDashUsed = false;
    if (this.isDashing) this.updateDash(ms);
    if (!canAct) {
      this.fireHeldMs = 0;
      return;
    }
    const { fire, dash } = this.keys;
    if (Phaser.Input.Keyboard.JustDown(dash) || this.touch?.tapped('dash')) this.startDash();
    if (Phaser.Input.Keyboard.JustDown(this.keys.swap) && this.armed) this.swapAmmo();
    this.slotKeys.forEach((key, i) => {
      if (Phaser.Input.Keyboard.JustDown(key) && this.armed) this.pickAmmo(kindForSlot(i + 1));
    });
    this.updateShooting(ms, fire);
  }

  // ----- Shooting -----

  updateShooting(ms, fire) {
    // No minigun, or no rounds left for it: X swipes instead.
    if (!this.canShoot) {
      this.fireHeldMs = 0;
      if (Phaser.Input.Keyboard.JustDown(fire) || this.touch?.tapped('fire')) this.startSwipe();
      return;
    }
    if (!(fire.isDown || this.touch?.held('fire')) || this.cat.isSliding) {
      this.fireHeldMs = 0;
      return;
    }
    const firstPress = this.fireHeldMs === 0;
    this.fireHeldMs += ms;
    const { everyMs } = AMMO[this.ammo];
    if (this.fireHeldMs < SHOOT.holdMs) {
      if (firstPress && this.fireCooldownMs === 0) {
        this.cat.pose(this.firingPose('shoot'), SHOOT.tapMs);
        this.fireBullet(Math.max(SHOOT.cooldownMs, everyMs));
      }
      return;
    }
    // Held: a burst, for as long as it's held.
    this.cat.pose(this.firingPose('burst'), everyMs * 2);
    if (this.fireCooldownMs === 0) this.fireBullet(everyMs);
  }

  fireBullet(cooldownMs) {
    this.fireCooldownMs = cooldownMs;
    if (this.rounds[this.ammo] <= 0) {
      const next = kindAfterEmpty(this.rounds, this.ammo);
      if (!next) {
        this.scene.audio.playSfx('click');
        if (this.emptyHintMs === 0) {
          this.emptyHintMs = SHOOT.emptyHintMs;
          this.onAmmo?.('Out of ammo: find a crate!');
        }
        return;
      }
      this.ammo = next;
    }
    const kind = this.ammo;
    const ammo = AMMO[kind];
    this.rounds[kind] -= 1;
    const dir = this.facing;
    const muzzle = this.muzzleAt();
    const bullet = this.bullets.create(muzzle.x, muzzle.y, this.art(ammo.bullet));
    this.showMuzzleFlash();
    this.shotFx.muzzle(muzzle.x, muzzle.y, dir, kind);
    bullet.setDepth(BULLET.depth);
    this.shotFx.styleBullet(bullet, kind, dir, BULLET);
    bullet.setVelocityX(dir * ammo.speed);
    bullet.startX = bullet.x;
    bullet.ammo = ammo;
    bullet.kind = kind; // its ammo's name, which is also what a boss's damage is listed by
    bullet.hit = new Set(); // the enemies a piercing bolt has gone through
    this.scene.audio.playSfx('shot');
    // Out of this kind: back to standard rounds, or on to the next he has.
    if (this.rounds[kind] === 0) this.ammo = kindAfterEmpty(this.rounds, kind) ?? kind;
    this.onAmmo?.(null);
  }

  // Whether he's running along the ground, fast enough to fire on the run.
  get firingOnTheRun() {
    const { cat } = this;
    return Boolean(CHARACTERS[cat.character].anims.runShoot) && cat.onGround
      && Math.abs(cat.body.velocity.x) >= SHOOT.runningSpeed;
  }

  // The pose he fires in: running, his run with the gun forward; otherwise `standing`.
  firingPose(standing) {
    return this.firingOnTheRun ? 'runShoot' : standing;
  }

  // Where the barrel's end is now, in the world: higher as he runs with the gun forward.
  muzzleAt() {
    const { cat } = this;
    const look = CHARACTERS[cat.character];
    const running = cat.poseMs > 0 && cat.poseRole === 'runShoot';
    const { x, y } = (running ? look.runMuzzle : look.muzzle) ?? { x: GUN.muzzleX, y: GUN.muzzleY };
    return { x: cat.x + this.facing * x * cat.scaleX, y: cat.body.bottom - y * cat.scaleY };
  }

  // The flash at the barrel's end, kept there as he moves, until it's played.
  showMuzzleFlash() {
    this.muzzleFlash?.destroy();
    const { x, y } = this.muzzleAt();
    const dir = this.facing;
    const flash = this.scene.add.sprite(x, y, FLASH_KEY, 'flash-0').setDepth(this.cat.depth + 1)
      .setOrigin(FLASH.origin.x / FLASH.size.w, FLASH.origin.y / FLASH.size.h)
      .setScale(dir * GUN.flashScale, GUN.flashScale);
    flash.play(FLASH_KEY).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      flash.destroy();
      if (this.muzzleFlash === flash) this.muzzleFlash = null;
    });
    this.muzzleFlash = flash;
  }

  updateBullets(ms) {
    if (this.muzzleFlash?.active) {
      const { x, y } = this.muzzleAt();
      this.muzzleFlash.setPosition(x, y).setScale(this.facing * GUN.flashScale, GUN.flashScale);
    }
    for (const bullet of this.bullets.getChildren().slice()) {
      if (Math.abs(bullet.x - bullet.startX) > bullet.ammo.range) bullet.destroy();
      else this.shotFx.trail(bullet, bullet.kind, ms);
    }
  }

  // Into the ground or a block: an explosive round bursts there.
  bulletStops(bullet) {
    if (!bullet.active) return;
    if (bullet.ammo.blast) this.explode(bullet.x, bullet.y, bullet.ammo.blast);
    else this.shotFx.hit(bullet.x, bullet.y, bullet.kind, { wall: true });
    bullet.destroy();
  }

  shotHits(bullet, enemy) {
    if (enemy.dead || !bullet.active) return;
    const { ammo } = bullet;
    // A freeze round doesn't hurt: it freezes (adventure/iceBlocks.js), or makes the ice last again.
    if (ammo.freeze) {
      bullet.destroy();
      this.shotFx.hit(bullet.x, bullet.y, bullet.kind);
      this.scene.audio.playSfx('freeze');
      freezeEnemy(enemy);
      return;
    }
    if (ammo.pierce) {
      if (bullet.hit.has(enemy)) return;
      bullet.hit.add(enemy);
    } else {
      bullet.destroy();
    }
    if (ammo.blast) {
      this.explode(bullet.x, bullet.y, ammo.blast);
      return;
    }
    this.shotFx.hit(bullet.x, bullet.y, bullet.kind);
    // Any other round shatters a frozen enemy. A fire round sets one it doesn't knock out alight.
    if (isFrozen(enemy) || enemy.takeShot()) {
      this.onKnockOut(enemy);
    } else if (ammo.burn) {
      igniteEnemy(enemy);
      this.scene.audio.playSfx('ignite');
    }
  }

  // A freeze round into a small trap (adventure/trapIce.js, through AdventureTraps): it's spent there,
  // with its icy flash.
  freezeLands(bullet) {
    this.shotFx.hit(bullet.x, bullet.y, bullet.kind);
    this.scene.audio.playSfx('freeze');
    bullet.destroy();
  }

  // A boss to fight (entities/AdventureBoss.js). He isn't one of the enemies: his shots, blasts and
  // claw don't knock him out, but hurt him by his own damage table, through boss.takeHit.
  setBoss(boss) {
    this.boss = boss;
    // Against one sprite, Phaser may pass it first, so the bullet is whichever is in the group.
    this.scene.physics.add.overlap(this.bullets, boss.sprite, (a, b) => this.shotHitsBoss(this.bullets.contains(a) ? a : b));
  }

  // A shot into the boss. It stops in him even while he can't be hurt, so he feels solid; a
  // piercing one goes through, hitting him once.
  shotHitsBoss(bullet) {
    if (!bullet.active || this.boss.brain.isDefeated) return;
    if (bullet.ammo.pierce) {
      if (bullet.hit.has(this.boss)) return;
      bullet.hit.add(this.boss);
    } else {
      bullet.destroy();
    }
    if (bullet.ammo.blast) {
      this.explode(bullet.x, bullet.y, bullet.ammo.blast);
      return;
    }
    this.shotFx.hit(bullet.x, bullet.y, bullet.kind);
    this.boss.takeHit(bullet.kind, bullet.x, bullet.y);
  }

  // Whether a point is within `radius` of a body's nearest edge.
  static near(body, x, y, radius) {
    const nearestX = Phaser.Math.Clamp(x, body.left, body.right);
    const nearestY = Phaser.Math.Clamp(y, body.top, body.bottom);
    return Phaser.Math.Distance.Between(x, y, nearestX, nearestY) <= radius;
  }

  // Knocks out every enemy whose body is within `radius` of the blast, and hurts a boss in it.
  explode(x, y, radius) {
    const blast = this.scene.add.sprite(x, y, EXPLOSION_KEY, 'explosion-0').setDepth(BULLET.depth + 1);
    blast.play(EXPLOSION_KEY).once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => blast.destroy());
    this.shotFx.blast(x, y);
    this.scene.audio.playSfx('boom');
    this.scene.cameras.main.shake(BLAST_SHAKE.ms, BLAST_SHAKE.strength);
    for (const enemy of this.enemies.getChildren().slice()) {
      if (enemy.dead) continue;
      const e = enemy.body;
      const nearestX = Phaser.Math.Clamp(x, e.left, e.right);
      const nearestY = Phaser.Math.Clamp(y, e.top, e.bottom);
      if (Phaser.Math.Distance.Between(x, y, nearestX, nearestY) <= radius) this.onKnockOut(enemy);
    }
    const { boss } = this;
    if (boss && !boss.brain.isDefeated && AdventureMoves.near(boss.sprite.body, x, y, radius)) boss.takeHit('explosive', x, y);
    // A boss with parts of his own to hit (the Rootbreaker's arms).
    boss?.strikeParts?.('explosive', { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius });
  }

  // ----- The claw swipe (systems/adventure/clawSwipe.js) -----

  startSwipe() {
    if (this.swipeCooldownMs > 0 || this.cat.isSliding || this.isDashing) return;
    this.swipeMs = CLAW.ms;
    this.swipeStruck = false;
    this.swipeCooldownMs = CLAW.cooldownMs;
    this.cat.pose('swipe', CLAW.ms);
    // With the minigun empty, a reminder now and then where rounds come from.
    if (this.armed && this.emptyHintMs === 0) {
      this.emptyHintMs = SHOOT.emptyHintMs;
      this.onAmmo?.('Out of ammo: find a crate!');
    }
  }

  // Strikes once, part way through, as his paw sweeps through.
  updateSwipe(ms) {
    if (this.swipeMs <= 0) return;
    this.swipeMs = Math.max(0, this.swipeMs - ms);
    if (!this.swipeStruck && CLAW.ms - this.swipeMs >= CLAW.hitMs) {
      this.swipeStruck = true;
      this.swipeStrikes();
    }
  }

  // Knocks out every enemy in reach in front of him, and hurts a boss there, a little.
  swipeStrikes() {
    const dir = this.facing;
    const area = clawArea(this.cat.body, dir, { reach: CLAW.reach, above: CLAW.above });
    this.showSlash(area, dir);
    let struck = false;
    for (const enemy of this.enemies.getChildren().slice()) {
      if (enemy.dead || !overlaps(area, enemy.body)) continue;
      this.onKnockOut(enemy);
      struck = true;
    }
    const { boss } = this;
    if (boss && !boss.brain.isDefeated && overlaps(area, boss.sprite.body)) {
      boss.takeHit(CLAW.boss, (area.left + area.right) / 2, (area.top + area.bottom) / 2);
      struck = true;
    }
    if (boss?.strikeParts?.(CLAW.boss, area)) struck = true; // a boss's own parts (the Rootbreaker's arms)
    if (this.onSwipe?.(area)) struck = true;
    // The swish of his paw through the air, and a scratch if it struck (data/adventure/sounds.js).
    this.scene.audio.playSfx('clawSwish');
    if (struck) this.scene.audio.playSfx('clawHit');
  }

  // The slash: the glowing crescent swung down through the area in front of him, growing and
  // fading, and sparks flying off forward. Its centre is his front edge, so it curves out to his reach.
  showSlash(area, dir) {
    const { swing, fadeMs, sparks, grow } = CLAW_SLASH;
    const x = dir > 0 ? area.left : area.right;
    const y = (area.top + area.bottom) / 2;
    const slash = this.scene.add.image(x, y, CLAW_SLASH.key).setOrigin(...this.slashOrigin)
      .setDepth(this.cat.depth + 1).setBlendMode(Phaser.BlendModes.ADD)
      .setScale(dir * grow[0], grow[0]).setRotation(dir * swing[0]);
    this.scene.tweens.add({
      targets: slash, rotation: dir * swing[1], scaleX: dir * grow[1], scaleY: grow[1], alpha: 0,
      duration: fadeMs, ease: 'Cubic.easeOut', onComplete: () => slash.destroy(),
    });
    const tip = CLAW_SLASH.radius * 0.8;
    const burst = this.scene.add.particles(x + dir * tip, y, 'fx-spark', {
      speed: { min: sparks.speed[0], max: sparks.speed[1] },
      angle: dir > 0 ? { min: -50, max: 60 } : { min: 120, max: 230 },
      lifespan: sparks.lifespan, scale: { start: 0.55, end: 0 }, alpha: { start: 1, end: 0 },
      tint: sparks.tint, blendMode: 'ADD', emitting: false,
    }).setDepth(this.cat.depth + 1);
    burst.explode(sparks.count);
    this.scene.time.delayedCall(sparks.lifespan + 50, () => burst.destroy());
  }

  // The slash's crescent, drawn once: a soft gold glow, and a bright white core along its outer edge.
  makeSlashTexture() {
    const { radius, thickness, from, to, core, glow, coreColour, blur, tail, key } = CLAW_SLASH;
    const pad = blur * 2;
    const w = radius + pad * 2;
    const h = radius * 2 + pad * 2;
    const cx = pad;
    const cy = h / 2;
    // Where the crescent's circle centre is in it, for placing it at his front edge.
    this.slashOrigin = [cx / w, cy / h];
    if (this.scene.textures.exists(key)) return;
    const canvas = this.scene.textures.createCanvas(key, w, h);
    const ctx = canvas.getContext();
    ctx.shadowColor = glow;
    ctx.shadowBlur = blur;
    ctx.fillStyle = glow;
    crescentPath(ctx, cx, cy, radius, thickness, from, to);
    ctx.fill();
    ctx.shadowBlur = blur / 2;
    ctx.shadowColor = coreColour;
    ctx.fillStyle = coreColour;
    crescentPath(ctx, cx, cy, radius - 1, thickness * core, from + 0.08, to - 0.08);
    ctx.fill();
    const fade = ctx.createLinearGradient(0, cy + radius * Math.sin(from), 0, cy + radius * Math.sin(to));
    fade.addColorStop(0, `rgba(0, 0, 0, ${1 - tail})`);
    fade.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    canvas.refresh();
  }

  // ----- Dashing -----

  startDash() {
    if (this.dashCooldownMs > 0 || this.isDashing) return;
    if (!this.cat.onGround) {
      if (this.airDashUsed) return;
      this.airDashUsed = true;
    }
    this.dashing = true;
    this.dashDir = this.facing;
    this.dashMs = DASH.ms;
    this.dashCooldownMs = DASH.cooldownMs;
    this.cat.endSlide();
    this.cat.body.setAllowGravity(false);
    this.cat.setVelocityY(0);
    this.cat.pose('dash', DASH.ms);
    this.scene.audio.playSfx('lungeDash');
    this.ghostMs = 0;
    if (this.cat.onGround) this.scene.effects.dust(this.cat.x - this.dashDir * 20, this.cat.body.bottom, DASH_LOOK.dust);
  }

  // Runs after the cat's own movement each frame, so the dash's speed wins.
  updateDash(ms) {
    this.dashMs -= ms;
    const blocked = this.dashDir > 0 ? this.cat.body.blocked.right : this.cat.body.blocked.left;
    if (this.dashMs <= 0 || blocked) {
      this.endDash({ carry: true });
      return;
    }
    this.cat.moveVelocity = this.dashDir * DASH.speed;
    this.cat.setVelocity(this.dashDir * DASH.speed, 0);
    this.ghostMs -= ms;
    if (this.ghostMs <= 0) {
      this.ghostMs = DASH_LOOK.ghosts.everyMs;
      this.leaveGhost();
    }
  }

  // A glowing copy of him, as he is this moment, left behind to fade, with wind streaks behind it.
  leaveGhost() {
    const { cat, scene } = this;
    const { ghosts, streaks, depthBehind } = DASH_LOOK;
    const ghost = scene.add.image(cat.x, cat.y, cat.texture.key, cat.frame.name)
      .setOrigin(cat.originX, cat.originY).setScale(cat.scaleX, cat.scaleY).setFlipX(cat.flipX)
      .setTintFill(ghosts.tint).setAlpha(ghosts.alpha).setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(cat.depth - depthBehind);
    scene.tweens.add({ targets: ghost, alpha: 0, duration: ghosts.fadeMs, onComplete: () => ghost.destroy() });
    const { top, bottom } = cat.body;
    const middle = (top + bottom) / 2;
    const back = cat.x - this.dashDir * cat.body.width * 0.6;
    for (let i = 0; i < streaks.count; i++) {
      const length = Phaser.Math.Between(...streaks.length);
      const y = middle + Phaser.Math.FloatBetween(-0.5, 0.5) * streaks.spread * (bottom - top);
      const line = scene.add.rectangle(back, y, length, streaks.width, streaks.colour, streaks.alpha)
        .setOrigin(this.dashDir > 0 ? 1 : 0, 0.5).setDepth(cat.depth - depthBehind);
      scene.tweens.add({
        targets: line, x: back - this.dashDir * streaks.drift, scaleX: 0.3, alpha: 0, duration: streaks.ms,
        onComplete: () => line.destroy(),
      });
    }
  }

  // He caught something to hang from (a rope) mid-dash or in the air: the dash stops where it is, as
  // what caught him holds him now (his body is left to it), and his air dash is his again, as if
  // he'd landed.
  caught() {
    this.dashing = false;
    this.dashMs = 0;
    this.airDashUsed = false;
    this.cat.poseMs = 0;
  }

  // The dash ends. carry: it ran its course, or he jumped out of it: he keeps its speed and slows from
  // it the way he always slows, on his feet or in the air, and runs on at his full speed, not from a
  // standing start, as the dash got him going. Cut short (a hit, a fall), he's back to his
  // running speed at once, as whatever stopped him moves him next.
  endDash({ carry = false } = {}) {
    if (!this.dashing) return;
    this.dashing = false;
    this.dashMs = 0;
    this.cat.body.setAllowGravity(true);
    if (!carry) {
      this.cat.moveVelocity = this.dashDir * this.cat.topSpeed;
      return;
    }
    const blocked = this.dashDir > 0 ? this.cat.body.blocked.right : this.cat.body.blocked.left;
    this.cat.moveVelocity = blocked ? 0 : this.dashDir * DASH.speed * DASH.carry;
    this.cat.setVelocityX(this.cat.moveVelocity);
    if (this.dashDir > 0) this.cat.momentum = 1; // forwards: running speed at once
  }

  // When the level ends: no dash left going, and no rounds in the air.
  stop() {
    this.endDash();
    this.bullets.clear(true, true);
  }
}
