import { TILE } from '../adventureMap.js';
import { inBack } from './cameraLayers.js'; // it stands in the backdrop, behind the level
import { GIANT, giantKey, oakFrameKey } from '../../data/adventure/giant.js';
import { GiantBrain } from './bosses/giantBrain.js';

// The giant behind the trees (data/adventure/giant.js): the Walking Oak walking through the background
// beside the cat, and its attacks. Its brain (bosses/giantBrain.js) decides; this shows it, aims it
// and hurts the cat. The scene calls update every frame; respawned() when the cat is back at his
// checkpoint. Its bushes hide the cat; its set pieces' logs land across gaps as bridges.
//
// Its body is drawn on the screen, not in the world (scroll factor 0): it walks along with the cat,
// far behind the level. Its throws fly from its hand, out of the background, into the world.

// Which frames it shows: walking (its awake frames, bobbing, until it has a walk), lifting to throw,
// roaring, and looking about.
const POSES = { walk: ['awake'], lift: ['waking', 3], roar: ['waking', 4], look: ['fight-idle'] };
const SHAKE = { roar: [500, 0.005], claw: [900, 0.003], land: [180, 0.006], stamp: [300, 0.006] };
const HAND = { x: 0.28, y: -0.62 }; // where its hand is when it throws: shares of its size from its feet
const STOMP = { fromAbove: 30, bounce: -520 }; // a stomp on its stuck claw: from this high over it, and his bounce
const BEAM = { alpha: 0.18, color: 0xffd27a, seenColor: 0xff6a3a };
const RING = { color: 0xffb040, width: 4, pulseMs: 260 };

export class AdventureGiant {
  // def: the level's giant (or none). hurt(fromX): the cat is hurt. spend(round): a round used up.
  constructor(scene, def, { hurt, spend, groundLayer, art }) {
    this.scene = scene;
    this.def = def;
    if (!def) return;
    this.hurt = hurt;
    this.spend = spend;
    this.ground = groundLayer;
    this.brain = new GiantBrain(def);
    const manifest = scene.cache.json.get('oak-frames');
    this.frames = manifest?.anims ?? {};
    this.scale = GIANT.look.height / (manifest?.frameH ?? 470);
    this.feetY = manifest?.footY ?? 456;
    const { width, height } = scene.scale;
    this.screen = { w: width, h: height };
    this.x = width * 0.2;
    this.body = inBack(scene.add.image(this.x, 0, oakFrameKey('awake', 0)).setOrigin(0.5, this.feetY / (manifest?.frameH ?? 470))
      .setScrollFactor(0).setDepth(GIANT.look.depth).setScale(this.scale).setTint(GIANT.look.tint).setVisible(false));
    this.beam = inBack(scene.add.graphics().setScrollFactor(0).setDepth(GIANT.look.depth + 0.05));
    this.marks = scene.add.graphics().setDepth(5.5); // the throw's ring and the crack, on the ground
    this.flying = []; // thrown things in flight: { look, from, to, s, flightS, hurts, bridge }
    this.debris = [];
    this.spikes = [];
    this.hand = null; // the claw: { look, arm, x0, x1, y, s, stuck }
    this.ms = 0;
    this.covers = (def.covers ?? []).map((c) => this.addCover(c, art));
    this.bridges = scene.physics.add.staticGroup();
  }

  get there() { return Boolean(this.def); }

  addCover({ col, row }, art) {
    const { cover } = GIANT;
    const x = (col + 0.5) * TILE, foot = (row + 1) * TILE;
    const look = this.scene.add.image(x, foot + 6, art(cover.picture)).setOrigin(0.5, 1).setScale(cover.scale).setTint(cover.tint).setDepth(cover.depth);
    return { look, box: { left: x - (cover.w * TILE) / 2, right: x + (cover.w * TILE) / 2, top: foot - cover.h * TILE, bottom: foot } };
  }

  // The cat landed on a log bridge (the scene's collider asks: only from above, as on an island).
  addColliders(cat, canLand) {
    if (!this.def) return;
    this.scene.physics.add.collider(cat, this.bridges, null, (c, log) => canLand() && c.body.velocity.y >= 0 && c.body.bottom <= log.body.top + 16);
  }

  // Back at his checkpoint after a lost heart: nothing under way, a moment's peace.
  respawned() {
    if (!this.def) return;
    this.brain.respawned();
    this.clearAttack();
  }

