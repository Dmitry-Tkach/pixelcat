import Phaser from 'phaser';
import { RAY, RAY_AIMS, RAY_BLOCK, RAY_GLASS, RAY_LIFT_GEM, RAY_LOOK, rayKey, rayOrigin } from '../../data/adventure/rays.js';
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
  // solids: the scene's solid blocks, which the closed door joins.
  // spend(round): uses up a round that hit a crystal.
  // addLift(lift, image): makes a lift of a picture (AdventurePlatforms.addLift).
  constructor(scene, puzzles, { solids, spend, addLift }) {
    this.addLift = addLift;
    this.scene = scene;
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

  // One of its pictures, its pivot at (x, y).
  picture(name, x, y, depth) {
    return this.scene.add.image(x, y, rayKey(name)).setOrigin(...rayOrigin(name)).setDepth(depth);
  }

  // Something standing on the floor under its cell.
  standing(name, { col, row }, depth) {
    return this.picture(name, col * TILE + TILE / 2, (row + RAY_LOOK.standUnder) * TILE, depth);
  }

  // Two looks of one thing, asleep and awake, in the same place: only one is shown. (Two pictures, not one
  // changing: each has its own pivot.)
  static wake(asleep, awake, on) {
    asleep.setVisible(!on);
    awake.setVisible(on);
  }

  build(def) {
    const { scene } = this;
    const { depth } = RAY_LOOK;
    this.standing('lamp', def.lamp, depth.crystal);
    for (const { col, row } of def.blocks ?? []) this.picture('block', (col + RAY_BLOCK.cols / 2) * TILE, (row + RAY_BLOCK.rows) * TILE, depth.stand);
    const crystals = def.crystals.map((k) => {
      this.standing('stand', k, depth.stand);
      const x = k.col * TILE + TILE / 2, y = k.row * TILE + TILE / 2;
      const { dc, dr } = RAY_AIMS[k.aims[k.start ?? 0]];
      const [asleep, awake] = ['crystal', 'crystal-on'].map((name) => this.picture(name, x, y, depth.crystal).setRotation(Math.atan2(dr, dc)));
      AdventureRays.wake(asleep, awake, false);
      return { x, y, asleep, awake };
    });
    const lock = this.standing('lock', def.lock, depth.crystal);
    const lockOn = this.standing('lock-on', def.lock, depth.crystal).setVisible(false);
    const [left, right] = def.door.cols, [top, bottom] = def.door.rows;
    const doorX = ((left + right + 1) / 2) * TILE, floor = (bottom + 1) * TILE;
    const door = this.picture('door', doorX, floor, depth.door);
    const doorOn = this.picture('door-on', doorX, floor, depth.door).setVisible(false);
    this.picture('frame', doorX, floor, depth.frame);
    if (def.entry) this.buildEntry(def.entry);
    // What stops him is its cells, whatever size its picture is.
    const wide = (right - left + 1) * TILE, tall = (bottom - top + 1) * TILE;
    const barrier = scene.add.zone(doorX, floor - tall / 2, wide, tall);
    scene.physics.add.existing(barrier, true);
    this.solids.push(barrier);
    const lifts = (def.lifts ?? []).map((lift) => {
      const [socket, socketOn] = ['socket', 'socket-on'].map((name) => this.standing(name, lift.socket, depth.crystal));
      AdventureRays.wake(socket, socketOn, false);
      // The shine of the socket's crystal and the lift's, while they're lit.
      const glows = [0, 1].map(() => scene.add.image((lift.socket.col + 0.5) * TILE, (lift.socket.row + 0.5) * TILE, rayKey('glow')).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth.crystal + 0.01).setVisible(false));
      return { socket, socketOn, glows, log: this.addLift(lift, scene.add.image(0, 0, rayKey('lift'))) };
    });
    for (const { cols, rows } of def.glass ?? []) {
      const w = (cols[1] - cols[0] + 1) * TILE, h = (rows[1] - rows[0] + 1) * TILE;
      const pane = scene.add.tileSprite(cols[0] * TILE, rows[0] * TILE, w, h, rayKey('glass')).setOrigin(0).setDepth(depth.stand);
      ['glass-top', 'glass-bottom'].forEach((name, end) => scene.add.image((cols[0] + cols[1] + 1) / 2 * TILE, (end ? (rows[1] + 1) * TILE + RAY_GLASS.cover : rows[0] * TILE - RAY_GLASS.cover), rayKey(name)).setOrigin(0.5, end).setDepth(depth.stand + 0.01));
      scene.physics.add.existing(pane, true);
      this.solids.push(pane);
    }
    // Its light: pieces made as they're needed, breathing together; and a glow where it ends.
    const light = { glow: [], core: [], tip: scene.add.image(0, 0, 'fx-dot').setTint(RAY_LOOK.colour).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth.ray).setVisible(false) };
    const breath = { alpha: 1 };
    scene.tweens.add({ targets: breath, alpha: RAY_LOOK.pulse.from, duration: RAY_LOOK.pulse.ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return { puzzle: new RayPuzzle(def, scene.level.map, TILE), def, crystals, lifts, lock: [lock, lockOn], door, doorOn, barrier, light, breath, drawn: null, touched: false };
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
    const { dc, dr } = RAY_AIMS[made.def.crystals[i].aims[made.puzzle.crystals[i].at]];
    // The short way round, to exactly its next aim.
    const { asleep, awake } = made.crystals[i];
    const by = Phaser.Math.Angle.Wrap(Math.atan2(dr, dc) - asleep.rotation);
    scene.tweens.add({ targets: [asleep, awake], rotation: asleep.rotation + by, duration: RAY.turnMs, ease: 'Back.easeOut' });
    scene.audio.playSfx('creak');
  }

  update(ms, shots) {
    for (const made of this.puzzles) {
      this.takeShots(made, shots);
      const { lit, solved } = made.puzzle.update(ms);
      made.crystals.forEach(({ asleep, awake }, i) => AdventureRays.wake(asleep, awake, made.puzzle.lit.has(i)));
      for (const i of lit) {
        this.scene.effects.sparkle(made.crystals[i].x, made.crystals[i].y);
        if (made.touched) this.scene.audio.playSfx('pawPickup', 0.6); // not for the first light, as the level starts
      }
      made.lifts.forEach((lift, i) => this.power(lift, made.puzzle.powered === i));
      for (const { glows, log } of made.lifts) {
        if (!log.lit) continue;
        glows[1].setPosition(log.x + RAY_LIFT_GEM.x, log.y + RAY_LIFT_GEM.y);
        for (const glow of glows) glow.setAlpha(made.breath.alpha);
      }
      if (solved) this.open(made);
      this.drawLight(made);
    }
  }

  // The light comes into a lift's socket, or leaves it.
  power({ socket, socketOn, glows, log }, lit) {
    if (log.lit === lit) return;
    log.lit = lit;
    log.setTexture(rayKey(lit ? 'lift-on' : 'lift'));
    AdventureRays.wake(socket, socketOn, lit);
    for (const glow of glows) glow.setVisible(lit);
    if (!lit) return;
    this.scene.effects.sparkle(socket.x, socket.y - TILE * 1.5);
    this.scene.audio.playSfx('pawPickup', 0.8);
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

  // The lock lights, and the door lights and slides up into its frame, for good: as it rises, the part
  // that has gone up behind the frame's beam is cut off its top, so it never shows over it.
  open({ lock, door, doorOn, barrier }) {
    const { scene } = this;
    AdventureRays.wake(...lock, true);
    AdventureRays.wake(door, doorOn, true);
    scene.effects.sparkle(lock[1].x, lock[1].y - RAY_LOOK.standUnder * TILE + TILE / 2);
    scene.audio.playSfx('cheer');
    barrier.body.enable = false;
    this.slide(doorOn, 0, 1);
  }

  // A door's slab sliding between shut (0) and up in its frame (1).
  slide(slab, from, to, delay = 0) {
    const { width, height, y } = slab;
    const at = { up: from };
    const show = () => {
      const risen = at.up * height;
      slab.setY(y - risen).setCrop(0, risen, width, Math.max(0, height - risen)).setVisible(at.up < 1);
    };
    show();
    this.scene.tweens.add({ targets: at, up: to, delay, duration: RAY_LOOK.doorMs, ease: 'Sine.easeInOut', onUpdate: show, onComplete: show });
  }

  // The door he came in by: open and lit as he comes, then shut, its light gone out.
  buildEntry({ cols: [left, right], rows: [, bottom] }) {
    const { scene } = this;
    const x = ((left + right + 1) / 2) * TILE, floor = (bottom + 1) * TILE;
    const { depth } = RAY_LOOK;
    this.picture('frame', x, floor, depth.frame);
    this.slide(this.picture('door', x, floor, depth.door), 1, 0, RAY_LOOK.entryMs);
    scene.time.delayedCall(RAY_LOOK.entryMs, () => scene.audio.playSfx('creak'));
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
