import Phaser from 'phaser';
import { HANG, ROPE, ROPE_POSTS } from '../../data/adventure/ropes.js';
import { ROPE_GRIP } from '../../data/adventure/heroes.js';
import { animKey } from '../../data/characters.js';
import { TILE } from '../adventureMap.js';
import { clampAlong, crosses, ropeLength, ropePoints, ropeSpan, ropeY, settled, stepDip, stepSwing, swungCentre } from './ropes.js';

// The level's ropes (data/adventure/ropes.js; their rules in ropes.js): drawn, tied to their posts,
// and hung from. The scene calls update every frame. While he hangs (`hanging`), this moves him, not
// his own running: the scene skips that, as it does on a ladder, and asks hop() on Jump and drop() on
// Down.
//
// Each rope is drawn as a braided rope bending through its points (a Phaser rope: one picture along a
// line of points), its braid made once for its length so it's never stretched. Its dip under him is a
// spring (stepDip): it gives as he catches it, bounces, settles, bobs as he goes hand over hand, and
// flicks up as he leaves it. A rope that's settled isn't redrawn.
//
// He swings from his paws like a pendulum (stepSwing): his speed as he catches the rope swings him, it
// dies down, and hanging still he sways gently; going along, his body trails a little behind his paws.
// The game turns his picture round his paws for it, so the drawings needn't move his body: calm.

const BRAID = 9; // px between the braid's twists, along the rope
const KNOT = { r: 9 }; // a plain knot where a rope is tied, in a world with no post picture

export class AdventureRopes {
  // defs: the level's ropes. art(name): a picture's key for the level's world.
  constructor(scene, cat, defs, { world, art }) {
    this.scene = scene;
    this.cat = cat;
    this.rope = null; // the rope he hangs from, or null
    this.left = null; // the rope he's just left: not caught again until his paws are clear of it
    this.grabMs = 0;
    this.stepMs = 0;
    this.lastGrip = null; // his paws a frame ago, to see if they've crossed a rope
    this.swing = { angle: 0, speed: 0 }; // his swing from his paws, radians
    this.idleMs = 0;
    this.ropes = defs.map((def, i) => this.build(def, i, world, art));
  }

  get hanging() {
    return this.rope !== null;
  }

  build(def, i, world, art) {
    const { scene } = this;
    const span = ropeSpan(def, world);
    const rope = { span, dip: 0, speed: 0, loadX: (span.x1 + span.x2) / 2 };
    const post = ROPE_POSTS[world];
    // Its posts, standing on their cells' floors, the right one flipped; or a knot at each end.
    if (post) {
      [def.from, def.to].sort((a, b) => a[0] - b[0]).forEach(([col, row], side) => {
        scene.add.image(col * TILE + TILE / 2, (row + 1) * TILE, art(post.picture)).setOrigin(0.5, 1).setFlipX(side === 1).setDepth(ROPE.depth + 0.01);
      });
    }
    if (scene.renderer.type === Phaser.WEBGL) {
      const key = `adventure-rope-${i}`;
      makeBraid(scene, key, Math.ceil(ropeLength(span)) + BRAID);
      const points = ropePoints(span, rope.loadX, 0).map(({ x, y }) => new Phaser.Math.Vector2(x - span.x1, y - span.y1));
      rope.view = scene.add.rope(span.x1, span.y1, key, null, points, true).setDepth(ROPE.depth);
    } else {
      rope.lines = scene.add.graphics().setDepth(ROPE.depth); // the canvas renderer can't bend a picture
    }
    if (!post) {
      const knots = scene.add.graphics().setDepth(ROPE.depth + 0.01);
      for (const [x, y] of [[span.x1, span.y1], [span.x2, span.y2]]) {
        knots.fillStyle(ROPE.colours.outline).fillCircle(x, y, KNOT.r + 2);
        knots.fillStyle(ROPE.colours.base).fillCircle(x, y, KNOT.r);
        knots.fillStyle(ROPE.colours.light).fillCircle(x - 3, y - 3, KNOT.r / 3);
      }
    }
    this.draw(rope);
    return rope;
  }

