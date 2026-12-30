import Phaser from 'phaser';
import { GOLEM, GOLEM_ART, GOLEM_KEY, MIRROR_ART, ROOF_FALL, SHARDS, golemAnim, mirrorKey, shardName } from '../../data/adventure/golem.js';
import { RAY_MIRROR } from '../../data/adventure/rays.js';
import { TILE } from '../adventureMap.js';
import { overlaps } from './clawSwipe.js';
import { golemFor } from './golemBrain.js';
import { stopsRay } from './rayTrack.js';

// Shows the Stone Golem (data/adventure/golem.js; how he behaves is golemBrain.js), and breaks the ray puzzle's dark mirrors as
// he goes through them. The scene calls update every frame, and strike as Pix's claws strike.

const SOUNDS = { crack: 'islandCrack', glass: 'shatter', wake: 'stoneRoar', ready: 'guardianRoar', slam: 'stoneSlam', wall: 'stoneSlam', falls: 'stoneArmBreak', roof: 'islandCrack', rock: 'stoneRock', tough: 'bump' };
const GLASS_TINT = 0x7a5ae0; // him, behind the dark glass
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
    this.shards = [];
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
    const { brain, sprite } = this;
    if (brain.state === 'gone') return;
    if (this.rays.solved(this.def.puzzle)) for (const event of brain.finish()) this.show(event);
    for (const event of brain.update(ms, { x: cat.body.center.x, up: this.floor - cat.body.bottom })) {
      this.show(event);
      if (event.quake) this.shakeRoof(cat.body.center.x);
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
      if (image.y < this.floor - 8) return true;
      image.setY(this.floor - 8);
      this.scene.tweens.add({ targets: image, alpha: 0, delay: SHARDS.lieMs, duration: SHARDS.fadeMs, onComplete: () => image.destroy() });
      return false;
    });
  }

  // A crystal comes loose from the roof over x: grit trickles down, and then it falls, onto the first floor under it.
  shakeRoof(x) {
    const { scene } = this;
    const { map } = scene.level, stops = stopsRay(map), col = Math.floor(x / TILE);
    let top = 0;
    while (stops(col, top)) top += 1;
    let floor = top;
    while (floor < map.length && !stops(col, floor)) floor += 1;
    const image = scene.add.image(x, top * TILE, scene.art(ROOF_FALL.picture)).setOrigin(0.5, 0).setDepth(ROOF_FALL.depth);
    scene.audio.playSfx(SOUNDS.roof);
    scene.effects.dust(x, top * TILE + 20, 8);
    this.falling.push({ image, x, waitMs: ROOF_FALL.warnMs, speed: 0, floor: floor * TILE });
  }

  dropCrystals(ms, cat) {
    const { scene } = this;
    this.falling = this.falling.filter((crystal) => {
      const { image, x, floor } = crystal;
      if (crystal.waitMs > 0) {
        crystal.waitMs -= ms;
        image.setX(x + Phaser.Math.FloatBetween(-2, 2));
        return true;
      }
      crystal.speed += (ROOF_FALL.gravity * ms) / 1000;
      image.setPosition(x, image.y + (crystal.speed * ms) / 1000);
      const { half } = ROOF_FALL;
      const { left, right, top, bottom } = cat.body;
      const hits = overlaps({ left: x - half, right: x + half, top: image.y, bottom: image.y + 2 * half }, { left, right, top, bottom });
      if (hits) this.hurt(x);
      if (!hits && image.y + 2 * half < floor) return true;
      scene.effects.impact(x, image.y + half, 1);
      scene.audio.playSfx(SOUNDS.rock);
      image.destroy();
      return false;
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