  update(ms, cat, shots) {
    if (!this.def) return;
    this.ms += ms;
    const s = ms / 1000;
    const col = Math.floor(cat.x / TILE);
    const hidden = this.covers.some(({ box }) => cat.body.center.x > box.left && cat.body.center.x < box.right && cat.body.center.y > box.top && cat.body.center.y < box.bottom);
    for (const c of this.covers) c.look.setAlpha(hidden && cat.body.center.x > c.box.left && cat.body.center.x < c.box.right ? 0.8 : 1);
    const there = this.brain.isThere(col);
    this.body.setVisible(there);
    if (!there) { this.beam.clear(); return; }
    for (const e of this.brain.update(s, { catCol: col, hidden })) this.on(e, cat);
    this.walk(s, cat);
    this.showAttack(cat);
    this.updateFlying(s, cat);
    this.updateHand(s, cat, shots);
    this.updateSpikes(cat);
    this.updateDebris(s);
  }

  // Its walk along the screen: its place as its pace says, bobbing and swaying as it steps.
  walk(s, cat) {
    const cam = this.scene.cameras.main;
    const { pace, walk, look } = GIANT;
    const catScreen = cat.x - cam.scrollX;
    const share = this.brain.pace === 'behind' ? pace.behind : pace.keep;
    const target = catScreen + share * this.screen.w;
    const speed = this.brain.pace === 'roar' ? pace.catchUp : pace.follow;
    this.x += (target - this.x) * Math.min(1, speed * s);
    const step = (this.ms % walk.stepMs) / walk.stepMs;
    const bob = Math.abs(Math.sin(step * Math.PI)) * walk.bob;
    const climbed = cam.scrollY - (this.startScrollY ??= cam.scrollY);
    const y = this.screen.h * look.y - climbed * look.rise - bob;
    this.body.setPosition(this.x, y).setAngle(Math.sin(step * Math.PI * 2) * walk.sway);
    // Its frame: its pose for what it's doing, else walking.
    const now = this.brain.now;
    let pose = POSES.walk;
    if (this.brain.pace === 'roar') pose = POSES.roar;
    else if (now?.kind === 'throw' && now.step === 'warn') pose = POSES.lift;
    else if (now?.kind === 'search') pose = POSES.look;
    else if (now?.kind === 'roots' && now.step === 'warn') pose = POSES.roar;
    this.setPose(pose);
  }

  setPose([move, frame]) {
    const n = this.frames[move]?.frames ?? this.frames.awake?.frames ?? 1;
    const name = this.frames[move] ? move : 'awake';
    const i = frame ?? Math.floor(this.ms / (1000 / GIANT.look.fps)) % n;
    this.body.setTexture(oakFrameKey(name, Math.min(i, n - 1)));
  }

  // Where its hand is, in the world (for a throw).
  handInWorld() {
    const cam = this.scene.cameras.main;
    const h = GIANT.look.height;
    return { x: cam.scrollX + this.body.x + HAND.x * h, y: cam.scrollY + this.body.y + HAND.y * h };
  }

  // The top of the ground (px) under world x, from the row `fromRow` down, or null.
  groundAt(x, fromRow) {
    const col = Math.floor(x / TILE);
    for (let r = Math.max(1, fromRow); r < this.ground.layer.height; r++) if (this.ground.getTileAt(col, r)) return r * TILE;
    return null;
  }