  // Where his paws are: the middle of him across, his frame's grip row down.
  grip() {
    const { cat } = this;
    return { x: cat.body.center.x, y: cat.y + (ROPE_GRIP - cat.height / 2) * cat.scaleY };
  }

  // Every frame. canGrab: whether he may catch a rope now (in the air, not on a ladder, playing).
  update(ms, { canGrab, steer }) {
    const grip = this.grip();
    if (this.rope) this.move(ms, steer);
    else if (canGrab && this.lastGrip) this.tryCatch(this.lastGrip, grip);
    if (this.left && Math.abs(grip.y - heightNow(this.left, grip.x)) > HANG.leaveBand) this.left = null;
    this.lastGrip = this.rope ? null : grip;
    for (const rope of this.ropes) this.spring(rope, ms);
  }

  // His paws crossed a rope since the last frame: he catches it.
  tryCatch(from, to) {
    for (const rope of this.ropes) {
      if (rope === this.left) continue;
      if (crosses(rope.span, to.x, from.y, to.y, { inset: HANG.endInset, margin: HANG.catchMargin, loadX: rope.loadX, dip: rope.dip })) {
        this.grab(rope, to.x);
        return;
      }
    }
  }

  grab(rope, x) {
    const { cat } = this;
    const fall = Math.max(0, cat.body.velocity.y);
    // His speed across swings him on, under the rope: his feet go on the way he was going.
    const { period, catchKick, maxAngle } = HANG.swing;
    const kick = Math.max(-maxAngle, Math.min(maxAngle, -cat.body.velocity.x * catchKick));
    this.swing = { angle: 0, speed: (kick * 2 * Math.PI) / period };
    this.idleMs = 0;
    this.rope = rope;
    this.left = null;
    cat.endSlide();
    cat.useHitbox('hang'); // his body where it hangs
    cat.body.setAllowGravity(false);
    cat.setVelocity(0, 0);
    cat.moveVelocity = 0;
    cat.airJumpsLeft = 1; // catching a rope is like landing: his double jump back
    rope.loadX = clampAlong(rope.span, x, HANG.endInset);
    rope.speed += Math.min(ROPE.catchMax, fall * ROPE.catchShare); // it gives under him
    this.grabMs = HANG.grabMs;
    this.stepMs = 0;
    this.scene.audio?.playSfx('pawPickup', 0.5);
    this.hold();
  }

  // Hand over hand with Left and Right, to an end, his paws kept on the rope as it moves.
  move(ms, steer) {
    const { rope, cat } = this;
    this.grabMs = Math.max(0, this.grabMs - ms);
    if (steer) {
      rope.loadX = clampAlong(rope.span, rope.loadX + steer * HANG.speed * (ms / 1000), HANG.endInset);
      cat.setFlipX(steer < 0);
    }
    const atEnd = rope.loadX <= rope.span.x1 + HANG.endInset || rope.loadX >= rope.span.x2 - HANG.endInset;
    const moving = steer !== 0 && !(atEnd && Math.sign(steer) === Math.sign(rope.loadX - (rope.span.x1 + rope.span.x2) / 2));
    this.stepMs = moving ? this.stepMs + ms : 0;
    // Going along, his body trails behind his paws; still, he sways gently.
    const { lean, idle, idleMs } = HANG.swing;
    this.idleMs = moving ? 0 : this.idleMs + ms;
    const target = moving ? steer * lean : idle * Math.sin((this.idleMs / idleMs) * Math.PI * 2);
    this.swing = stepSwing(this.swing, target, ms, HANG.swing);
    const role = this.grabMs > 0 ? 'ropeGrab' : moving ? 'ropeMove' : 'ropeHang';
    cat.play(animKey(cat.character, role), true);
    this.hold();
  }

  // Puts him where his paws are on the rope, swung round them. (His frame's middle is his body's, so
  // his picture's place is his body's middle across.)
  hold() {
    const { rope, cat } = this;
    const { angle } = this.swing;
    const centre = swungCentre(rope.loadX, heightNow(rope, rope.loadX), (cat.height / 2 - ROPE_GRIP) * cat.scaleY, angle);
    cat.setVelocity(0, 0);
    cat.setRotation(angle);
    cat.setPosition(centre.x, centre.y);
  }

