import { TILE } from '../adventureMap.js';
import { SHAFT, SHAFT_LINES } from '../../data/adventure/risingShaft.js';
import { FLOAT } from './pools.js';
import { WATERFALL } from '../../data/adventure/millArt.js';
import { crackRaft, dropAllowed, helperAim, helpersAt, helperWait, roccoStep, shaftProgress, shaftWater, stoneFallMs, stonePace } from './risingShaft.js';

// The Rising Shaft in a level (data/adventure/risingShaft.js; its rules systems/adventure/
// risingShaft.js): the water filling the shaft once Sidi has turned its lever and Pix is on the raft,
// Rocco walking his beam over it after Pix and dropping stones, joined halfway up by his two helper
// rats bringing more (each stone first held up, still, its shadow on the raft or the water under it:
// where it'll land), the stones smashing on the raft (cracking it), on Pix, on the shelves (cover, for
// a moment) or in the water; and Rocco and his helpers running off at the top. The raft
// is a platform (systems/AdventurePlatforms.js, a float with steer: true). The scene makes it, calls
// update every frame, leverPulled when Sidi's job turns the lever, and respawned when Pix is sent
// back to a checkpoint. Rocco, his helpers, his beam and the stones are drawn in code: stand-ins
// until the owner's art (the look: images/previews/tower-trap.png).

const DEPTH = { wall: 1.5, beam: 2.3, helper: 2.34, rocco: 2.35, stone: 5.2, shadow: 2.45 };
const LOOK = { wall: 0x3b332c, brick: 0x2c2520, beam: 0x6b4a2b, beamDark: 0x3e2a17, rope: 0x8a6a44, stone: 0x8d8478, stoneDark: 0x5f574d, shadow: 0x1b1b1b, crack: [0xffffff, 0xd9c2a0, 0xa88b66] };
// Rocco and his helpers' stand-ins: their size (px), and how far over their heads they hold a stone.
const ROCCO = { key: 'rocco-stand-in', w: 64, h: 92, holdUp: 30 };
const HELPER = { key: 'rat-helper-stand-in', w: 48, h: 64, holdUp: 26, carry: 18 }; // carry: a stone's height on his shoulder, under his head
const STONE_KEY = 'shaft-stone';
// The water pouring in while it rises: down the shaft's right side, from its top to the water, as
// wide as `width` (px), the world's waterfall pictures (fall-middle, fall-head, fall-splash).
const POUR = { width: 110, depth: 1.62, fadeMs: 800 };

export class AdventureRisingShaft {
  // art: the level's pictures. pools: the scene's AdventurePools. platforms: its platforms (the
  // raft). hurt(fromX): a stone on Pix. hint(text, ms): a line on screen.
  constructor(scene, level, { pools, platforms, hurt, hint }) {
    const def = level.shaft;
    this.scene = scene;
    this.def = def;
    this.platforms = platforms;
    this.hurt = hurt;
    this.hint = hint;
    this.pool = pools.pools[def.pool];
    this.surface = level.pools[def.pool].surface;
    this.state = 'still'; // 'still' (waiting), 'rising', 'top' (Rocco gone)
    this.levered = false;
    this.ms = 0;
    this.stones = [];
    this.sinceDrop = Infinity; // ms since the last stone was let go (SHAFT.stone.gapMs)
    this.hitsLeft = SHAFT.raftHits;
    makeStandIns(scene);
    const [c0, c1] = def.cols;
    this.drawWall(c0, c1, level.pools[def.pool].bottom);
    this.drawBeam(c0, c1);
    this.roccoY = def.beamRow * TILE;
    this.rocco = scene.add.image(((c0 + c1 + 1) / 2) * TILE, this.roccoY, ROCCO.key).setOrigin(0.5, 1).setDepth(DEPTH.rocco);
    // Everyone who drops stones: Rocco, then his helpers (off the beam's right end until they come).
    this.minX = c0 * TILE + 32;
    this.maxX = (c1 + 1) * TILE - 32;
    this.home = (c1 + 1) * TILE - 12;
    this.throwers = [
      { kind: 'rocco', look: this.rocco, size: ROCCO },
      ...Array.from({ length: SHAFT.helpers.count }, (_, i) => ({
        kind: 'helper', i, size: HELPER,
        look: scene.add.image(this.home, this.roccoY, HELPER.key).setOrigin(0.5, 1).setDepth(DEPTH.helper),
      })),
    ];
    this.resetThrowers();
    this.makePour(level, (c1 + 0.5) * TILE - POUR.width / 2);
  }

