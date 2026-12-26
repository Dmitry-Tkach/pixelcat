import { SWING } from '../../data/adventure/swings.js';
import { ROPE } from '../../data/adventure/ropes.js';
import { ROPE_GRIP } from '../../data/adventure/heroes.js';
import { animKey } from '../../data/characters.js';
import { TILE } from '../adventureMap.js';
import { drawKnot, makeBraid } from './AdventureRopes.js';
import { swungCentre } from './ropes.js';
import { catchBody, holdAlong, jumpOff, nearestOn, pointOn, ropeVelocity, swingAt, swingOf } from './swings.js';

// The level's swinging ropes (data/adventure/swings.js; their rules in swings.js): each hangs from a
// beam and swings by itself, left to right and back. Pix catches one as his paws touch it in a jump or
// a fall, slides down near its end, and swings with it, his body hanging along the rope; Jump throws
// him off with the rope's speed added, Down drops him. The scene reaches it through AdventureGrips,
// with the zip lines: update every frame, hop() on Jump, drop() on Down, release() when he's hurt.
//
// Each rope is one picture (the zip line's braid), turned about its beam: nothing is redrawn as it
// swings, which keeps it light on a slow computer.

const FACE_TURN_SPEED = 60; // px a second: swinging faster than this, he faces the way he swings

export class AdventureSwings {
  constructor(scene, cat, defs) {
    this.scene = scene;
    this.cat = cat;
    this.time = 0; // ms since the level started: where each rope is in its swing
    this.on = null; // the rope he hangs from, or null
    this.along = 0; // how far down it his paws are (px)
    this.left = null; // the rope he's just left: not caught again until his paws are clear of it
    this.grabMs = 0;
    this.lastGrip = null;
    this.swings = defs.map((def) => this.build(def));
  }

  get hanging() {
    return this.on !== null;
  }

  // Its beam (a stub of wood, drawn), its rope (the braid, turned about the beam) and a knot at its end.
  build(def) {
    const { scene } = this;
    const s = swingOf(def, TILE);
    const { beam } = SWING;
    const wood = scene.add.graphics().setDepth(SWING.depth + 0.02);
    const left = s.x - beam.w / 2, top = s.y - beam.h;
    wood.fillStyle(beam.bark).fillRoundedRect(left - 2, top - 2, beam.w + 4, beam.h + 4, 8);
    wood.fillStyle(beam.wood).fillRoundedRect(left, top, beam.w, beam.h, 6);
    wood.fillStyle(beam.rings).fillEllipse(left + 8, s.y - beam.h / 2, 10, beam.h - 6);
    wood.fillStyle(beam.bark).fillEllipse(left + 8, s.y - beam.h / 2, 4, beam.h / 3);
    drawKnot(wood, s.x, s.y - 2);
    const key = `adventure-swing-rope-${s.length}`;
    if (!scene.textures.exists(key)) makeBraid(scene, key, s.length);
    const rope = scene.add.image(s.x, s.y, key).setOrigin(0, 0.5).setDepth(SWING.depth);
    const knot = scene.add.graphics().setDepth(SWING.depth + 0.01);
    drawKnot(knot, 0, 0);
    knot.setScale(SWING.endKnot / 9);
    return { ...s, rope, knot, angle: 0, turn: 0 };
  }

  // Where his paws are: the middle of him across, his frame's grip row down.
  grip() {
    const { cat } = this;
    return { x: cat.body.center.x, y: cat.y + (ROPE_GRIP - cat.height / 2) * cat.scaleY };
  }

  // Every frame. canGrab: whether he may catch a rope now (in the air, not holding on to anything).
  // still: whether he's held still for a moment (a camera shot): the ropes swing on, and he with them.
  update(ms, { canGrab }) {
    this.time += ms;
    for (const s of this.swings) this.swingRope(s);
    const grip = this.grip();
    if (this.on) this.hold(ms);
    else if (canGrab && this.lastGrip) this.tryCatch(this.lastGrip, grip);
    if (this.left && nearestOn(this.left, this.left.angle, grip).off > SWING.leaveBand) this.left = null;
    this.lastGrip = this.on ? null : grip;
  }

