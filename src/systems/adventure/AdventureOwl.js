import { ONE_WAY, TILE } from '../adventureMap.js';
import { rockLayout } from './rockLayout.js';
import { OWL_CHASE, OWL_FIGHT, owlFxKey, owlPartKey } from '../../data/adventure/owl.js';
import { OwlFlight, aimGuns, facingParts, rollParts } from './owlFlight.js';
import { OWL_MOVES, owlMotion, owlPose, stepOwlMotion } from './owlRig.js';
import { OwlEffects } from './owlEffects.js';
import { OwlSounds } from './owlSounds.js';
import { owlBodyBox } from './owlHitBox.js';
import { AdventureVoices } from './AdventureVoices.js';
import { AdventureOwlets } from './AdventureOwlets.js';
import { AdventureGroundFires } from './AdventureGroundFires.js';

// The Storm Owl chasing the cat through a level (data/adventure/owl.js): the same owl as on the preview
// page (owl-preview.html), its flight (owlFlight.js), body (owlRig.js) and effects (owlEffects.js),
// drawn in the level and hurting the cat. The scene calls update every frame, and respawned() when the
// cat is back at his checkpoint.
//
// It flies along with the camera: its flight works in the camera's view (px from its top left, at the
// world's scale), and this puts it in the world where the view is. Its feathers and effects stay put
// in the world as the view moves (pan). It chases between the level's `from` and `to` columns: it
// flies in from behind him as he passes `from`, and off as he passes `to`. Mostly it trails him far
// away in the background (drawn behind the level); it comes forward to attack only in the level's
// `attacks` stretches.
//
// At the level's fight places (AdventureOwlFight.js) it FIGHTS him (startFight): its free flight, with
// the fight's own behaviours and mistakes (data/adventure/owl.js, OWL_FIGHT.stages), its rams crashing
// into the place's stones. Its body is then something his claws and rounds can hit (`asBoss`, for
// AdventureMoves, as a boss is): a hit counts only in its weak moments (OwlFlight.hit), and tells
// onHit. Won, it flies off (endFight), and comes back to chase him, or, beaten, is gone.
//
// Called to (summonOwlets, the owner's idea, 2026-11-29), it commands its little owls
// (AdventureOwlets.js): from the background it orders them in, watches, laughs when one hurts him and
// is embarrassed when one is knocked out; with them all out it charges at him itself, furious.
// In its last fight (the owner's choice, 2026-11-29: the hardest) its feathers and rockets light fires
// where they land (AdventureGroundFires.js), and its last stand (rally) brings its fury, glowing red,
// and little owls fighting beside it.

// Its fury's glow: its colours times this (red), pulsing (how fast, seconds a pulse, and how much).
const FURY = { tint: { r: 255, g: 175, b: 160 }, pulseS: 0.5, pulse: 0.35 };

// Its leaving: how fast it flies off (px a second, across and up).
const LEAVE = { x: 700, y: -260 };

export class AdventureOwl {
  // def: the level's owl ({ from, to }), or none. hurt(fromX): hurts the cat, saying whether it did
  // (not while he's blinking from a hit).
  // onHit: he hit it in a fight (its weak moment). onImpact(x, y): in a fight, one of its rockets or
  // storm feathers landed there (world px, on the top of what's there), to break islands.
  constructor(scene, def, { hurt, groundLayer, onHit = () => {}, onImpact = () => {} }) {
    this.def = def;
    if (!def) return;
    this.scene = scene;
    this.hurt = hurt;
    this.onHit = onHit;
    this.onImpact = onImpact;
    this.fight = null; // fighting: { stones (world px: [{ left, right }]) }
    this.gone = false; // beaten: it never comes back
    // Its body, for his claws and rounds in its fights (if the level has any): a box over its middle,
    // on only while it fights.
    this.body = null;
    if (def.fights) {
      this.body = scene.add.zone(0, 0, 10, 10);
      scene.physics.add.existing(this.body);
      this.body.body.setAllowGravity(false).setEnable(false);
      const owl = this;
      // His claws, blasts and bolt reach its little owls too (strikeParts, as a boss's parts).
      this.asBoss = { sprite: this.body, brain: { get isDefeated() { return !owl.fight; } }, takeHit: () => this.struck(),
        strikeParts: (kind, box, seen) => owl.owlets?.strike(box, seen) ?? false };
    }
    this.groundLayer = groundLayer;
    this.parts = scene.cache.json.get('owl-parts').parts;
    this.pools = { owl: [], shots: [], back: [], front: [] };
    this.flight = null; // flying: its brain, from when it comes in
    this.leaving = false;
    this.wait = 0; // seconds before it may come (back)
    // Its sounds: its effects through the game's own sounds, its voice recorded (owlSounds.js).
    const audio = scene.audio;
    this.voices = new AdventureVoices(() => (audio?.ctx ? { ctx: audio.ctx, bus: audio.soundBus } : null));
  }