  on(e, cat) {
    const { scene } = this;
    const feetRow = Math.floor((cat.body.bottom - 2) / TILE);
    switch (e.type) {
      case 'appear':
        // It comes in from behind, on the left.
        this.x = -0.3 * this.screen.w;
        scene.showHint('The Walking Oak!', 1800);
        return;
      case 'pace':
        if (e.pace === 'roar') { scene.cameras.main.shake(...SHAKE.roar); scene.audio.playSfx('guardianRoar'); }
        return;
      case 'bridge': return this.throwLog(e.bridge);
      case 'start':
        if (e.kind === 'throw') {
          // It aims where he'll be: ahead by his speed.
          const x = cat.x + cat.body.velocity.x * GIANT.throw.lead;
          const y = this.groundAt(x, feetRow - 3) ?? cat.body.bottom;
          this.aim = { x, y };
          scene.audio.playSfx('lungeWarn');
        } else if (e.kind === 'claw') {
          // The ground shakes, dust where it will come in, along the ground under him.
          const y = this.groundAt(cat.x, feetRow) ?? cat.body.bottom;
          const x0 = cat.x - (GIANT.claw.across / 2) * TILE;
          this.clawPath = { x0, x1: x0 + GIANT.claw.across * TILE, y };
          scene.cameras.main.shake(GIANT.claw.warnS * 1000, SHAKE.claw[1]);
          scene.effects.dust(x0, y, 10);
          scene.audio.playSfx('danger');
        } else if (e.kind === 'roots') {
          this.rootLine(cat, feetRow);
          scene.cameras.main.shake(...SHAKE.stamp);
          scene.audio.playSfx('thud');
        } else if (e.kind === 'search') {
          scene.audio.playSfx('creak');
        }
        return;
      case 'strike':
        if (e.kind === 'throw') this.throwAt(this.aim);
        else if (e.kind === 'claw') this.sweep();
        else if (e.kind === 'roots') this.burst();
        else if (e.kind === 'search') { scene.showHint(e.seen ? 'It saw you!' : 'Hidden!', 1200); if (e.seen) scene.audio.playSfx('guardianRoar'); }
        return;
      case 'stuck': return this.stick();
      case 'free': return this.pullBack(e.hurt);
      case 'end':
        if (e.kind === 'claw') this.pullBack(false);
        if (e.kind === 'roots') this.clearSpikes();
        return;
      default:
    }
  }

  // Its warnings, drawn each frame: the throw's ring, the claw's dust, the crack, the search beam.
  showAttack(cat) {
    this.marks.clear();
    this.beam.clear();
    const now = this.brain.now;
    if (!now) return;
    if (now.kind === 'throw' && this.aim) {
      const pulse = 0.6 + 0.4 * Math.sin(this.ms / RING.pulseMs);
      const r = GIANT.throw.radius * (1.3 - 0.3 * (now.step === 'danger' ? now.share : 0));
      this.marks.lineStyle(RING.width, RING.color, pulse).strokeEllipse(this.aim.x, this.aim.y - 4, r * 2, r * 0.7);
      this.marks.fillStyle(RING.color, 0.18 * pulse).fillEllipse(this.aim.x, this.aim.y - 4, r * 2, r * 0.7);
    }
    if (now.kind === 'roots' && now.step === 'warn' && this.roots) {
      const { x0, x1, y } = this.roots;
      const reach = x0 + (x1 - x0) * now.share;
      this.marks.lineStyle(5, 0xff8a2a, 0.9).lineBetween(x0, y - 2, reach, y - 2);
      this.marks.lineStyle(12, 0xff8a2a, 0.25).lineBetween(x0, y - 2, reach, y - 2);
    }
    if (now.kind === 'search') {
      // Its eyes' beam, swinging across the forest from its face.
      const cam = this.scene.cameras.main;
      const eye = { x: this.body.x + 0.06 * GIANT.look.height, y: this.body.y - 0.62 * GIANT.look.height };
      const swing = Math.sin(now.share * Math.PI * 2) * GIANT.search.angle;
      const aimX = cat.x - cam.scrollX + swing * this.screen.w * 0.5, aimY = cat.body.bottom - cam.scrollY;
      const half = (GIANT.search.beamWidth * TILE) / 2;
      this.beam.fillStyle(BEAM.color, BEAM.alpha).fillTriangle(eye.x, eye.y, aimX - half, aimY, aimX + half, aimY);
    }
  }

  // A throw: from its hand to the ring, rising in an arc, growing as it comes out of the background.
  throwAt(aim, { picture, bridge } = {}) {
    if (!aim) return;
    const t = GIANT.throw;
    const name = picture ?? t.pictures[Math.floor(Math.random() * t.pictures.length)];
    const from = this.handInWorld();
    const look = this.scene.add.image(from.x, from.y, giantKey(name)).setDepth(GIANT.look.depth + 0.1).setScale(t.from);
    this.flying.push({ look, from, to: aim, s: 0, flightS: bridge ? GIANT.bridge.flightS : t.flightS, bridge, name });
    this.scene.audio.playSfx('maceWhoosh');
  }