  // Where the rope is in its swing now: its picture turned to it, its end's knot moved with it. Where
  // it was a frame ago is kept, to see his paws cross it.
  swingRope(s) {
    s.before = s.angle;
    Object.assign(s, swingAt(s, this.time));
    s.rope.setRotation(Math.PI / 2 - s.angle);
    const end = pointOn(s, s.angle, s.length);
    s.knot.setPosition(end.x, end.y);
  }

  // His upper body crossed a rope since the last frame (both moving: however fast he dashes, or the
  // frames come), or touches it now: he catches it.
  tryCatch(from, to) {
    const reach = SWING.hangDepth * SWING.catchReach;
    for (const s of this.swings) {
      if (s === this.left) continue;
      const along = catchBody(s, s.before, from, s.angle, to, reach);
      if (along !== null) { this.grab(s, along); return; }
    }
  }

  grab(s, along) {
    const { cat } = this;
    this.on = s;
    this.along = along;
    this.left = null;
    cat.endSlide();
    cat.useHitbox('hang'); // his body where it hangs
    cat.body.setAllowGravity(false);
    cat.setVelocity(0, 0);
    cat.moveVelocity = 0;
    cat.airJumpsLeft = 1; // catching a rope is like landing: his double jump back
    this.grabMs = SWING.grabMs;
    this.scene.audio?.playSfx('pawPickup', 0.5);
    this.hold(0);
  }

  // Swinging with it: sliding down to his place near its end, his body hanging along the rope, facing
  // the way he swings.
  hold(ms) {
    const { on: s, cat } = this;
    this.grabMs = Math.max(0, this.grabMs - ms);
    this.along = Math.min(holdAlong(s), this.along + SWING.slideSpeed * (ms / 1000));
    const paws = pointOn(s, s.angle, this.along);
    const centre = swungCentre(paws.x, paws.y, (cat.height / 2 - ROPE_GRIP) * cat.scaleY, -s.angle);
    cat.setVelocity(0, 0);
    cat.setRotation(-s.angle);
    cat.setPosition(centre.x, centre.y);
    const vx = ropeVelocity(s.angle, s.turn, this.along).x;
    if (Math.abs(vx) > FACE_TURN_SPEED) cat.setFlipX(vx < 0);
    cat.play(animKey(cat.character, this.grabMs > 0 ? 'ropeGrab' : 'ropeHang'), true);
  }

  // Jump: off, with the rope's speed where his paws are, and his jump up.
  hop() {
    const { cat } = this;
    const s = this.on;
    if (!s) return;
    const { angle, turn } = s;
    const along = this.along;
    this.release();
    cat.startJump();
    const v = jumpOff(angle, turn, along, cat.body.velocity.y);
    cat.setVelocity(v.x, v.y);
    cat.moveVelocity = v.x;
    cat.momentum = 1;
  }

  // Down: he lets go, carried on by the rope's speed.
  drop() {
    const { cat } = this;
    const s = this.on;
    if (!s) return;
    const v = ropeVelocity(s.angle, s.turn, this.along);
    this.release();
    cat.setVelocity(v.x * SWING.fling, Math.max(0, v.y));
    cat.moveVelocity = v.x * SWING.fling;
    cat.momentum = 1;
    cat.play(animKey(cat.character, 'fall'), true);
  }

  // Lets go (a jump, a drop, a hit, the level ending): his own gravity back. The rope he left.
  release() {
    const { on: s, cat } = this;
    if (!s) return null;
    this.on = null;
    this.left = s;
    this.lastGrip = null;
    cat.setRotation(0);
    cat.useHitbox('run');
    cat.body.setAllowGravity(true);
    cat.setVelocity(0, 0);
    cat.moveVelocity = 0;
    return s;
  }
}