  // The waterfall that fills the shaft: hidden until the water rises, its foot on the water.
  makePour(level, x) {
    const { scene } = this;
    const art = (name) => scene.art(name);
    if (!scene.textures.exists(art('fall-middle'))) return;
    const own = scene.textures.get(art('fall-middle')).getSourceImage().width;
    const topY = this.def.top * TILE;
    this.pour = {
      flow: scene.add.tileSprite(x, topY, POUR.width, 1, art('fall-middle')).setOrigin(0.5, 0).setDepth(POUR.depth).setTileScale(POUR.width / own, 1),
      head: scene.textures.exists(art('fall-head')) ? scene.add.image(x, topY - 20, art('fall-head')).setOrigin(0.5, 0).setDepth(POUR.depth + 0.01).setDisplaySize(POUR.width, 60) : null,
      splash: scene.textures.exists(art('fall-splash')) ? scene.add.image(x, 0, art('fall-splash')).setOrigin(0.5, 1).setDepth(POUR.depth + 0.02) : null,
    };
    this.showPour(0);
  }

  showPour(alpha) {
    if (!this.pour) return;
    for (const part of Object.values(this.pour)) part?.setAlpha(alpha * WATERFALL.alpha);
  }

  // Each frame it pours: from the top down to the water, its water running down.
  placePour(ms) {
    if (!this.pour) return;
    const { flow, splash } = this.pour;
    flow.setSize(flow.width, Math.max(1, this.pool.surfaceY - flow.y));
    flow.tilePositionY -= (WATERFALL.speed * ms) / 1000;
    splash?.setY(this.pool.surfaceY + 10);
  }

  /** Sidi turned the lever at the top: the water starts once he's on the raft. */
  leverPulled() {
    this.levered = true;
  }

  // ----- Each frame -----

  update(ms, cat) {
    const raft = this.platforms.steeredRaft;
    if (!raft) return;
    if (this.state === 'still' && this.levered && this.platforms.riding === raft) {
      this.state = 'rising';
      this.ms = 0;
      this.hint(SHAFT_LINES.start, 2400);
      this.showPour(1);
      this.scene.audio.playSfx('splash');
    }
    if (this.state === 'rising') {
      this.ms += ms;
      const row = shaftWater(this.surface, this.def.top, this.ms);
      this.pool.surfaceY = row * TILE + FLOAT.ride; // as a pool carrying a raft has it (pools.js waterY)
      this.placePour(ms);
      if (row <= this.def.top) this.reachTop();
      else this.throwing(ms, shaftProgress(this.surface, this.def.top, row), cat, raft);
    }
    this.fall(ms, cat, raft);
  }

  // ----- The stones -----
  // Each thrower walks to a spot, stops, lifts a stone over his head (the warning: its shadow under
  // it, where it'll land) and lets it drop straight down. Rocco follows Pix and lifts one every so
  // often; each helper, once they've come, runs in from the beam's right end with a stone to a spot
  // just to one side of Pix, and back for another. No two stones are let go too close together.
  throwing(ms, u, cat, raft) {
    const { everyMs, warnMs } = stonePace(u);
    this.sinceDrop += ms;
    if (helpersAt(u) && !this.helpersCame) {
      this.helpersCame = true;
      this.hint(SHAFT_LINES.helpers, 1800);
    }
    for (const t of this.throwers) {
      if (t.held) { this.holding(t, ms, raft); continue; }
      if (t.kind === 'rocco') {
        t.look.x = roccoStep(t.look.x, Math.max(this.minX, Math.min(this.maxX, cat.x)), ms);
        t.look.setFlipX(cat.x < t.look.x);
        t.waitMs -= ms;
        if (t.waitMs <= 0) { t.waitMs = everyMs; this.lift(t, warnMs, raft); }
      } else if (t.i < helpersAt(u)) {
        this.helping(t, ms, u, warnMs, cat, raft);
      }
    }
  }