  // Back at his checkpoint after a lost heart: it's gone, and comes back after a moment.
  respawned() {
    if (!this.def) return;
    this.flight = null;
    this.leaving = false;
    this.fight = null;
    this.body?.body.setEnable(false);
    this.dismissOwlets();
    this.fires?.clear();
    this.wait = this.gone ? Infinity : OWL_CHASE.afterRespawnS;
    this.voices.hush();
    for (const pool of Object.values(this.pools)) for (const img of pool) img.setVisible(false);
  }

  // The camera's view of the world.
  get view() { return this.scene.cameras.main.worldView; }

  // The screen's size in the world's px: from the camera itself, as its view isn't measured till it
  // first draws (starting a level at the owl, ?at=owlStart, it came in thinking the screen 0 wide).
  get screen() {
    const cam = this.scene.cameras.main;
    return { w: cam.width / cam.zoom, h: cam.height / cam.zoom };
  }

  // Where the ground is under x (px in the view): the top of the first tile in that column (the
  // ground, or an island) under the view's top, or only from `below` down (px in the view: what's
  // higher, an island over the cat, doesn't count); none over a gap.
  // through: past floating islands (its storm's feathers fall through them), but not a stone's top
  // (a rock's hidden island cells: the rock itself is solid).
  groundAt(x, below = -Infinity, through = false) {
    const v = this.view, col = Math.floor((v.x + x) / TILE);
    const top = Math.max(0, Math.floor(v.y / TILE), Math.ceil((v.y + below) / TILE)), rows = this.groundLayer.tilemap.height;
    for (let row = top; row < rows; row++) {
      const tile = this.groundLayer.getTileAt(col, row);
      if (!tile || tile.index < 0) continue;
      if (through && ONE_WAY.has(tile.index) && !this.rockTops.has(`${col},${row}`)) continue;
      return row * TILE - v.y;
    }
    return null;
  }

  // The cells of the rocks' tops (the island cells mapBuilder's rock() lays along them, and the level's
  // other hidden ledges), solid to what falls through islands.
  get rockTops() {
    if (!this.rockCells) {
      const { level } = this.scene, cells = new Set();
      const add = (a, b, row) => { for (let c = a; c <= b; c++) cells.add(`${c},${row}`); };
      for (const rock of level.rocks ?? []) for (const { row, from, to } of rockLayout(rock).tops) add(from, to, row);
      for (const { cols: [a, b], row } of level.hiddenTiles ?? []) add(a, b, row);
      this.rockCells = cells;
    }
    return this.rockCells;
  }

  // A fight: in it flies from the right, near, to fight with stage's behaviours and mistakes. stones:
  // the place's stones (world px: [{ left, right }]), for its rams to crash into.
  // arena: the place's edges (world px: { left, right }), for its storm to cover it all.
  startFight(stage, stones, arena = null) {
    const v = this.view, S = OWL_FIGHT.stages[stage];
    this.fight = { stones, arena };
    this.leaving = false;
    this.flight = new OwlFlight({
      view: this.screen, ground: (x, below, through) => this.groundAt(x, below, through), mistakes: true,
      order: S.order, patterns: S.patterns, enraged: Boolean(S.enraged), weak: S.weak ?? 1, start: { x: this.screen.w + 160, y: this.screen.h * 0.25 },
    });
    this.fires?.clear();
    if (S.groundFire) this.fires ??= new AdventureGroundFires(this.scene, { hurt: (fromX) => this.hurt(fromX) });
    this.burns = Boolean(S.groundFire);
    this.effects ??= new OwlEffects();
    this.sounds ??= new OwlSounds();
    this.motion ??= owlMotion();
    this.voices.load('owl');
    this.last = { x: v.x, y: v.y };
  }