  updateFlying(s, cat) {
    const t = GIANT.throw;
    for (const f of [...this.flying]) {
      f.s += s;
      const k = Math.min(1, f.s / f.flightS);
      const x = f.from.x + (f.to.x - f.from.x) * k;
      const y = f.from.y + (f.to.y - f.from.y) * k - Math.sin(k * Math.PI) * t.arc;
      const size = f.bridge ? t.from + (f.bridge.scale - t.from) * k : t.from + (t.to - t.from) * k;
      f.look.setPosition(x, y).setScale(size).setAngle(f.bridge ? (1 - k) * 180 : k * 540);
      // Out of the background, into the level, halfway.
      if (k > 0.5) f.look.setDepth(f.bridge ? 2.5 : 6.2).clearTint();
      else f.look.setTint(GIANT.look.tint);
      if (k < 1) continue;
      this.flying.splice(this.flying.indexOf(f), 1);
      if (f.bridge) { this.layLog(f); continue; }
      this.land(f, cat);
    }
  }

  land(f, cat) {
    const { scene } = this;
    const { x, y } = f.to;
    scene.cameras.main.shake(...SHAKE.land);
    scene.audio.playSfx(f.name === 'branch' ? 'smash' : 'boom');
    scene.effects.dust(x, y, 12);
    const near = Math.hypot(cat.body.center.x - x, Math.min(Math.abs(cat.body.bottom - y), Math.abs(cat.body.center.y - y)));
    if (near < GIANT.throw.radius + cat.body.halfWidth) this.hurt(x);
    const burst = scene.add.image(x, y + 6, giantKey('dirt-burst')).setOrigin(0.5, 1).setDepth(6.1).setScale(0.6);
    this.debris.push({ look: burst, s: 0 });
    f.look.setPosition(x, y).setAngle(0).setOrigin(0.5, 0.9);
    this.debris.push({ look: f.look, s: 0 });
    this.aim = null;
  }

  updateDebris(s) {
    for (const d of [...this.debris]) {
      d.s += s;
      d.look.setAlpha(Math.max(0, 1 - d.s / GIANT.throw.debrisS));
      if (d.s >= GIANT.throw.debrisS) { d.look.destroy(); this.debris.splice(this.debris.indexOf(d), 1); }
    }
  }

  // A set piece: a log thrown across a gap; it lands as a bridge.
  throwLog(bridge) {
    const x = ((bridge.from + bridge.to + 1) / 2) * TILE, y = bridge.row * TILE;
    const tex = this.scene.textures.get(giantKey(GIANT.bridge.picture)).getSourceImage();
    const scale = ((bridge.to - bridge.from + 1.6) * TILE) / tex.width;
    this.throwAt({ x, y }, { picture: GIANT.bridge.picture, bridge: { ...bridge, scale } });
    this.scene.showHint('It threw a log!', 1400);
  }

  layLog(f) {
    const { scene } = this;
    const { bridge } = f;
    f.look.setAngle(0).setOrigin(0.5, 0.35).setPosition(f.to.x, f.to.y).setDepth(2.5);
    scene.cameras.main.shake(...SHAKE.land);
    scene.audio.playSfx('thud');
    scene.effects.dust(f.to.x, f.to.y, 14);
    const w = (bridge.to - bridge.from + 1) * TILE;
    // What he stands on: a still body along its top, solid only from above, as an island.
    const top = bridge.row * TILE;
    const log = scene.add.zone(f.to.x, top + 8, w, 16);
    scene.physics.add.existing(log, true);
    log.body.checkCollision.down = log.body.checkCollision.left = log.body.checkCollision.right = false;
    this.bridges.add(log);
  }

  // The claw: it sweeps along the ground from behind, low: jump over it.
  sweep() {
    if (!this.clawPath) return;
    const { x0, y } = this.clawPath;
    const c = GIANT.claw;
    const arm = this.scene.add.image(x0, y, giantKey('arm')).setOrigin(1, 0.5).setDepth(6.3).setScale(c.scale);
    const look = this.scene.add.image(x0, y, giantKey('hand-claw')).setOrigin(0.15, 0.75).setDepth(6.4).setScale(c.scale);
    this.hand = { look, arm, ...this.clawPath, s: 0, stuck: false, out: false };
    this.scene.audio.playSfx('maceWhoosh');
  }