  // A helper: waiting off the beam, running in with a stone, or running back for another.
  helping(t, ms, u, warnMs, cat, raft) {
    const step = SHAFT.helpers.speed * (ms / 1000);
    if (t.state === 'away') {
      t.waitMs -= ms;
      if (t.waitMs > 0) return;
      t.state = 'in';
      t.look.setVisible(true).setX(this.home);
      t.carried = this.scene.add.image(t.look.x, 0, STONE_KEY).setDepth(DEPTH.stone);
    }
    const target = t.state === 'in' ? helperAim(cat.x, t.i, this.minX, this.maxX) : this.home;
    t.look.x += Math.max(-step, Math.min(step, target - t.look.x));
    t.look.setFlipX(target < t.look.x || (t.state === 'in' && Math.abs(target - t.look.x) < 1 && cat.x < t.look.x));
    t.carried?.setPosition(t.look.x, t.look.y - HELPER.h + HELPER.carry);
    if (Math.abs(target - t.look.x) > 1) return;
    if (t.state === 'in') {
      t.state = 'back';
      this.lift(t, warnMs, raft, t.carried);
      t.carried = null;
    } else {
      t.state = 'away';
      t.look.setVisible(false);
      t.waitMs = helperWait(u);
    }
  }

  // He stops and lifts a stone over his head; its shadow shows where it'll land.
  lift(t, warnMs, raft, look = this.scene.add.image(0, 0, STONE_KEY).setDepth(DEPTH.stone)) {
    const x = t.look.x;
    look.setPosition(x, t.look.y - t.size.h - t.size.holdUp);
    const shadow = this.scene.add.ellipse(x, this.landY(x, raft), SHAFT.stone.size * 1.2, 12, LOOK.shadow, 0.45).setDepth(DEPTH.shadow);
    this.scene.tweens.add({ targets: shadow, scaleX: { from: 0.4, to: 1 }, duration: warnMs + stoneFallMs(raft.body.top - this.roccoY) });
    t.held = { look, shadow, ms: warnMs };
  }

  // Holding it up, still; when the warning's over (and the last stone's far enough gone), he lets go.
  holding(t, ms, raft) {
    const { held } = t;
    held.ms -= ms;
    held.shadow.setY(this.landY(held.look.x, raft));
    if (held.ms > 0 || !dropAllowed(this.sinceDrop)) return;
    t.held = null;
    this.sinceDrop = 0;
    this.stones.push({ look: held.look, shadow: held.shadow, vy: 0 });
  }

  // Where a stone at x lands: on a shelf if one's in its way, else on the raft if it's under it, else
  // on the water.
  landY(x, raft) {
    const over = raft.body.enable && x > raft.body.left && x < raft.body.right;
    const below = over ? raft.body.top + 4 : this.pool.surfaceY;
    for (let row = this.def.beamRow + 1; row * TILE < below; row++) {
      if (this.scene.groundLayer.getTileAtWorldXY(x, row * TILE)) return row * TILE + 4;
    }
    return below;
  }

  // Everyone back where they start: Rocco in the middle of his beam, his helpers off it, nothing held.
  resetThrowers() {
    for (const t of this.throwers) {
      for (const look of [t.held?.look, t.held?.shadow, t.carried]) look?.destroy();
      t.held = null;
      t.carried = null;
      if (t.kind === 'rocco') {
        t.waitMs = SHAFT.stone.everyMs[0];
      } else {
        t.state = 'away';
        t.waitMs = t.i * SHAFT.helpers.everyMs[0] * 0.5; // one after the other
        t.look.setVisible(false).setX(this.home);
      }
    }
    this.helpersCame = false;
    this.sinceDrop = Infinity;
  }

