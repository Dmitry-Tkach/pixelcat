import { TILE } from '../adventureMap.js';
import { ROCCO_LINES, TOWER } from '../../data/adventure/pressureTower.js';
import { floorOf, liftTarget, newRace, pixReached, pullValve, startRace, stepRocco } from './towerRace.js';

// The Pressure Tower in a level (data/adventure/pressureTower.js; its rules systems/adventure/
// towerRace.js): the tower's inside wall, the shared tank and its pipes, both pistons, Rocco's lift
// with Rocco on it, and Pix's valves. Pix's own lift is a platform (systems/AdventurePlatforms.js
// lifts): this says where it goes (liftTop). The scene makes it, calls update every frame, and
// respawned when he's sent back to a checkpoint.
// The look is drawn in code for now, a stand-in until the owner's art (Rocco's too).

// depth: the inside wall behind everything but the sky; the tank and pipes on it; the pistons just
// behind the lift's planks (2.5); Rocco in front of them.
const DEPTH = { wall: 1.5, tank: 1.9, piston: 2.4, rocco: 2.55 };
const LOOK = {
  wall: 0x3b332c, brick: 0x2c2520, glass: 0xbfe9f0, water: 0x3aa6c9, brass: 0xb58a4a, brassDark: 0x7d5a2b, rod: 0x9aa3a8,
  pipe: 10, // px thick
  pulse: { r: 7, ms: 700 }, // a blob of water running along a pipe
  pumpEveryMs: 650, // while Rocco's lift creeps up, a blob runs to it this often
};
const ROCCO = { key: 'rocco-stand-in', w: 64, h: 92, bobPx: 2, bobMs: 500 };

export class AdventurePressureTower {
  // art: the level's pictures by name. platforms: the level's platforms (Pix's lift is lift 0).
  // fellOut(): he's sent back to his checkpoint, a heart lost.
  constructor(scene, def, { art, platforms, fellOut }) {
    this.scene = scene;
    this.def = def;
    this.art = art;
    this.platforms = platforms;
    this.fellOut = fellOut;
    this.top = def.floors.length - 1;
    this.race = newRace();
    this.roccoShown = 0; // his lift's height as drawn (floors): it eases to the race's
    this.pumpMs = 0;
    this.drawWall();
    this.tank = scene.add.graphics().setDepth(DEPTH.tank);
    this.pistons = scene.add.graphics().setDepth(DEPTH.piston);
    makeRoccoStandIn(scene);
    const { col, width } = def.rocco;
    this.roccoDeck = scene.add.tileSprite(col * TILE, 0, width * TILE, TILE, art('bridge')).setOrigin(0, 0).setDepth(DEPTH.rocco - 0.01);
    this.rocco = scene.add.image((col + width / 2) * TILE, 0, ROCCO.key).setOrigin(0.5, 1).setDepth(DEPTH.rocco).setFlipX(true);
    this.valves = def.levers.map((lever) => ({
      ...lever,
      look: scene.textures.exists(art('lever-off'))
        ? scene.add.image(lever.col * TILE + TILE / 2, (lever.row + 1) * TILE, art('lever-off')).setOrigin(0.5, 1).setDepth(2.2)
        : null,
    }));
    this.place(0);
  }

  // ----- Where things are -----

  // A deck's top (px) at floor f (fractions between floors allowed): a row under where he stands.
  deckY(f) {
    const { floors } = this.def;
    const i = Math.max(0, Math.min(this.top - 1, Math.floor(f)));
    const u = Math.max(0, Math.min(1, f - i));
    return ((floors[i] + (floors[i + 1] - floors[i]) * u) + 1) * TILE;
  }

  /** Where Pix's lift should be (px, its deck's top): lift 0's target, for the platforms. */
  liftTop(i) {
    return i === 0 ? this.deckY(this.target ?? 0) : null;
  }

  // Rocco's lift and Rocco at height f (floors).
  place(f) {
    const y = this.deckY(f);
    this.roccoDeck.setY(y - 13); // its planks' top, as a log's (13 px down its picture)
    this.rocco.setY(y);
  }

  // ----- Each frame -----

