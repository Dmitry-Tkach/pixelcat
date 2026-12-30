import Phaser from 'phaser';
import { GOLEM, GOLEM_ART, GOLEM_KEY, MIRROR_ART, ROOF_FALL, SHARDS, golemAnim, mirrorKey, roofKey, roofPieces, shardName } from '../../data/adventure/golem.js';
import { RAY_MIRROR } from '../../data/adventure/rays.js';
import { TILE } from '../adventureMap.js';
import { overlaps } from './clawSwipe.js';
import { AdventureGolemGlimpse } from './AdventureGolemGlimpse.js';
import { golemFor } from './golemBrain.js';
import { stopsRay } from './rayTrack.js';

// Shows the Stone Golem (data/adventure/golem.js; how he behaves is golemBrain.js), and breaks the ray puzzle's dark mirrors as
// he goes through them. The scene calls update every frame, and strike as Pix's claws strike.

const SOUNDS = { crack: 'islandCrack', glass: 'shatter', wake: 'stoneRoar', ready: 'guardianRoar', slam: 'stoneSlam', wall: 'stoneSlam', falls: 'stoneArmBreak', roof: 'islandCrack', tough: 'bump' };
const GLASS_TINT = 0x7a5ae0; // him, behind the dark glass
const WAKES_UP_TO = 4 * TILE; // Pix's feet at most this far from his floor for him to wake: not from another floor of the level
const STARS = { count: 3, rx: 46, ry: 11, up: 205, scale: 0.42, turnsPerSecond: 1.1 }; // round his head as he's dizzy

export class AdventureGolem {
  // def: the level's golem. rays: the level's ray puzzles as shown (AdventureRays). hurt(fromX): hurts Pix.
  // No message explains him: his breaking out of his mirror shows it (the owner's choice: messages in play distract).
  constructor(scene, def, { rays, hurt }) {
    Object.assign(this, { scene, def, rays, hurt });
    const { mirrors } = scene.level.rays[def.puzzle];
    this.brain = golemFor(GOLEM, def, mirrors, TILE, RAY_MIRROR.cols);
    this.floor = (mirrors[def.mirror].row + 1) * TILE;
    this.makeAnims();
    const { w, h, feet } = GOLEM_ART.frame;
    this.sprite = scene.add.sprite(this.brain.x, this.floor, GOLEM_KEY, 'stand-0').setOrigin(0.5, feet / h);
    this.stars = Array.from({ length: STARS.count }, () => scene.add.image(0, 0, 'star').setScale(STARS.scale).setDepth(GOLEM.depth.him + 0.01).setVisible(false));
    this.stops = stopsRay(scene.level.map);
    this.glimpse = def.glimpse ? new AdventureGolemGlimpse(scene, def.glimpse) : null; // seen once before his room
    this.shards = []; // pieces of glass and crystal, flying
    this.falling = []; // crystals coming down from the roof
    // In his mirror: only what the glass's opening shows of him, dark, his feet on its foot.
    const { glass, foot } = MIRROR_ART;
    const wide = w * GOLEM_ART.scale, line = feet * GOLEM_ART.scale;
    this.sprite.setY(this.floor - foot).setDepth(GOLEM.depth.behindGlass).setTint(GLASS_TINT).setAlpha(0.55).setCrop((wide - glass.w) / 2, line - glass.h, glass.w, glass.h);
    this.play('stand');
  }

  makeAnims() {
    const { anims } = this.scene;
    for (const [name, { frames, fps, loop }] of Object.entries(GOLEM_ART.anims)) {
      if (anims.exists(golemAnim(name))) continue;
      anims.create({ key: golemAnim(name), frames: frames.map((_, i) => ({ key: GOLEM_KEY, frame: `${name}-${i}` })), frameRate: fps, repeat: loop ? -1 : 0 });
    }
  }

  play(name) {
    this.sprite.play(golemAnim(name), true);
  }

  update(ms, cat) {
    this.flyShards(ms);
    this.dropCrystals(ms, cat);
    this.glimpse?.update(ms, cat);
    const { brain, sprite } = this;
    if (brain.state === 'gone' || (brain.state === 'hidden' && Math.abs(this.floor - cat.body.bottom) > WAKES_UP_TO)) return;
    if (this.rays.solved(this.def.puzzle)) for (const event of brain.finish()) this.show(event);
    for (const event of brain.update(ms, { x: cat.body.center.x, up: this.floor - cat.body.bottom })) {
      this.show(event);
      if (event.quake && this.inRoom(cat.body.center.x)) this.shakeRoof(cat.body.center.x);
    }
    if (brain.state === 'gone') return;
    sprite.setX(brain.x + (brain.state === 'cracking' ? Phaser.Math.FloatBetween(-2, 2) : 0)).setFlipX(brain.facing > 0); // he's drawn looking left
    this.play(this.look());
    this.turnStars(ms);
    const danger = brain.hurts(this.floor);
    const { left, right, top, bottom } = cat.body;
    if (danger && overlaps(danger, { left, right, top, bottom })) this.hurt(brain.x);
  }