  updateHand(s, cat, shots) {
    const h = this.hand;
    if (!h) return;
    const c = GIANT.claw;
    if (h.out) {
      // Pulling back out of the screen.
      h.look.x -= 1400 * s; h.arm.x = h.look.x;
      if (h.look.x < h.x0 - 3 * TILE) { h.look.destroy(); h.arm.destroy(); this.hand = null; }
      return;
    }
    if (!h.stuck) {
      h.s += s;
      const k = Math.min(1, h.s / c.sweepS);
      h.look.x = h.x0 + (h.x1 - h.x0) * k;
      h.arm.x = h.look.x;
      h.look.setAngle(Math.sin(k * Math.PI) * -8);
    }
    const box = { left: h.look.x - c.hit.w / 2, right: h.look.x + c.hit.w / 2, top: h.y - c.hit.h, bottom: h.y };
    const b = cat.body;
    const touching = b.right > box.left && b.left < box.right && b.bottom > box.top && b.top < box.bottom;
    if (!h.stuck) { if (touching) this.hurt(h.look.x); return; }
    // Stuck: the cat can hit it. A stomp from above, or his rounds.
    if (touching && b.velocity.y > 0 && b.bottom < box.top + STOMP.fromAbove) {
      cat.setVelocityY(STOMP.bounce);
      this.hitClaw(3);
      return;
    }
    const round = shots.find((r) => r.active && r.x > box.left && r.x < box.right && r.y > box.top - 20 && r.y < box.bottom);
    if (round) { this.spend(round); this.hitClaw(1); }
  }

  hitClaw(worth) {
    const h = this.hand;
    this.scene.effects.impact(h.look.x, h.y - 30);
    h.look.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => { if (h.look.active) h.look.clearTint(); });
    this.scene.audio.playSfx('punch');
    if (this.brain.hitClaw(worth)) this.pullBack(true);
  }

  // Its mistake: the claw slams into the ground at the end of its sweep, and sticks.
  stick() {
    const h = this.hand;
    if (!h) return;
    h.stuck = true;
    h.look.setTexture(giantKey('hand-fist')).setAngle(20);
    this.scene.cameras.main.shake(...SHAKE.stamp);
    this.scene.audio.playSfx('smash');
    this.scene.effects.dust(h.look.x, h.y, 12);
    this.scene.showHint('Its claw is stuck!\nHit it!', 1600);
  }

  pullBack(hurt) {
    if (!this.hand) return;
    this.hand.out = true;
    if (hurt) {
      this.scene.showHint('Ouch! The oak is hurt', 1400);
      this.scene.audio.playSfx('guardianRoar');
    }
  }

  // The root line: the glowing crack along the ground under him, from behind him to past him, on the
  // ground at his feet's level only.
  rootLine(cat, feetRow) {
    const surface = this.groundAt(cat.x, feetRow);
    if (surface === null) { this.roots = null; return; }
    const row = surface / TILE, c = Math.floor(cat.x / TILE);
    const back = Math.floor(GIANT.roots.tiles / 2);
    const cols = [];
    for (let k = c - back; k <= c + GIANT.roots.tiles - back; k++) if (this.ground.getTileAt(k, row) && !this.ground.getTileAt(k, row - 1)) cols.push(k);
    if (!cols.length) { this.roots = null; return; }
    this.roots = { cols, x0: cols[0] * TILE, x1: (cols[cols.length - 1] + 1) * TILE, y: surface };
  }

  burst() {
    if (!this.roots) return;
    const { cols, y } = this.roots;
    for (const k of cols) {
      const look = this.scene.add.image((k + 0.5) * TILE, y + 8, giantKey('spikes-full')).setOrigin(0.5, 1).setDepth(5.6).setScale(0.28, 0.1);
      this.scene.tweens.add({ targets: look, scaleY: 0.34, duration: 120 });
      this.spikes.push(look);
    }
    this.scene.cameras.main.shake(...SHAKE.stamp);
    this.scene.audio.playSfx('smash');
  }

  updateSpikes(cat) {
    if (!this.spikes.length || !this.roots) return;
    const { x0, x1, y } = this.roots;
    const b = cat.body;
    if (b.right > x0 && b.left < x1 && b.bottom > y - GIANT.roots.hitTop && b.top < y) this.hurt(b.center.x);
  }

  clearSpikes() {
    for (const look of this.spikes) this.scene.tweens.add({ targets: look, scaleY: 0, alpha: 0, duration: 200, onComplete: () => look.destroy() });
    this.spikes = [];
    this.roots = null;
  }

  clearAttack() {
    this.aim = null;
    this.clearSpikes();
    if (this.hand) { this.hand.look.destroy(); this.hand.arm.destroy(); this.hand = null; }
    for (const f of this.flying.filter((x) => !x.bridge)) f.look.destroy();
    this.flying = this.flying.filter((x) => x.bridge);
    this.marks?.clear();
    this.beam?.clear();
  }
}