  update(ms, cat) {
    const { def, race } = this;
    const feetRow = Math.floor((cat.body.bottom - 1) / TILE);
    const inside = cat.x >= def.pix.col * TILE && cat.x < (def.rocco.col + def.rocco.width) * TILE;
    if (cat.onGround && inside) this.pixFloor = floorOf(def.floors, feetRow);
    if (!inside) this.pixFloor = null;
    // The race starts as he comes in at the foot.
    if (race.state === 'waiting' && cat.onGround && cat.x >= def.start * TILE && feetRow >= def.floors[0] - 1) {
      startRace(race);
      this.scene.showHint(ROCCO_LINES.start, 2600);
    }
    this.pullValves(cat);
    const riding = this.platforms.ridingLift(0);
    this.target = liftTarget(race, this.pixFloor ?? 0, riding);
    // His lift at the top, him on it: he wins.
    const at = this.platforms.liftAt(0);
    if (riding && at !== null && Math.abs(at - this.deckY(this.top)) < 2 && pixReached(race, this.top, this.top) === 'won' && !this.ended) this.won();
    if (stepRocco(race, ms, this.top) === 'lost' && !this.ended) this.lost();
    this.pump(ms);
    if (!this.ended || race.state === 'lost') {
      // His lift eases to its height: up slowly as the gang pumps, back down as Pix takes the water.
      const step = (TOWER.liftSpeed / TILE / Math.abs(def.floors[0] - def.floors[1])) * (ms / 1000);
      this.roccoShown += Math.max(-step, Math.min(step, race.rocco - this.roccoShown));
      this.place(this.roccoShown);
      this.rocco.setY(this.rocco.y - Math.abs(Math.sin((this.scene.time.now / ROCCO.bobMs) * Math.PI)) * ROCCO.bobPx);
    }
    this.drawTank();
    this.drawPistons();
  }

  // He touches a valve: it turns, if it's his floor's; the water runs to his piston, from Rocco's.
  pullValves(cat) {
    const { center } = cat.body;
    this.valves.forEach((valve, k) => {
      const x = valve.col * TILE + TILE / 2, y = valve.row * TILE + TILE / 2;
      if (Math.abs(center.x - x) > TOWER.reach || Math.abs(center.y - y) > TOWER.reach) return;
      if (pullValve(this.race, k) !== 'charged') return;
      valve.look?.setTexture(this.art('lever-on'));
      if (valve.look) this.scene.tweens.add({ targets: valve.look, scaleY: 0.92, duration: 90, yoyo: true });
      this.scene.audio.playSfx('creak');
      this.scene.cameras.main.shake(140, 0.003);
      this.flow(this.def.pix);
      this.scene.showHint(ROCCO_LINES.steal, 1600);
    });
  }

  // While Rocco's lift creeps up, water runs along his pipe to it.
  pump(ms) {
    if (this.race.state !== 'racing' || this.race.waitMs > 0) return;
    this.pumpMs += ms;
    if (this.pumpMs < LOOK.pumpEveryMs) return;
    this.pumpMs = 0;
    this.flow(this.def.rocco);
  }

  // ----- The end of the race -----

  // Pix at the top first: Rocco's piston bursts, his lift drops, and he tumbles down his shaft into
  // the water at its foot, with a splash.
  won() {
    this.ended = true;
    const { scene } = this;
    scene.showHint(ROCCO_LINES.lost, 2600);
    scene.audio.playSfx('boom');
    scene.cameras.main.shake(300, 0.006);
    const x = this.rocco.x;
    scene.effects.puff(x, this.deckY(this.roccoShown) + 20, LOOK.glass);
    const foot = (this.def.floors[0] + 1) * TILE;
    const fall = { f: this.roccoShown };
    scene.tweens.add({ targets: fall, f: 0, duration: TOWER.burst.dropMs, ease: 'Quad.easeIn', onUpdate: () => this.roccoDeck.setY(this.deckY(fall.f) - 13) });
    scene.tweens.add({
      targets: this.rocco, y: foot, angle: TOWER.burst.spinDeg, duration: TOWER.burst.dropMs, ease: 'Quad.easeIn',
      onComplete: () => {
        scene.audio.playSfx('splash');
        scene.effects.puff(x, foot - 10, LOOK.water);
        scene.effects.dust(x, foot, 8);
        scene.tweens.add({ targets: this.rocco, alpha: 0, duration: 500, delay: 300 });
      },
    });
    this.roccoShown = 0;
  }