  // The animation for what he's doing.
  look() {
    const { state, moving } = this.brain;
    if (state === 'walk') return moving ? 'walk' : 'stand';
    if (state === 'burst') return 'punch';
    return ['hidden', 'cracking'].includes(state) ? 'stand' : state;
  }

  show(event) {
    const { scene, brain, sprite } = this;
    const { audio, effects } = scene;
    const shake = (ms, much) => scene.cameras.main.shake(ms, much);
    if (event.crack !== undefined) {
      this.rays.crackMirror(this.def.puzzle, event.crack);
      audio.playSfx(SOUNDS.crack);
    }
    if (event.breaks !== undefined) {
      this.breakMirror(event.breaks);
      shake(260, 0.008);
      if (event.breaks === this.def.mirror) this.comeOut();
      else audio.playSfx(SOUNDS.slam);
    }
    if (event.wall) {
      shake(220, 0.006);
      audio.playSfx(SOUNDS.wall);
      effects.impact(brain.x + brain.facing * GOLEM.body.half, this.floor - 60, 1.4);
    }
    if (event.ready) {
      audio.playSfx(SOUNDS.ready, 0.7);
      effects.dust(brain.x - brain.facing * 40, this.floor, 8);
    }
    if (event.charge) effects.dust(brain.x - brain.facing * 50, this.floor, 12);
    if (event.slam) {
      shake(140, 0.005);
      audio.playSfx(SOUNDS.slam);
      effects.dust(brain.x + brain.facing * 70, this.floor, 10);
    }
    if (event.falls) {
      audio.playSfx(SOUNDS.falls);
      shake(300, 0.006);
      effects.dust(brain.x, this.floor, 16);
      scene.tweens.add({ targets: sprite, alpha: 0, delay: GOLEM.fallMs + GOLEM.pileMs - 500, duration: 480 });
    }
    if (event.gone) sprite.setVisible(false);
  }

  // Out of his mirror, onto the floor, in full.
  comeOut() {
    this.sprite.setCrop().clearTint().setAlpha(1).setY(this.floor).setDepth(GOLEM.depth.him);
    this.scene.audio.playSfx(SOUNDS.wake);
  }

  // The mirror breaks, for good, and its glass flies off, mostly the way he's going.
  breakMirror(i) {
    const { scene, brain } = this;
    this.rays.breakMirror(this.def.puzzle, i);
    scene.audio.playSfx(SOUNDS.glass);
    const { x } = brain.mirrors[i];
    const { glass, foot, shards } = MIRROR_ART;
    const between = Phaser.Math.FloatBetween;
    for (let n = 0; n < shards; n++) {
      const image = scene.add.image(x + between(-0.4, 0.4) * glass.w, this.floor - foot - (0.15 + (0.7 * n) / shards) * glass.h, mirrorKey(shardName(n))).setDepth(SHARDS.depth);
      this.shards.push({ image, vx: between(...SHARDS.out) * (n % 4 === 3 ? -brain.facing : brain.facing), vy: -between(...SHARDS.up), turn: between(-SHARDS.turn, SHARDS.turn) });
    }
  }

  flyShards(ms) {
    if (!this.shards.length) return;
    const dt = ms / 1000;
    this.shards = this.shards.filter((shard) => {
      const { image } = shard;
      shard.vy += SHARDS.gravity * dt;
      image.setPosition(image.x + shard.vx * dt, image.y + shard.vy * dt);
      image.rotation += shard.turn * dt;
      const floor = this.floorUnder(image.x, image.y);
      if (image.y < floor - 8) return true;
      image.setY(floor - 8);
      this.scene.tweens.add({ targets: image, alpha: 0, delay: SHARDS.lieMs, duration: SHARDS.fadeMs, onComplete: () => image.destroy() });
      return false;
    });
  }

  // The top (px) of the first ground or island at or under a place.
  floorUnder(x, y) {
    const { map } = this.scene.level, col = Math.floor(x / TILE);
    let row = Math.floor(y / TILE);
    while (row < map.length && !this.stops(col, row)) row += 1;
    return row * TILE;
  }

  // Whether a place (px) is between his room's ends.
  inRoom(x) {
    const { cols: [from, to] } = this.def;
    return x >= from * TILE && x < (to + 1) * TILE;
  }

