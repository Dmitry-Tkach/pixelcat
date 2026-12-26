import Phaser from 'phaser';
import { HANG, ROPE, ROPE_OBSTACLES } from '../../data/adventure/ropes.js';
import { ROPE_GRIP } from '../../data/adventure/heroes.js';
import { animKey } from '../../data/characters.js';
import { TILE } from '../adventureMap.js';
import { branchHit, clampAlong, crosses, dropAt, inGap, knotAt, piecePoints, ropeObstacles, ropePieces, ropePost, ropeSpan, ropeY, restY, settled, slideWay, stepDip, stepSlide, stepSwing, swungCentre } from './ropes.js';
import { makeBranch, makeKnot } from './ropeObstacleArt.js';

// The level's ropes (data/adventure/ropes.js; their rules in ropes.js): drawn, tied to their posts,
// and slid along, hanging, as Rayman Legends' zip lines are. The scene calls update every frame. While
// he hangs (`hanging`), this slides him, not his own running: the scene skips that, as it does on a
// ladder, and asks hop() on Jump and drop() on Down. He lets go by himself where his feet meet the
// ground (he runs on) and at the rope's end (flung off it).
//
// Each rope is drawn as a braided rope bending through its points (a Phaser rope: one picture along a
// line of points), its braid made once for its length so it's never stretched. Its dip under him is a
// spring (stepDip): it gives as he catches it, settles, and flicks up as he leaves it. A rope that's settled isn't redrawn.
//
// He swings from his paws like a pendulum (stepSwing): his speed as he catches the rope swings him, it
// dies down; sliding, his body trails behind his paws, more the faster he goes.
// The game turns his picture round his paws for it, so the drawings needn't move his body: calm.
//
// A zip line's obstacles (the owner's zip-line runs, 2026-11-29; data/adventure/ropes.js, ROPE_OBSTACLES):
// thorny knots on it (sliding into one hurts him: he hops over), low branches over it (hopping there he
// hits one), and gaps where it's broken (sliding in, he falls; he hops across and catches it past it).
// A hit costs him a heart, but he holds on and slides on (hurt with holdOn): the ride goes on. The rope
// is drawn in pieces between its gaps, their broken ends drooping.

const BRAID = 9; // px between the braid's twists, along the rope
const KNOT = { r: 9 }; // a plain knot where a rope is tied, in a world with no post picture
const WRAP = { over: 4 }; // px the rope wound round a tall pole stands out past it, each side

export class AdventureRopes {
  // defs: the level's ropes. art(name): a picture's key for the level's world. groundAt(x, y): whether
  // there's ground (or an island) at that point, for where his feet meet it.
  // hurt(fromX, options): hurts him (the scene's), for its obstacles.
  constructor(scene, cat, defs, { world, art, groundAt, hurt = () => {} }) {
    this.groundAt = groundAt;
    this.hurt = hurt;
    this.scene = scene;
    this.cat = cat;
    this.rope = null; // the rope he hangs from, or null
    this.left = null; // the rope he's just left: not caught again until his paws are clear of it
    this.grabMs = 0;
    this.way = 1; // which way he slides: 1 right, -1 left
    this.speed = 0; // how fast, px a second along the rope
    this.lastGrip = null; // his paws a frame ago, to see if they've crossed a rope
    this.swing = { angle: 0, speed: 0 }; // his swing from his paws, radians
    this.ropes = defs.map((def, i) => this.build(def, i, world, art));
  }

  get hanging() {
    return this.rope !== null;
  }

  build(def, i, world, art) {
    const { scene } = this;
    const span = ropeSpan(def, world);
    const obstacles = ropeObstacles(def);
    const rope = { span, obstacles, pieces: ropePieces(span, obstacles), dip: 0, speed: 0, loadX: (span.x1 + span.x2) / 2 };
    // Its posts, standing on their cells' floors (a short right-hand one flipped), with the rope wound
    // round a tall pole; or a knot, in a world without posts.
    const knots = scene.add.graphics().setDepth(ROPE.depth + 0.02);
    [def.from, def.to].sort((a, b) => a[0] - b[0]).forEach(([col, row, kind], side) => {
      const post = ropePost(world, kind);
      const end = side === 0 ? { x: span.x1, y: span.y1 } : { x: span.x2, y: span.y2 };
      if (!post) { drawKnot(knots, end.x, end.y); return; }
      scene.add.image(col * TILE + TILE / 2, (row + 1) * TILE, art(post.picture)).setOrigin(0.5, 1).setFlipX(side === 1 && !post.wrap).setDepth(ROPE.depth + 0.01);
      if (post.wrap) drawWrap(knots, end.x, end.y, post.w);
    });
    // A bent picture for each piece of it (one, unless it's broken).
    if (scene.renderer.type === Phaser.WEBGL) {
      rope.views = rope.pieces.map((piece, n) => {
        const points = this.piecePoints(rope, piece);
        const key = `adventure-rope-${i}-${n}`;
        makeBraid(scene, key, Math.ceil(pathLength(points)) + BRAID * 2);
        return scene.add.rope(span.x1, span.y1, key, null, points.map(({ x, y }) => new Phaser.Math.Vector2(x - span.x1, y - span.y1)), true).setDepth(ROPE.depth);
      });
    } else {
      rope.lines = scene.add.graphics().setDepth(ROPE.depth); // the canvas renderer can't bend a picture
    }
    // Its knots, riding on it; its branches, hanging over it (their tips `clear` px above it).
    const B = ROPE_OBSTACLES.branch;
    rope.knots = obstacles.knots.map((x) => ({ x, image: scene.add.image(x, restY(span, x), makeKnot(scene, 'rope-knot')).setDepth(ROPE.depth + 0.03) }));
    obstacles.branches.forEach((x) => scene.add.image(x, restY(span, x) - B.clear, makeBranch(scene, `rope-branch-${B.tall}`, B.tall)).setOrigin(0.5, 1).setDepth(ROPE.depth + 0.04));
    this.draw(rope);
    return rope;
  }