  // Rocco at the top first: he laughs, and Pix goes back to the tower's foot, a heart lost; the race
  // starts again (respawned).
  lost() {
    this.ended = true;
    this.scene.showHint(ROCCO_LINES.won, TOWER.lostMs + 600);
    this.scene.time.delayedCall(TOWER.lostMs, () => { if (this.scene.playing) this.fellOut(); });
  }

  /** He's back at a checkpoint: a race not won starts again, from the foot. */
  respawned() {
    if (this.race.state === 'won') return;
    this.race = newRace();
    this.ended = false;
    this.pumpMs = 0;
    for (const valve of this.valves) valve.look?.setTexture(this.art('lever-off'));
  }

  // ----- Drawing -----

  // The tower's inside: a dark wall of stone blocks behind its floors and shafts.
  drawWall() {
    const { pix, rocco, floors } = this.def;
    const left = pix.col * TILE, right = (rocco.col + rocco.width) * TILE;
    const top = floors.at(-1) * TILE, bottom = (floors[0] + 2) * TILE;
    const g = this.scene.add.graphics().setDepth(DEPTH.wall);
    g.fillStyle(LOOK.wall).fillRect(left, top, right - left, bottom - top);
    g.lineStyle(2, LOOK.brick, 0.8);
    for (let y = top, row = 0; y < bottom; y += TILE / 2, row++) {
      g.lineBetween(left, y, right, y);
      for (let x = left + (row % 2 ? TILE / 2 : 0); x < right; x += TILE) g.lineBetween(x, y, x, y + TILE / 2);
    }
  }

  // The shared tank, its water as much as neither lift has taken, and a pipe to each piston's foot.
  drawTank() {
    const { tank, pix, rocco } = this.def;
    const g = this.tank.clear();
    const x0 = tank.cols[0] * TILE, x1 = (tank.cols[1] + 1) * TILE, y0 = tank.rows[0] * TILE, y1 = (tank.rows[1] + 1) * TILE;
    const pipeY = y1 - TILE / 2;
    g.lineStyle(LOOK.pipe, LOOK.brass).lineBetween((pix.col + pix.width) * TILE - 8, pipeY, x0, pipeY).lineBetween(x1, pipeY, rocco.col * TILE + 8, pipeY);
    const used = (this.race.earned + this.race.rocco) / (2 * this.top);
    const level = Math.max(0.08, 1 - used);
    g.fillStyle(LOOK.glass, 0.35).fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle(LOOK.water, 0.85).fillRect(x0 + 4, y1 - (y1 - y0 - 8) * level - 4, x1 - x0 - 8, (y1 - y0 - 8) * level);
    g.lineStyle(6, LOOK.brassDark).strokeRect(x0, y0, x1 - x0, y1 - y0);
  }

  // Each piston: a rod from its lift's deck down to the shaft's foot, in a brass sleeve.
  drawPistons() {
    const g = this.pistons.clear();
    const foot = (this.def.floors[0] + 2) * TILE;
    const rod = (shaft, deckTop) => {
      const mid = (shaft.col + shaft.width / 2) * TILE;
      g.fillStyle(LOOK.rod).fillRect(mid - 10, deckTop + 20, 20, Math.max(0, foot - deckTop - 20));
      g.fillStyle(LOOK.brass).fillRect(mid - 18, foot - TILE, 36, TILE);
    };
    rod(this.def.pix, this.platforms.liftAt(0) ?? this.deckY(0));
    rod(this.def.rocco, this.roccoDeck.y + 13);
  }

  // A blob of water runs along the pipe from the tank to a piston's foot.
  flow(shaft) {
    const { tank } = this.def;
    const y = (tank.rows[1] + 1) * TILE - TILE / 2;
    const toPix = shaft === this.def.pix;
    const from = toPix ? tank.cols[0] * TILE : (tank.cols[1] + 1) * TILE;
    const to = (shaft.col + shaft.width / 2) * TILE;
    const blob = this.scene.add.circle(from, y, LOOK.pulse.r, LOOK.water).setDepth(DEPTH.tank + 0.01);
    this.scene.tweens.add({ targets: blob, x: to, duration: LOOK.pulse.ms, onComplete: () => blob.destroy() });
  }
}

// Rocco, until the owner draws him for this: a rat in a purple coat and a dark hat, drawn once.
function makeRoccoStandIn(scene) {
  if (scene.textures.exists(ROCCO.key)) return;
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