  // A fight won: it flies off hurt; back to chase him after a while. Beaten (the last), its defeat
  // plays out (owlFlight.js, defeat: knocked out, on its back, then off into the distance), and it's
  // gone for good.
  endFight(beaten) {
    this.fight = null;
    this.gone = beaten;
    this.body?.body.setEnable(false);
    this.dismissOwlets();
    if (beaten && this.flight) this.flight.defeat();
    else this.leaving = true;
  }

  // An island under its stuck feathers broke (world px: from left to right, its top at y): they fall.
  dropFeathers(left, right, y) {
    const v = this.view;
    this.fires?.putOut(left, right, y); // its fires on the island go with it
    this.flight?.dropStuck(left - v.x, right - v.x, y - v.y);
  }

  // In a fight: it calls its little owls, once it's done what it's doing (OwlFlight.summon).
  summonOwlets() { this.flight?.summon(); }

  // They're sent in (its order given): they fight him; it hears how it goes.
  // (rally: its last stand, they fight beside it: nothing to release it from when they're out.)
  sendOwlets({ squad = {}, rally = false } = {}) {
    this.dismissOwlets();
    this.owlets = new AdventureOwlets(this, {
      squad,
      onScored: () => this.flight?.cheer('laugh'),
      onOut: () => this.flight?.cheer('embarrassed'),
      onCleared: () => { if (!rally) this.flight?.release(); this.dismissOwlets(); },
    });
  }

  // Its last stand: once it's done what it's doing, its fury; then its little owls (`squad`: their
  // settings) fight beside it.
  rally(squad) {
    this.rallySquad = squad;
    this.flight?.rally();
  }

  dismissOwlets() {
    this.owlets?.destroy();
    this.owlets = null;
  }

  // His claws or a round reached its body in a fight: a hit, if it's in a weak moment.
  struck() {
    if (this.fight && this.flight?.hit()) this.onHit();
  }

  // In it comes, from behind him (off the left of the view), far away.
  start() {
    const v = this.view;
    this.flight = new OwlFlight({ view: this.screen, ground: (x, below, through) => this.groundAt(x, below, through), mistakes: false, chase: true, start: { x: -200, y: this.screen.h * 0.22 } });
    this.effects = new OwlEffects();
    this.sounds = new OwlSounds();
    this.voices.load('owl');
    this.motion = owlMotion();
    this.last = { x: v.x, y: v.y };
    this.leaving = false;
  }