  // Where his paws are: the middle of him across, his frame's grip row down.
  grip() {
    const { cat } = this;
    return { x: cat.body.center.x, y: cat.y + (ROPE_GRIP - cat.height / 2) * cat.scaleY };
  }

  // Every frame. canGrab: whether he may catch a rope now (in the air, not on a ladder, playing).
  // still: whether he's held still for a moment (a camera shot, his celebration): he waits on the rope.
  update(ms, { canGrab, still }) {
    const grip = this.grip();
    if (this.rope) this.slide(still ? 0 : ms);
    else {
      this.underBranches();
      if (canGrab && this.lastGrip) this.tryCatch(this.lastGrip, grip);
    }
    if (this.left && Math.abs(grip.y - heightNow(this.left, grip.x)) > HANG.leaveBand) this.left = null;
    this.lastGrip = this.rope ? null : grip;
    for (const rope of this.ropes) this.spring(rope, ms);
  }

  // His paws crossed a rope since the last frame: he catches it.
  tryCatch(from, to) {
    for (const rope of this.ropes) {
      if (rope === this.left) continue;
      if (crosses(rope.span, to.x, from.y, to.y, { inset: HANG.endInset, margin: HANG.catchMargin, loadX: rope.loadX, dip: rope.dip, obstacles: rope.obstacles })) {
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
    // Down a sloping rope, or along a level one the way he was going, at least at the slide's start.
    this.way = slideWay(rope.span, cat.body.velocity.x, cat.flipX ? -1 : 1, HANG.slide);
    this.speed = Math.min(HANG.slide.max, Math.max(HANG.slide.start, cat.body.velocity.x * this.way));
    cat.setFlipX(this.way < 0);
    this.rope = rope;
    this.left = null;
    this.struck = knotAt(rope.obstacles, x); // caught right on a knot: it pricks him once, below
    if (this.struck !== null) this.hurt(x, { soft: true, holdOn: true });
    cat.endSlide();
    cat.useHitbox('hang'); // his body where it hangs
    cat.body.setAllowGravity(false);
    cat.setVelocity(0, 0);
    cat.moveVelocity = 0;
    cat.airJumpsLeft = 1; // catching a rope is like landing: his double jump back
    rope.loadX = clampAlong(rope.span, x, HANG.endInset);
    rope.speed += Math.min(ROPE.catchMax, fall * ROPE.catchShare); // it gives under him
    this.grabMs = HANG.grabMs;
    this.scene.audio?.playSfx('pawPickup', 0.5);
    this.hold();
  }

  // Sliding along by himself: faster downhill, slower uphill, his body trailing behind his paws. His
  // feet meeting the ground let him go, running on; the rope's end flings him off.
  slide(ms) {
    const { rope, cat } = this;
    const { slide, swing } = HANG;
    this.grabMs = Math.max(0, this.grabMs - ms);
    this.speed = stepSlide(this.speed, dropAt(rope.span, rope.loadX, this.way), ms, slide);
    rope.loadX = clampAlong(rope.span, rope.loadX + this.way * this.speed * (ms / 1000), HANG.endInset);
    cat.moveVelocity = this.way * this.speed; // for the camera, looking ahead the way he goes
    this.swing = stepSwing(this.swing, this.way * swing.lean * (this.speed / slide.max), ms, swing);
    cat.play(animKey(cat.character, this.grabMs > 0 ? 'ropeGrab' : 'ropeHang'), true);
    this.hold();
    // Its obstacles: sliding into a knot pricks him (once each), holding on; into a gap, he falls.
    const knot = knotAt(rope.obstacles, rope.loadX);
    if (knot !== null && knot !== this.struck) { this.struck = knot; this.hurt(rope.loadX, { soft: true, holdOn: true }); }
    if (inGap(rope.obstacles, rope.loadX + this.way * HANG.catchMargin)) { this.letGoMoving(0); return; }
    const feet = heightNow(rope, rope.loadX) + (cat.manifest.hitboxes.hang.y + cat.manifest.hitboxes.hang.h - ROPE_GRIP) * cat.scaleY;
    if (this.groundAt(rope.loadX, feet)) this.letGoMoving(0);
    else if ((rope.loadX - (this.way > 0 ? rope.span.x2 - HANG.endInset : rope.span.x1 + HANG.endInset)) * this.way >= 0) this.letGoMoving(HANG.endPop * cat.airSpeed);
  }

  // Lets go still sliding: on at his speed (his run carrying it), and up at `up` px a second.
  letGoMoving(up) {
    const { cat } = this;
    const v = this.way * this.speed;
    if (!this.release()) return;
    cat.moveVelocity = v;
    cat.momentum = 1;
    cat.setVelocity(v, up);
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

  // Not hanging: a hop up into a branch over a rope hits it (he falls back onto the rope).
  underBranches() {
    const b = this.cat.body;
    for (const rope of this.ropes) {
      const hit = branchHit(rope.obstacles, { left: b.left, right: b.right, top: b.top, bottom: b.bottom }, (x) => heightNow(rope, x));
      if (hit) { this.hurt(hit.x, { soft: true }); return; }
    }
  }

  // Jump while hanging: a hop off, up, carrying on at his sliding speed.
  hop() {
    const { cat } = this;
    const v = this.way * this.speed;
    const rope = this.release();
    if (!rope) return;
    rope.speed += ROPE.hopFlick;
    cat.startJump();
    cat.body.velocity.y *= HANG.hopShare;
    cat.moveVelocity = v;
    cat.momentum = 1;
    cat.setVelocityX(v);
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

  // The dip's spring: towards his weight while he hangs, level when he's gone.
  spring(rope, ms) {
    const on = rope === this.rope;
    const target = on ? ROPE.loadDip : 0;
    if (!on && settled(rope, target)) {
      if (rope.dip !== 0) { rope.dip = 0; rope.speed = 0; this.draw(rope); }
      return;
    }
    Object.assign(rope, stepDip(rope, target, ms));
    this.draw(rope);
  }

  // A piece of the rope's points as it is now (its broken ends drooping).
  piecePoints(rope, piece) {
    return piecePoints(rope.span, rope.loadX, rope.dip, piece, ROPE_OBSTACLES.gap);
  }

  draw(rope) {
    const { span } = rope;
    for (const k of rope.knots ?? []) k.image.setPosition(k.x, heightNow(rope, k.x));
    if (rope.views) {
      rope.views.forEach((view, n) => {
        const points = this.piecePoints(rope, rope.pieces[n]);
        view.points.forEach((p, i) => p.set(points[i].x - span.x1, points[i].y - span.y1));
        view.setDirty();
      });
      return;
    }
    const { lines } = rope;
    lines.clear();
    for (const piece of rope.pieces) {
      const points = this.piecePoints(rope, piece);
      for (const [width, colour] of [[ROPE.thickness + 3, ROPE.colours.outline], [ROPE.thickness - 1, ROPE.colours.base]]) {
        lines.lineStyle(width, colour).strokePoints(points);
      }
    }
  }
}

// A plain knot where a rope is tied, in a world with no post pictures (the swinging ropes' ends too).
export function drawKnot(g, x, y) {
  g.fillStyle(ROPE.colours.outline).fillCircle(x, y, KNOT.r + 2);
  g.fillStyle(ROPE.colours.base).fillCircle(x, y, KNOT.r);
  g.fillStyle(ROPE.colours.light).fillCircle(x - 3, y - 3, KNOT.r / 3);
}

// The rope wound twice round a tall pole, `width` px across, where it's tied: two coils of the rope,
// a little wider than the pole, outlined, lit along the top.
function drawWrap(g, x, y, width) {
  const { outline, base, light } = ROPE.colours;
  const w = width + WRAP.over * 2, h = ROPE.thickness;
  for (const dy of [-h * 0.45, h * 0.45]) {
    g.fillStyle(outline).fillRoundedRect(x - w / 2 - 1.5, y + dy - h / 2 - 1.5, w + 3, h + 3, h / 2 + 1);
    g.fillStyle(base).fillRoundedRect(x - w / 2, y + dy - h / 2, w, h, h / 2);
    g.fillStyle(light).fillRoundedRect(x - w / 2 + 4, y + dy - h / 2 + 2, w - 8, h / 4, h / 8);
  }
}

// A line of points' length, px.
function pathLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return length;
}

// The rope's height at x, as it is now.
const heightNow = (rope, x) => ropeY(rope.span, x, rope.loadX, rope.dip);

// The rope's picture: a braid, `length` px long and the rope's thickness tall, made once. Strands
// twist across it at a slant, each lit on top and shaded under, with a dark outline along both edges,
// in the autumn pack's rope colours.
export function makeBraid(scene, key, length) {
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
