import Phaser from 'phaser';
import { RAY, RAY_AIMS, RAY_LOOK } from '../../data/adventure/rays.js';
import { RAY_STAND_INS } from '../../data/adventure/rayStandIns.js';
import { TILE } from '../adventureMap.js';
import { overlaps } from './clawSwipe.js';
import { RayPuzzle } from './rayTrack.js';

// Shows a level's crystal ray puzzles (data/adventure/rays.js; their rules in rayTrack.js): the lamp,
// the crystals on their stands, the lock, its door, and the light running between them. The scene calls
// update every frame with the cat's rounds, and strike as his claws strike.
//
// The light is a few pictures of one soft line, stretched and turned, moved only while it changes:
// light on a slow computer.

const LINE_KEY = 'adventure-ray-line';
const LINE = { w: 8, h: 32 }; // the soft line's picture, stretched to the light's length and width

export class AdventureRays {
  // art: the level's pictures by name. solids: the scene's solid blocks, which the closed door joins.
  // spend(round): uses up a round that hit a crystal.
  constructor(scene, puzzles, { art, solids, spend }) {
    this.scene = scene;
    this.art = art;
    this.spend = spend;
    this.solids = solids;
    if (puzzles.length) this.makeLine();
    this.puzzles = puzzles.map((def) => this.build(def));
  }

  // A line of light, brightest along its middle, drawn once: its glow, in white, tinted as it's shown.
  makeLine() {
    if (this.scene.textures.exists(LINE_KEY)) return;
    const g = this.scene.make.graphics({ add: false });
    const half = LINE.h / 2;
    for (let i = half; i > 0; i--) g.fillStyle(0xffffff, 0.08).fillRect(0, half - i, LINE.w, i * 2);
    g.generateTexture(LINE_KEY, LINE.w, LINE.h);
    g.destroy();
  }

  // The world's own picture, or its stand-in, drawn once from its shapes (data/adventure/rayStandIns.js).
  texture(name) {
    const { textures } = this.scene;
    if (textures.exists(this.art(name))) return this.art(name);
    const key = `adventure-${name}-stand-in`;
    if (textures.exists(key)) return key;
    const { size: [w, h], shapes } = RAY_STAND_INS[name];
    const g = this.scene.make.graphics({ add: false });
    for (const { points, circle, fill } of shapes) {
      g.fillStyle(fill, 1);
      if (circle) g.fillCircle(...circle);
      else g.fillPoints(points.map(([x, y]) => ({ x, y })), true);
    }
    g.generateTexture(key, w, h);
    g.destroy();
    return key;
  }

  // Something standing on the floor under its cell.
  standing(name, { col, row }, depth) {
    return this.scene.add.image(col * TILE + TILE / 2, (row + RAY_LOOK.standUnder) * TILE, this.texture(name)).setOrigin(0.5, 1).setDepth(depth);
  }