  update(ms, cat) {
    if (!this.def) return;
    const s = ms / 1000, col = cat.x / TILE;
    this.wait = Math.max(0, this.wait - s);
    if (!this.flight && !this.wait && !this.gone && col >= this.def.from && col < this.def.to) this.start();
    if (!this.flight) return;
    if (col >= this.def.to && !this.fight && !this.flight.defeated) this.leaving = true;
    const v = this.view, size = OWL_CHASE.size;
    // The view moved: its feathers and effects stay where they are in the world.
    this.flight.pan(v.x - this.last.x, v.y - this.last.y);
    this.effects.pan(v.x - this.last.x, v.y - this.last.y);
    this.owlets?.squad.pan(v.x - this.last.x, v.y - this.last.y);
    this.last = { x: v.x, y: v.y };

    // Its flight (or its leaving: off up and away, then gone).
    const catX = cat.x - v.x, catY = cat.body.center.y - v.y;
    let f;
    if (this.leaving) {
      // It turns to the way it flies off (right) as it always turns, never flipping at once.
      this.flight.face(1);
      const shape = this.flight.turnShape(s);
      f = { ...this.lastFlight, x: this.lastFlight.x + LEAVE.x * s, y: this.lastFlight.y + LEAVE.y * s, harmful: false, events: [], shots: [], move: 'fly', moveS: this.lastFlight.moveS + s,
        facing: 1, shown: shape.wide < 0 ? -1 : 1, ...shape, burst: this.flight.puff };
      this.flight.puff = false;
      if (f.x > v.width + 400) {
        // Off the screen: gone at the chase's end or beaten; after a fight, back after a while.
        const after = this.gone || col >= this.def.to ? Infinity : OWL_FIGHT.comeS;
        this.respawned();
        this.wait = after;
        return;
      }
    } else if (this.fight) {
      this.flight.stones = this.fight.stones.map((st) => ({ left: st.left - v.x, right: st.right - v.x })); // its rams crash into them
      this.flight.arena = this.fight.arena && { left: this.fight.arena.left - v.x, right: this.fight.arena.right - v.x }; // its storm covers it
      f = this.flight.update(s, { catX, catY });
    } else {
      const attacks = !this.def.attacks || this.def.attacks.some(([a, b]) => col >= a && col <= b);
      f = this.flight.update(s, { catX, catY, attacks });
    }
    this.lastFlight = f;
    this.effects.update(s, f, { ground: (x) => this.groundAt(x), scale: size });
    for (const cue of this.sounds.update(s, f)) {
      if (cue.voice) this.voices.play('owl', cue.voice, { volume: cue.volume });
      else this.scene.audio?.playSfx(cue.sfx, cue.volume);
    }
    // Its order to its little owls: in they come (beside it, in its last stand).
    const order = f.events.find((e) => e.type === 'order');
    if (order) this.sendOwlets(order.rally ? { squad: this.rallySquad, rally: true } : {});
    // Its fury: a scream, the screen shaking.
    if (f.events.some((e) => e.type === 'fury')) {
      this.voices.play('owl', 'angry');
      this.scene.cameras.main.shake(400, 0.006);
    }
    // In its last fight: fires where its burning feathers and rockets land (not its storm's).
    if (this.fight && this.burns) for (const e of f.events) {
      if ((e.type === 'boom' && e.on !== 'cat') || (e.type === 'stick' && !e.storm)) this.fires.light(v.x + e.x, v.y + e.y);
    }
    this.fires?.update(s, cat); // (after a fight, they burn out)
    this.owlets?.update(s, cat);
    // Its ram crashing into a stone: a rune stone cracks (AdventureRuneStones.js).
    for (const e of f.events) if (e.type === 'crash' && e.into === 'stone') this.scene.runeStones?.crack(v.x + e.x, v.x + f.x);
    // In a fight, where its rockets and storm feathers land (they break islands).
    if (this.fight) for (const e of f.events) {
      if ((e.type === 'boom' && e.on !== 'cat') || (e.type === 'stick' && e.storm)) this.onImpact(v.x + e.x, v.y + e.y);
    }
    // Beaten, and its defeat played out: gone for good.
    if (f.events.some((e) => e.type === 'gone')) {
      this.respawned();
      this.wait = Infinity;
      return;
    }

    // Does it hurt the cat? Its body as it dives or charges, or a flying feather's tip in his box.
    const b = cat.body, box = { left: b.left - v.x, right: b.right - v.x, top: b.top - v.y, bottom: b.bottom - v.y };
    const inCat = (x, y, pad) => x > box.left - pad && x < box.right + pad && y > box.top - pad && y < box.bottom + pad;
    const shot = f.shots.findIndex((sh) => sh.harmful && inCat(sh.x + Math.cos(sh.angle) * sh.reach, sh.y + Math.sin(sh.angle) * sh.reach, OWL_CHASE.feather));
    const body = f.harmful && inCat(f.x, f.y, (OWL_CHASE.body / 2) * size * f.size);
    if ((shot >= 0 || body) && this.hurt(v.x + f.x)) {
      if (shot >= 0) this.flight.takeShot(shot);
      this.flight.scored();
    }
    const owl = this.draw(f, v, cat, s);
    // In a fight, its body is there to be hit (near, not far in the background).
    if (this.body) this.placeBody(f, v, owl);
  }

  // Its body's box, round its pictures as they're drawn now (owlHitBox.js: legs and talons too, not
  // its wings), on while it fights near.
  placeBody(f, v, owl) {
    const box = owlBodyBox(owl);
    const on = Boolean(this.fight) && !f.far && Boolean(box);
    this.body.body.setEnable(on);
    if (!on) return;
    const w = box.right - box.left, h = box.bottom - box.top;
    this.body.setSize(w, h);
    this.body.body.setSize(w, h, true);
    this.body.body.reset(v.x + (box.left + box.right) / 2, v.y + (box.top + box.bottom) / 2);
  }