  // Jump while hanging: a hop off, up and on the way he steers.
  hop(steer) {
    const { cat } = this;
    const rope = this.release();
    if (!rope) return;
    rope.speed += ROPE.hopFlick;
    cat.startJump();
    cat.body.velocity.y *= HANG.hopShare;
    cat.moveVelocity = steer * cat.topSpeed * HANG.hopCarry;
    cat.momentum = Math.abs(steer) * HANG.hopCarry;
    cat.setVelocityX(cat.moveVelocity);
  }

  // Down while hanging: he lets go and drops.
  drop() {
    if (this.release()) this.cat.play(animKey(this.cat.character, 'fall'), true);
  }

  // Lets go (a hop, a drop, a hit, or the level ending): his own gravity back. The rope he left.
  release() {
    const { rope, cat } = this;
    if (!rope) return null;
    this.rope = null;
    this.left = rope;
    this.lastGrip = null;
    this.swing = { angle: 0, speed: 0 };
    cat.setRotation(0);
    cat.useHitbox('run');
    cat.body.setAllowGravity(true);
    cat.setVelocity(0, 0);
    cat.moveVelocity = 0;
    return rope;
  }

  // The dip's spring: towards his weight while he hangs (bobbing with each step), level when he's gone.
  spring(rope, ms) {
    const on = rope === this.rope;
    const bob = on && this.stepMs > 0 ? ROPE.stepBob * Math.sin((this.stepMs / HANG.stepMs) * Math.PI * 2) : 0;
    const target = on ? ROPE.loadDip + bob : 0;
    if (!on && settled(rope, target)) {
      if (rope.dip !== 0) { rope.dip = 0; rope.speed = 0; this.draw(rope); }
      return;
    }
    Object.assign(rope, stepDip(rope, target, ms));
    this.draw(rope);
  }

  draw(rope) {
    const { span } = rope;
    const points = ropePoints(span, rope.loadX, rope.dip);
    if (rope.view) {
      rope.view.points.forEach((p, i) => p.set(points[i].x - span.x1, points[i].y - span.y1));
      rope.view.setDirty();
      return;
    }
    const { lines } = rope;
    lines.clear();
    for (const [width, colour] of [[ROPE.thickness + 3, ROPE.colours.outline], [ROPE.thickness - 1, ROPE.colours.base]]) {
      lines.lineStyle(width, colour).strokePoints(points);
    }
  }
}

// The rope's height at x, as it is now.
const heightNow = (rope, x) => ropeY(rope.span, x, rope.loadX, rope.dip);

// The rope's picture: a braid, `length` px long and the rope's thickness tall, made once. Strands
// twist across it at a slant, each lit on top and shaded under, with a dark outline along both edges,
// in the autumn pack's rope colours.
function makeBraid(scene, key, length) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const h = ROPE.thickness + 4;
  const texture = scene.textures.createCanvas(key, length, h);
  const ctx = texture.getContext();
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
  const { outline, shadow, base, light } = ROPE.colours;
  ctx.fillStyle = hex(outline);
  ctx.fillRect(0, 0, length, h);
  ctx.fillStyle = hex(base);
  ctx.fillRect(0, 2, length, h - 4);
  for (let x = -h; x < length + h; x += BRAID) {
    // One strand: a slanted bead, shaded at its lower edge, lit along its top.
    ctx.beginPath();
    ctx.moveTo(x, h - 2);
    ctx.lineTo(x + BRAID * 0.55, 2);
    ctx.lineTo(x + BRAID * 1.05, 2);
    ctx.lineTo(x + BRAID * 0.5, h - 2);
    ctx.closePath();
    ctx.fillStyle = hex(shadow);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + BRAID * 0.62, 3);
    ctx.lineTo(x + BRAID * 0.98, 3);
    ctx.lineTo(x + BRAID * 0.7, h * 0.45);
    ctx.closePath();
    ctx.fillStyle = hex(light);
    ctx.fill();
  }
  // The outline again, over the strands' ends.
  ctx.fillStyle = hex(outline);
  ctx.fillRect(0, 0, length, 2);
  ctx.fillRect(0, h - 2, length, 2);
  texture.refresh();
}
