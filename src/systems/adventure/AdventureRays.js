import Phaser from 'phaser';
import { RAY, RAY_AIMS, RAY_BLOCK, RAY_GLASS, RAY_HATCH, RAY_LIFT_GEM, RAY_LIFT_WIDTH, RAY_LOOK, RAY_MIRROR, rayKey, rayOrigin } from '../../data/adventure/rays.js';
import { MIRROR_ART, mirrorKey } from '../../data/adventure/golem.js';
import { TILE } from '../adventureMap.js';
import { overlaps } from './clawSwipe.js';
import { RayPuzzle, rayLocks } from './rayTrack.js';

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
      const [asleep, awake] = (k.split ? ['split', 'split-on'] : ['crystal', 'crystal-on']).map((name) => this.picture(name, x, y, depth.crystal).setRotation(Math.atan2(dr, dc)));
      AdventureRays.wake(asleep, awake, false);
      return { x, y, asleep, awake };
    });
    const locks = rayLocks(def).map((place) => {
      const [asleep, awake] = ['lock', 'lock-on'].map((name) => this.standing(name, place, depth.crystal));
      AdventureRays.wake(asleep, awake, false);
      return { asleep, awake, lit: false };
    });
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
      const image = scene.add.image(0, 0, rayKey('lift'));
      return { cup: this.cup(lift.socket), glow: this.glow(0, 0), log: this.addLift(lift, image), hatch: lift.hatch ? this.buildHatch(lift) : null };
    });
    for (const { cols, rows } of def.glass ?? []) {
      const w = (cols[1] - cols[0] + 1) * TILE, h = (rows[1] - rows[0] + 1) * TILE;
      const pane = scene.add.tileSprite(cols[0] * TILE, rows[0] * TILE, w, h, rayKey('glass')).setOrigin(0).setDepth(depth.stand);
      ['glass-top', 'glass-bottom'].forEach((name, end) => scene.add.image((cols[0] + cols[1] + 1) / 2 * TILE, (end ? (rows[1] + 1) * TILE + RAY_GLASS.cover : rows[0] * TILE - RAY_GLASS.cover), rayKey(name)).setOrigin(0.5, end).setDepth(depth.stand + 0.01));
      scene.physics.add.existing(pane, true);
      this.solids.push(pane);
    }
    const mirrors = (def.mirrors ?? []).map(({ col, row }) => scene.add.image((col + RAY_MIRROR.cols / 2) * TILE, (row + 1) * TILE, mirrorKey(MIRROR_ART.looks[0])).setOrigin(0.5, 1).setDepth(depth.mirror));
    // Its light: pieces made as they're needed, breathing together; and a glow at each end.
    const light = { glow: [], core: [], tips: [] };
    const breath = { alpha: 1 };
    scene.tweens.add({ targets: breath, alpha: RAY_LOOK.pulse.from, duration: RAY_LOOK.pulse.ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return { puzzle: new RayPuzzle(def, scene.level.map, TILE), def, crystals, lifts, locks, mirrors, door, doorOn, barrier, light, breath, drawn: null, touched: false };
  }

  // Dark mirror i of a puzzle (by number) cracks; or breaks: only its frame's left, and the light goes on in front of it.
  crackMirror(puzzle, i) {
    this.puzzles[puzzle].mirrors[i].setTexture(mirrorKey('cracked'));
  }

  /** Whether a puzzle's door is open. */
  solved(puzzle) {
    return this.puzzles[puzzle].puzzle.solved;
  }

  breakMirror(puzzle, i) {
    const made = this.puzzles[puzzle];
    made.mirrors[i].setTexture(mirrorKey('broken')).setDepth(RAY_LOOK.depth.mirrorBroken);
    made.touched = true; // its light is heard from now on
    made.puzzle.breakMirror(i);
  }

  // The shine of a lit crystal, unlit to start.
  glow(x, y) {
    return this.scene.add.image(x, y, rayKey('glow')).setBlendMode(Phaser.BlendModes.ADD).setDepth(RAY_LOOK.depth.crystal + 0.01).setVisible(false);
  }

  // A cup the light works something from, standing on its floor, or hanging from the roof.
  cup({ col, row }, hangs = false) {
    const x = (col + 0.5) * TILE, y = (row + 0.5) * TILE;
    const foot = (RAY_LOOK.standUnder - 0.5) * TILE; // from its light to the floor it's on
    const [asleep, awake] = ['socket', 'socket-on'].map((name) => this.picture(name, x, y + (hangs ? -foot : foot), RAY_LOOK.depth.crystal).setAngle(hangs ? 180 : 0));
    AdventureRays.wake(asleep, awake, false);
    return { x, y, asleep, awake, glow: this.glow(x, y), lit: false };
  }

  // A cup's light comes or goes. heard: not for the first light, as the level starts. Whether that's a change.
  lightCup(cup, lit, heard) {
    if (cup.lit === lit) return false;
    cup.lit = lit;
    AdventureRays.wake(cup.asleep, cup.awake, lit);
    cup.glow.setVisible(lit);
    if (lit) {
      this.scene.effects.sparkle(cup.x, cup.y);
      if (heard) this.scene.audio.playSfx('pawPickup', 0.8);
    }
    return true;
  }

  // A lift's hatch: a pane of glass lying across its way, level with the ledge, held by an end at each side; and its cup.
  // It's a floor, and a roof, while it's shut.
  buildHatch({ col, width = RAY_LIFT_WIDTH, hatch: { row, socket } }) {
    const { scene } = this;
    const { scale } = RAY_HATCH, { glass } = RAY_GLASS.art;
    const left = col * TILE, right = (col + width) * TILE, thick = glass.w * scale, y = row * TILE + thick / 2, cover = RAY_GLASS.cover * scale;
    // Turned on its side, a picture's top is at the left: the glass is cut off from the right as it slides in there.
    const lying = (name, x, end, over) => scene.add.image(x, y, rayKey(name)).setOrigin(0.5, end).setScale(scale).setAngle(-90).setDepth(RAY_LOOK.depth.stand + over);
    const pane = lying('glass', left, 0, 0);
    lying('glass-top', left - cover, 0, 0.01);
    lying('glass-bottom', right + cover, 1, 0.01);
    const barrier = scene.add.zone((left + right) / 2, y, right - left, thick);
    scene.physics.add.existing(barrier, true);
    this.solids.push(barrier);
    return { cup: this.cup(socket, true), pane, barrier, slid: { open: 0 } };
  }

  // Its glass slides open as its cup lights, and shut as it goes out.
  workHatch(hatch, lit, heard) {
    if (!this.lightCup(hatch.cup, lit, heard)) return;
    const { pane, barrier, slid } = hatch;
    barrier.body.enable = !lit;
    if (heard) this.scene.audio.playSfx('creak');
    this.scene.tweens.killTweensOf(slid);
    this.scene.tweens.add({ targets: slid, open: lit ? 1 : 0, duration: RAY_HATCH.openMs, ease: 'Sine.easeInOut', onUpdate: () => pane.setCrop(0, 0, pane.width, pane.height * (1 - slid.open)) });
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
      const { working, lifting } = made.puzzle;
      made.locks.forEach((lock, i) => this.lightLock(lock, working.lock.has(i)));
      made.lifts.forEach((lift, i) => {
        if (lift.hatch) this.workHatch(lift.hatch, working.hatch.has(i), made.touched);
        this.power(lift, working.lift.has(i), lifting.has(i), made.touched);
        const { cup, glow, log, hatch } = lift;
        glow.setPosition(log.x + RAY_LIFT_GEM.x, log.y + RAY_LIFT_GEM.y);
        for (const shine of [glow, cup.glow, hatch?.cup.glow]) shine?.setAlpha(made.breath.alpha);
      });
      if (solved) this.open(made);
      this.drawLight(made);
    }
  }

  // The light comes into a lift's socket, or leaves it. goes: whether it takes him up: lit, its hatch open.
  power({ cup, glow, log }, lit, goes, heard) {
    log.lit = goes;
    if (!this.lightCup(cup, lit, heard)) return;
    log.setTexture(rayKey(lit ? 'lift-on' : 'lift'));
    glow.setVisible(lit);
  }

  // The light comes into a lock, or leaves it.
  lightLock(lock, lit) {
    if (lock.lit === lit) return;
    lock.lit = lit;
    AdventureRays.wake(lock.asleep, lock.awake, lit);
    if (!lit) return;
    this.scene.effects.sparkle(lock.awake.x, lock.awake.y - RAY_LOOK.standUnder * TILE + TILE / 2);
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

  // The locks are all lit: the door lights and slides up into its frame, for good: as it rises, the part
  // that has gone up behind the frame's beam is cut off its top, so it never shows over it.
  open({ door, doorOn, barrier }) {
    const { scene } = this;
    AdventureRays.wake(door, doorOn, true);
    scene.effects.sparkle(door.x, door.y - TILE * 1.5);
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
    if (made.drawn === puzzle.moved) return;
    made.drawn = puzzle.moved;
    const pieces = puzzle.pieces();
    this.place(light.glow, pieces, RAY_LOOK.width.glow, RAY_LOOK.colour);
    this.place(light.core, pieces, RAY_LOOK.width.core, RAY_LOOK.core);
    const tips = pieces.filter(({ tip }) => tip);
    while (light.tips.length < tips.length) light.tips.push(this.scene.add.image(0, 0, 'fx-dot').setTint(RAY_LOOK.colour).setBlendMode(Phaser.BlendModes.ADD).setDepth(RAY_LOOK.depth.ray));
    light.tips.forEach((image, i) => {
      const end = tips[i];
      image.setVisible(Boolean(end));
      if (end) image.setPosition(end.x + Math.cos(end.angle) * end.length, end.y + Math.sin(end.angle) * end.length);
    });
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