  // Its fury's glow now: red, pulsing.
  furyGlow() {
    const k = 1 - FURY.pulse * (0.5 + 0.5 * Math.sin((this.scene.time.now / 1000 / FURY.pulseS) * Math.PI * 2)); // always red, more and less
    const towards = (c) => Math.round(255 - (255 - FURY.tint[c]) * k);
    return { r: towards('r'), g: towards('g'), b: towards('b') };
  }

  // Draws it: its body's parts, its feathers, its effects behind and in front. Returns its parts.
  draw(f, v, cat, s) {
    const size = OWL_CHASE.size, drawSize = size * f.size, D = OWL_CHASE.depth;
    const m = OWL_MOVES[f.move], pose = aimGuns(m.pose(f.moveS % m.loop), f); // its guns pointing where it'll shoot
    const way = f.shown < 0 ? -1 : 1; // the way it's drawn now (mid-spin, maybe still the old way)
    const lookAt = { x: ((cat.x - v.x - f.x) / drawSize) * way, y: (cat.body.center.y - v.y - f.y) / drawSize };
    const life = stepOwlMotion(this.motion, { bob: pose.bob, x: (f.x / drawSize) * way, y: f.y / drawSize, headAngle: pose.head?.angle ?? 0, lookAt, head: pose.head, burst: pose.burst || f.burst, way }, s);
    const owl = rollParts(facingParts(owlPose(this.parts, pose, undefined, f.moveS, lookAt, life), f.facing, f.wide ?? 1, f.tall ?? 1), f.roll ?? 0).map((p) => {
      const picture = this.parts[p.key];
      return { key: p.key, w: picture.w, h: picture.h, texture: owlPartKey(p.key), x: f.x + p.x * drawSize, y: f.y + p.y * drawSize, rotation: p.rotation, scaleX: p.scaleX * drawSize, scaleY: p.scaleY * drawSize,
        origin: { x: p.pivot.x / picture.w, y: p.pivot.y / picture.h }, alpha: p.alpha ?? 1, tint: shaded(p.shade ?? 1, f.furious ? this.furyGlow() : null) };
    });
    const fx = this.effects.list().map((e) => ({ texture: owlFxKey(e.key), x: e.x, y: e.y, rotation: e.rotation, scaleX: e.scaleX, scaleY: e.scaleY, alpha: e.alpha, add: e.add, layer: e.layer }));
    const shots = f.shots.map((sh) => ({ texture: owlPartKey(sh.key), x: sh.x, y: sh.y, rotation: sh.rotation, scaleX: size * sh.scale, scaleY: size * sh.scale, alpha: sh.alpha }));
    // Far away, it and its effects are in the background, behind the level.
    const far = f.far;
    this.put('back', fx.filter((e) => e.layer === 'back'), far ? D.far - 0.02 : D.back, v);
    this.put('owl', owl, far ? D.far : D.owl, v);
    this.put('shots', shots, D.shots, v);
    this.put('front', fx.filter((e) => e.layer === 'front'), far ? D.far + 0.02 : D.front, v);
    return owl; // its parts as drawn (view px), for its body's box
  }

  // Shows a list of pictures (in the view's px) with a pool of images, reused frame to frame.
  put(name, list, depth, v) {
    const pool = this.pools[name];
    list.forEach((it, i) => {
      const img = pool[i] ?? (pool[i] = this.scene.add.image(0, 0, it.texture));
      img.setDepth(depth).setTexture(it.texture).setPosition(v.x + it.x, v.y + it.y).setRotation(it.rotation).setScale(it.scaleX, it.scaleY)
        .setOrigin(it.origin?.x ?? 0.5, it.origin?.y ?? 0.5).setAlpha(it.alpha).setBlendMode(it.add ? 'ADD' : 'NORMAL').setVisible(true);
      if (it.tint != null && it.tint !== 0xffffff) img.setTint(it.tint); else img.clearTint();
    });
    for (let i = list.length; i < pool.length; i++) pool[i].setVisible(false);
  }
}

// Its tint: darker for its far side (shade, 0 to 1), times its fury's glow, if it's furious ({ r, g, b }).
// It's solid however far away it is (the owner's wish: never see-through or washed out).
function shaded(shade, glow = null) {
  const c = (k) => Math.round(shade * (glow ? glow[k] : 255));
  return (c('r') << 16) | (c('g') << 8) | c('b');
}