  build(def) {
    const { scene } = this;
    const { depth } = RAY_LOOK;
    this.standing('ray-lamp', def.lamp, depth.crystal);
    const crystals = def.crystals.map((k) => {
      this.standing('ray-stand', k, depth.stand);
      const { dc, dr } = RAY_AIMS[k.aims[k.start ?? 0]];
      return scene.add.image(k.col * TILE + TILE / 2, k.row * TILE + TILE / 2, this.texture('ray-crystal'))
        .setDepth(depth.crystal).setRotation(Math.atan2(dr, dc));
    });
    const lock = this.standing('ray-lock', def.lock, depth.crystal);
    const [top, bottom] = def.door.rows;
    const doorX = def.door.col * TILE + TILE / 2;
    const door = scene.add.image(doorX, (bottom + 1) * TILE, this.texture('ray-door')).setOrigin(0.5, 1).setDepth(depth.door);
    // What stops him is its cells, whatever size its picture is.
    const doorTall = (bottom - top + 1) * TILE;
    const barrier = scene.add.zone(doorX, top * TILE + doorTall / 2, TILE, doorTall);
    scene.physics.add.existing(barrier, true);
    this.solids.push(barrier);
    // Its light: pieces made as they're needed, breathing together; and a glow where it ends.
    const light = { glow: [], core: [], tip: scene.add.image(0, 0, 'fx-dot').setTint(RAY_LOOK.colour).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth.ray).setVisible(false) };
    const breath = { alpha: 1 };
    scene.tweens.add({ targets: breath, alpha: RAY_LOOK.pulse.from, duration: RAY_LOOK.pulse.ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return { puzzle: new RayPuzzle(def, scene.level.map, TILE), def, crystals, lock, door, barrier, light, breath, drawn: null, touched: false };
  }

  /** His claws strike an area ({ left, right, top, bottom }): any crystal in it turns. Whether one was there. */
  strike(area) {
    let struck = false;
    for (const made of this.puzzles) {
      made.crystals.forEach((image, i) => {
        if (!overlaps(area, { left: image.x - RAY.hit, right: image.x + RAY.hit, top: image.y - RAY.hit, bottom: image.y + RAY.hit })) return;
        struck = true;
        this.turn(made, i);
      });
    }
    return struck;
  }

  turn(made, i, options) {
    if (!made.puzzle.hit(i, options)) return;
    const { scene } = this;
    made.touched = true;
    const image = made.crystals[i];
    const { dc, dr } = RAY_AIMS[made.def.crystals[i].aims[made.puzzle.crystals[i].at]];
    // The short way round, to exactly its next aim.
    const by = Phaser.Math.Angle.Wrap(Math.atan2(dr, dc) - image.rotation);
    scene.tweens.add({ targets: image, rotation: image.rotation + by, duration: RAY.turnMs, ease: 'Back.easeOut' });
    scene.audio.playSfx('creak');
  }

  update(ms, shots) {
    for (const made of this.puzzles) {
      this.takeShots(made, shots);
      const { lit, solved } = made.puzzle.update(ms);
      made.crystals.forEach((image, i) => image.setTexture(this.texture(made.puzzle.lit.has(i) ? 'ray-crystal-on' : 'ray-crystal')));
      for (const i of lit) {
        this.scene.effects.sparkle(made.crystals[i].x, made.crystals[i].y);
        if (made.touched) this.scene.audio.playSfx('pawPickup', 0.6); // not for the first light, as the level starts
      }
      if (solved) this.open(made);
      this.drawLight(made);
    }
  }

  takeShots(made, shots) {
    for (const shot of shots.slice()) {
      if (!shot.active) continue;
      const i = made.crystals.findIndex((k) => Math.abs(shot.x - k.x) <= RAY.hit && Math.abs(shot.y - k.y) <= RAY.hit);
      if (i < 0) continue;
      this.spend(shot);
      this.turn(made, i, { round: true });
    }
  }

  // The lock lights, and the door slides up behind the ground over it, for good.
  open({ lock, door, barrier }) {
    const { scene } = this;
    lock.setTexture(this.texture('ray-lock-on'));
    door.setTexture(this.texture('ray-door-on'));
    scene.effects.sparkle(lock.x, lock.y - lock.displayHeight / 2);
    scene.audio.playSfx('cheer');
    barrier.body.enable = false;
    scene.tweens.add({ targets: door, y: door.y - door.displayHeight, duration: RAY_LOOK.doorMs, ease: 'Sine.easeInOut', onComplete: () => door.setVisible(false) });
  }

  // The light along its track, placed again only when it has moved.
  drawLight(made) {
    const { puzzle, light, breath } = made;
    for (const glow of light.glow) glow.setAlpha(breath.alpha);
    if (made.drawn && made.drawn.track === puzzle.track && made.drawn.shown === puzzle.shown) return;
    made.drawn = { track: puzzle.track, shown: puzzle.shown };
    const pieces = puzzle.pieces();
    this.place(light.glow, pieces, RAY_LOOK.width.glow, RAY_LOOK.colour);
    this.place(light.core, pieces, RAY_LOOK.width.core, RAY_LOOK.core);
    const last = pieces.at(-1);
    light.tip.setVisible(Boolean(last));
    if (last) light.tip.setPosition(last.x + Math.cos(last.angle) * last.length, last.y + Math.sin(last.angle) * last.length);
  }

  place(images, pieces, width, tint) {
    while (images.length < pieces.length) {
      images.push(this.scene.add.image(0, 0, LINE_KEY).setOrigin(0, 0.5).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(RAY_LOOK.depth.ray));
    }
    images.forEach((image, i) => {
      const piece = pieces[i];
      image.setVisible(Boolean(piece));
      if (piece) image.setPosition(piece.x, piece.y).setRotation(piece.angle).setDisplaySize(piece.length, width);
    });
  }
}