  // Each stone falls: on Pix, a heart; on the raft, a crack (the last breaks it); in the water, a splash.
  fall(ms, cat, raft) {
    const dt = ms / 1000;
    const r = SHAFT.stone.size / 2;
    for (const stone of [...this.stones]) {
      stone.vy += SHAFT.stone.gravity * dt;
      stone.look.y += stone.vy * dt;
      stone.look.angle += 240 * dt;
      const { x, y } = stone.look;
      const b = cat.body;
      if (x + r > b.left && x - r < b.right && y + r > b.top && y - r < b.bottom) {
        this.hurt(x);
        this.shatter(stone);
      } else if (raft.body.enable && y + r >= raft.body.top && x > raft.body.left && x < raft.body.right) {
        this.crack(raft, x);
        this.shatter(stone);
      } else if (this.scene.groundLayer.getTileAtWorldXY(x, y + r)) {
        this.shatter(stone); // on a shelf: cover, for a moment, as the water lifts him past it
      } else if (y >= this.pool.surfaceY) {
        this.scene.pools.splash(this.pool, x);
        this.shatter(stone, false);
      }
    }
  }

  crack(raft, x) {
    const { scene } = this;
    this.hitsLeft = crackRaft(this.hitsLeft);
    scene.audio.playSfx('islandCrack');
    scene.effects.dust(x, raft.body.top, 5);
    if (this.hitsLeft === 0) {
      scene.audio.playSfx('islandBreak');
      this.hint(SHAFT_LINES.broke, 1600);
      this.platforms.breakRaft(raft);
      return;
    }
    raft.setTint(LOOK.crack[SHAFT.raftHits - this.hitsLeft] ?? LOOK.crack.at(-1));
    scene.tweens.add({ targets: raft, angle: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => raft.setAngle(0) });
    if (this.hitsLeft === 1) this.hint(SHAFT_LINES.cracked, 1400);
  }

  shatter(stone, dust = true) {
    if (dust) this.scene.effects.dust(stone.look.x, stone.look.y, 4);
    stone.look.destroy();
    stone.shadow.destroy();
    this.stones.splice(this.stones.indexOf(stone), 1);
  }

  // The water's at the top: Rocco, out of stones, runs off along his beam and away.
  reachTop() {
    this.state = 'top';
    if (this.pour) this.scene.tweens.add({ targets: Object.values(this.pour).filter(Boolean), alpha: 0, duration: POUR.fadeMs });
    for (const t of this.throwers) for (const look of [t.held?.look, t.held?.shadow, t.carried]) look?.destroy();
    this.hint(SHAFT_LINES.end, 2600);
    const away = (this.def.cols[1] + 8) * TILE;
    const runners = this.throwers.filter((t) => t.look.visible).map((t) => t.look);
    for (const look of runners) look.setFlipX(false);
    this.scene.tweens.add({ targets: runners, x: away, duration: SHAFT.rocco.runMs, ease: 'Quad.easeIn' });
    this.scene.tweens.add({ targets: runners, alpha: 0, delay: SHAFT.rocco.runMs * 0.6, duration: SHAFT.rocco.runMs * 0.4 });
  }

  /** Pix is back at a checkpoint: unless it's done, the water's down again, the raft mended (the platforms put it back), and it all waits for him on the raft. */
  respawned() {
    if (this.state === 'top') return;
    this.state = 'still';
    this.ms = 0;
    this.pool.surfaceY = this.surface * TILE + FLOAT.ride;
    this.showPour(0);
    this.hitsLeft = SHAFT.raftHits;
    this.resetThrowers();
    for (const stone of [...this.stones]) this.shatter(stone, false);
  }

  // The tower's inside: a dark wall of stone blocks behind the shaft, from Rocco's beam to its foot.
  drawWall(c0, c1, bottomRow) {
    const left = c0 * TILE, right = (c1 + 1) * TILE, top = this.def.beamRow * TILE, bottom = (bottomRow + 1) * TILE;
    const g = this.scene.add.graphics().setDepth(DEPTH.wall);
    g.fillStyle(LOOK.wall).fillRect(left, top, right - left, bottom - top);
    g.lineStyle(2, LOOK.brick, 0.8);
    for (let y = top, row = 0; y < bottom; y += TILE / 2, row++) {
      g.lineBetween(left, y, right, y);
      for (let x = left + (row % 2 ? TILE / 2 : 0); x < right; x += TILE) g.lineBetween(x, y, x, y + TILE / 2);
    }
  }

