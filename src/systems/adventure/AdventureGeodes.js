import Phaser from 'phaser';
import { GEODE_ART, MINE, WALL, geodeKey, geodePieces } from '../../data/adventure/geode.js';
import { FlyingPieces } from './FlyingPieces.js';
import { overlaps } from './clawSwipe.js';
import { GeodeMines, blastReaches, wallBox } from './geodeLogic.js';

// Shows a level's geode mines and cracked walls (data/adventure/geode.js; what the mines do is geodeLogic.js). The scene calls
// update every frame, and strike as Pix's claws strike.

const SOUNDS = { wakes: ['islandCrack', 0.6], blink: ['bump', 0.35], glass: ['shatter', 0.5], wall: ['smash', 1] };

export class AdventureGeodes {
  // solids: the scene's blocks, which its walls join. hurt(fromX): hurts Pix. explode(x, y, radius): the game's explosion, which
  // knocks out enemies. spend(bullet): uses up a round.
  constructor(scene, { mines = [], crackedWalls = [] }, { solids, hurt, explode, spend }) {
    Object.assign(this, { scene, solids, hurt, explode, spend });
    this.field = new GeodeMines(mines);
    this.pieces = new FlyingPieces(scene, MINE.pieces);
    const picture = (x, y, name, depth) => scene.add.image(x, y, geodeKey(name)).setDepth(depth);
    this.shown = this.field.mines.map(({ x, y, floor }) => ({
      ring: picture(x, y, GEODE_ART.ring, MINE.depth - 0.1).setVisible(false),
      image: picture(x, floor, 'asleep', MINE.depth).setOrigin(0.5, 1),
      glow: scene.add.image(x, y, 'fx-dot').setTint(MINE.glow).setBlendMode(Phaser.BlendModes.ADD).setScale(5).setDepth(MINE.depth + 0.1).setVisible(false),
      look: 'asleep', blinkMs: 0, lit: false,
    }));
    this.walls = crackedWalls.map((def) => {
      const box = wallBox(def), x = (box.left + box.right) / 2, y = (box.top + box.bottom) / 2;
      const barrier = scene.add.zone(x, y, box.right - box.left, box.bottom - box.top);
      scene.physics.add.existing(barrier, true);
      solids.push(barrier);
      return { box, barrier, image: picture(x, y, GEODE_ART.wall, WALL.depth) };
    });
  }

  update(ms, cat, bullets = []) {
    this.pieces.update(ms);
    const { mines } = this.field;
    if (!mines.length) return;
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      const { x, y } = bullet;
      const i = mines.findIndex((mine) => mine.state !== 'after' && overlaps(this.bodyOf(mine), { left: x - 6, right: x + 6, top: y - 6, bottom: y + 6 }));
      if (i < 0) continue;
      this.spend(bullet);
      this.wake(i);
    }
    const { body } = cat;
    for (const event of this.field.update(ms, { x: body.center.x, y: body.center.y })) {
      if (event.wakes !== undefined) this.scene.audio.playSfx(...SOUNDS.wakes);
      if (event.explodes !== undefined) this.blowUp(mines[event.explodes], body);
    }
    mines.forEach((mine, i) => this.place(mine, this.shown[i], ms));
  }

  bodyOf({ x, floor }) {
    const { half, tall } = MINE.body;
    return { left: x - half, right: x + half, top: floor - tall, bottom: floor };
  }

  wake(i) {
    if (this.field.wake(i)) this.scene.audio.playSfx(...SOUNDS.wakes);
  }

  // How a mine looks: it blinks faster and faster as its time runs out, and shakes when it's wide open.
  place(mine, shown, ms) {
    const { image, glow, ring } = shown;
    if (shown.look !== mine.state) {
      shown.look = mine.state;
      image.setTexture(geodeKey(mine.state));
    }
    const live = mine.state === 'awake' || mine.state === 'ready';
    ring.setVisible(live);
    if (!live) {
      glow.setVisible(false);
      image.setX(mine.x);
      return;
    }
    const share = 1 - Math.max(0, mine.leftMs) / MINE.fuseMs; // of its time gone
    const [slow, fast] = MINE.blinkMs;
    shown.blinkMs -= ms;
    if (shown.blinkMs <= 0) {
      shown.lit = !shown.lit;
      shown.blinkMs = (slow + (fast - slow) * share) / 2;
      if (shown.lit) this.scene.audio.playSfx(...SOUNDS.blink);
    }
    glow.setVisible(shown.lit);
    ring.setAlpha(shown.lit ? 0.9 : 0.45);
    const sway = mine.state === 'ready' ? MINE.shakePx : 1;
    image.setX(mine.x + Phaser.Math.FloatBetween(-sway, sway));
  }

  blowUp(mine, body) {
    const { x, y, floor } = mine;
    this.explode(x, y, MINE.blast);
    this.scene.audio.playSfx(...SOUNDS.glass);
    this.scatter([...geodePieces('shell'), ...geodePieces('crystal')], () => [x, y], floor);
    const { left, right, top, bottom } = body;
    if (blastReaches(mine, { left, right, top, bottom })) this.hurt(x);
    this.walls = this.walls.filter((wall) => {
      if (!blastReaches(mine, wall.box)) return true;
      this.breakWall(wall);
      return false;
    });
  }

  // For good: the way through it is open.
  breakWall({ box, barrier, image }) {
    this.solids.splice(this.solids.indexOf(barrier), 1);
    barrier.destroy();
    image.destroy();
    this.scene.audio.playSfx(...SOUNDS.wall);
    this.scene.effects.dust((box.left + box.right) / 2, box.bottom, 16);
    const shells = geodePieces('shell'), between = Phaser.Math.FloatBetween;
    this.scatter(Array.from({ length: WALL.chunks }, (_, i) => shells[i % shells.length]), () => [between(box.left, box.right), between(box.top, box.bottom)], box.bottom);
  }

  scatter(names, from, floor) {
    const { out, up, turn, depth } = MINE.pieces;
    const between = Phaser.Math.FloatBetween;
    names.forEach((name, i) => {
      const image = this.scene.add.image(...from(), geodeKey(name)).setDepth(depth);
      this.pieces.send(image, { floor, vx: (i % 2 ? -1 : 1) * between(...out), vy: -between(...up), turn: between(-turn, turn) });
    });
  }

  /** Pix's claws strike an area: a mine there wakes. Whether one was there. */
  strike(area) {
    const hit = this.field.mines.map((mine, i) => i).filter((i) => this.field.mines[i].state !== 'after' && overlaps(area, this.bodyOf(this.field.mines[i])));
    hit.forEach((i) => this.wake(i));
    return hit.length > 0;
  }
}