  // A crystal comes loose from the roof over x: it slides out of the rock, shining, shakes harder and harder, and then it
  // falls, onto the first floor under it.
  shakeRoof(x) {
    const { scene } = this;
    const col = Math.floor(x / TILE);
    let row = this.def.top ?? 0; // his room's own roof, not that of a floor over it
    while (this.stops(col, row)) row += 1;
    const roof = row * TILE;
    // Placed by its tip, still up inside the rock.
    const picture = (name) => scene.add.image(x, roof, roofKey(name)).setOrigin(0.5, 1);
    const glow = picture('crystal-glow').setBlendMode(Phaser.BlendModes.ADD);
    const image = picture('crystal'), shine = picture('crystal').setBlendMode(Phaser.BlendModes.ADD);
    for (const part of [glow, image, shine]) part.setDepth(ROOF_FALL.depths.rock);
    scene.audio.playSfx(SOUNDS.roof);
    scene.effects.dust(x, roof + 6, 8);
    this.falling.push({ image, glow, shine, x, roof, shownMs: 0, speed: 0, floor: this.floorUnder(x, roof) });
  }

  dropCrystals(ms, cat) {
    const { scene } = this;
    this.falling = this.falling.filter((crystal) => {
      const { image, glow, shine, x, roof, floor } = crystal;
      const { warnMs, outMs, root, half, tall, depths, shake } = ROOF_FALL;
      const parts = [glow, image, shine];
      const light = () => { // round it and over it, pulsing
        const { reach, from, to, shine: most, pulseMs } = ROOF_FALL.glow;
        const pulse = 0.5 - Math.cos((crystal.shownMs / pulseMs) * Math.PI * 2) / 2;
        glow.setPosition(image.x, image.y + reach).setAlpha(from + (to - from) * pulse);
        shine.setPosition(image.x, image.y).setAlpha(most * pulse);
      };
      crystal.shownMs += ms;
      if (crystal.shownMs < warnMs) {
        const sway = shake[0] + (shake[1] - shake[0]) * (crystal.shownMs / warnMs) ** 2;
        const out = Phaser.Math.Easing.Quadratic.Out(Math.min(1, crystal.shownMs / outMs));
        image.setPosition(x + Phaser.Math.FloatBetween(-sway, sway), roof + out * (image.height - root));
        light();
        return true;
      }
      for (const part of parts) part.setDepth(depths.falling);
      crystal.speed += (ROOF_FALL.gravity * ms) / 1000;
      image.setPosition(x, image.y + (crystal.speed * ms) / 1000);
      light();
      const { left, right, top, bottom } = cat.body;
      const hits = overlaps({ left: x - half, right: x + half, top: image.y - tall, bottom: image.y }, { left, right, top, bottom });
      if (hits) this.hurt(x);
      if (!hits && image.y < floor) return true;
      this.shatterCrystal(x, Math.min(image.y, floor), image.height);
      for (const part of parts) part.destroy();
      return false;
    });
  }

  // It breaks where its tip hit: its pieces fly off from where they were in it.
  shatterCrystal(x, tip, height) {
    const { scene } = this;
    const between = Phaser.Math.FloatBetween, names = roofPieces();
    scene.effects.impact(x, tip - 10, 0.8);
    scene.audio.playSfx(SOUNDS.glass, 0.6);
    names.forEach((name, n) => {
      const image = scene.add.image(x, tip - height * (1 - (n + 0.5) / names.length), roofKey(name)).setDepth(SHARDS.depth);
      this.shards.push({ image, vx: (n % 2 ? -1 : 1) * between(60, 200), vy: -between(...SHARDS.up) * 0.7, turn: between(-SHARDS.turn, SHARDS.turn) });
    });
  }

  turnStars() {
    const { brain, stars } = this;
    const dizzy = brain.state === 'dizzy';
    stars.forEach((star, i) => {
      star.setVisible(dizzy);
      if (!dizzy) return;
      const a = ((brain.ms / 1000) * STARS.turnsPerSecond + i / stars.length) * Math.PI * 2;
      star.setPosition(brain.x + brain.facing * 28 + Math.cos(a) * STARS.rx, this.floor - STARS.up + Math.sin(a) * STARS.ry);
    });
  }

  /** Pix's claws strike an area: they only ring off him. Whether he was there. */
  strike(area) {
    const { brain, floor } = this;
    if (['hidden', 'cracking', 'fall', 'gone'].includes(brain.state)) return false;
    const { half, height } = GOLEM.body;
    if (!overlaps(area, { left: brain.x - half, right: brain.x + half, top: floor - height, bottom: floor })) return false;
    this.scene.audio.playSfx(SOUNDS.tough);
    return true;
  }
}