  // Rocco's beam: a wooden beam across the shaft's top, on ropes up out of sight.
  drawBeam(c0, c1) {
    const g = this.scene.add.graphics().setDepth(DEPTH.beam);
    const x = c0 * TILE, w = (c1 - c0 + 1) * TILE, y = this.def.beamRow * TILE;
    g.lineStyle(4, LOOK.rope);
    for (const rx of [x + TILE, x + w - TILE]) g.lineBetween(rx, y - 6 * TILE, rx, y);
    g.fillStyle(LOOK.beam).fillRect(x, y, w, 22);
    g.fillStyle(LOOK.beamDark).fillRect(x, y + 16, w, 6);
  }
}

// Rocco, his helpers and his stones, until the owner draws them: a rat in a purple coat and a dark
// hat; small brown rats in red bandanas; a rough grey stone.
function makeStandIns(scene) {
  if (!scene.textures.exists(HELPER.key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const { w, h } = HELPER;
    g.lineStyle(4, 0xc48a8a).beginPath().moveTo(w * 0.25, h - 10).lineTo(3, h - 22).strokePath(); // tail
    g.fillStyle(0x6e4a2e).fillRect(w * 0.34, h - 12, 7, 12).fillRect(w * 0.56, h - 12, 7, 12); // legs
    g.fillStyle(0x8a5e3b).fillRoundedRect(w * 0.2, h - 40, w * 0.6, 30, 10); // body
    g.fillStyle(0x8a5e3b).fillCircle(w * 0.55, h - 46, 12); // head
    g.fillStyle(0x8a5e3b).fillTriangle(w * 0.62, h - 50, w * 0.98, h - 44, w * 0.62, h - 38); // snout
    g.fillStyle(0xd99a9a).fillCircle(w * 0.38, h - 56, 5); // ear
    g.fillStyle(0xd23b2a).fillRect(w * 0.3, h - 60, w * 0.5, 7); // the red bandana
    g.fillStyle(0x111111).fillCircle(w * 0.68, h - 49, 2); // eye
    g.generateTexture(HELPER.key, w, h);
    g.destroy();
  }
  if (!scene.textures.exists(ROCCO.key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const { w, h } = ROCCO;
    g.lineStyle(5, 0xc48a8a).beginPath().moveTo(w * 0.25, h - 14).lineTo(4, h - 30).lineTo(8, h - 50).strokePath(); // tail
    g.fillStyle(0x6b6158).fillRect(w * 0.34, h - 16, 9, 16).fillRect(w * 0.56, h - 16, 9, 16); // legs
    g.fillStyle(0x5d2f7a).fillRoundedRect(w * 0.22, h - 58, w * 0.58, 46, 12); // the coat
    g.fillStyle(0xe0b03a).fillCircle(w * 0.52, h - 40, 6); // the gold R medallion
    g.fillStyle(0x7a6d62).fillCircle(w * 0.52, h - 66, 17); // head
    g.fillStyle(0x7a6d62).fillTriangle(w * 0.6, h - 72, w * 0.98, h - 62, w * 0.6, h - 56); // snout
    g.fillStyle(0x2a2020).fillCircle(w * 0.97, h - 62, 3); // nose
    g.fillStyle(0xd99a9a).fillCircle(w * 0.36, h - 80, 7); // ear
    g.fillStyle(0x111111).fillCircle(w * 0.66, h - 70, 3); // eye
    g.fillStyle(0x2b2230).fillRect(w * 0.28, h - 88, w * 0.5, 8).fillRect(w * 0.36, h - 92, w * 0.34, 8); // hat
    g.fillStyle(0xe0b03a).fillRect(w * 0.48, h - 87, 6, 6); // its buckle
    g.generateTexture(ROCCO.key, w, h);
    g.destroy();
  }
  if (!scene.textures.exists(STONE_KEY)) {
    const s = SHAFT.stone.size;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(LOOK.stoneDark).fillCircle(s / 2, s / 2 + 2, s / 2 - 2);
    g.fillStyle(LOOK.stone).fillCircle(s / 2 - 2, s / 2, s / 2 - 4);
    g.fillStyle(0xb3aa9c).fillCircle(s / 2 - 8, s / 2 - 8, 6);
    g.generateTexture(STONE_KEY, s, s);
    g.destroy();
  }
}
