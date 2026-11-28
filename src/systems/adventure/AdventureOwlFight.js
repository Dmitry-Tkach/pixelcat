import { TILE } from '../adventureMap.js';
import { OWL_FIGHT } from '../../data/adventure/owl.js';
import { AdventureBossBar } from '../../ui/AdventureBossBar.js';
import { OwlFights } from './owlFights.js';

// The Storm Owl's fights in its chase (the owner's plan, 2026-11-28; data/adventure/owl.js, OWL_FIGHT;
// its rules in owlFights.js). The level names its fight places (owl.fights: the columns of each one's
// two walls). As he walks into one, its walls rise out of the ground, behind him and ahead, the camera
// holds the place, the owl's health bar shows, and the owl comes to fight (AdventureOwl.startFight).
// Enough hits in its weak moments win the fight: the walls sink, the camera follows him again, and the
// owl flies off, to chase him again; the third fight beats it. Losing a heart back to a checkpoint
// calls the fight off (cancel), to start again from scratch.
//
// The walls are stone blocks for now (the boss doors' stone), until their own picture is drawn: solid
// at once, their pictures rising into place. Over them the wall goes on unseen to the top of the map.

const WALL_DEPTH = 3; // with the ladders: over the ground, behind the cat

export class AdventureOwlFight {
  // owl: the level's AdventureOwl. map: the level's map (its letters), for each place's floor.
  // startCol: where he starts (the places before it count as won). The scene's camera, hints and
  // celebration: lockCamera(frame), unlockCamera(), showHint(text, ms), celebrate().
  constructor(scene, owl, { spots, map, startCol, art, solids, lockCamera, unlockCamera, showHint, celebrate }) {
    this.scene = scene;
    this.owl = owl;
    this.art = art;
    this.solids = solids;
    this.camera = { lock: lockCamera, unlock: unlockCamera };
    this.showHint = showHint;
    this.celebrate = celebrate;
    this.rules = new OwlFights(spots, { startCol });
    // Each place's floor: the ground's top row under its middle (islands over it don't count).
    this.places = spots.map(({ left, right }) => {
      const col = Math.floor((left + right) / 2);
      const floor = map.findIndex((row) => row[col] === '#');
      return { left, right, floor };
    });
    this.walls = []; // the walls standing now
    this.bar = null;
    this.told = false;
  }

  // Starting again from a checkpoint at column `col` (a retry): the fights behind him are won.
  startFrom(col) {
    this.rules.passed(col);
    if (this.rules.beaten) this.owl.endFight(true);
  }

  update(ms, cat) {
    const { rules } = this;
    const i = rules.starting(cat.body.center.x / TILE, cat.onGround);
    if (i >= 0) this.start(i);
    if (rules.fighting) this.bar?.update(ms, rules.health);
  }

  start(i) {
    const place = this.places[i];
    this.rules.start(i);
    const floorY = place.floor * TILE;
    this.walls = [place.left, place.right].flatMap((col) => this.raiseWall(col, place.floor));
    this.camera.lock({ left: place.left * TILE, right: (place.right + 1) * TILE, top: floorY - OWL_FIGHT.frame.above, bottom: floorY + OWL_FIGHT.frame.below });
    this.bar?.hide();
    this.bar = new AdventureBossBar(this.scene, { name: OWL_FIGHT.name, marks: [1 / 3, 2 / 3] });
    this.bar.update(0, this.rules.health);
    this.owl.startFight(i, [place.left, place.right].map((col) => col * TILE + TILE / 2));
    this.scene.audio?.playSfx('boom');
    this.scene.cameras.main.shake(260, 0.004);
    if (!this.told) this.showHint('The owl blocks the way!\nDodge it, and hit it when it\'s stuck or dizzy', 3600);
    this.told = true;
  }

  // A wall at `col`: solid blocks from the floor up to the top of the map, the bottom `rows` of them seen,
  // rising out of the ground.
  raiseWall(col, floor) {
    const { rows, riseMs } = OWL_FIGHT.walls;
    const blocks = [];
    for (let r = 0; r < floor; r++) {
      const seen = r >= floor - rows;
      const block = this.scene.physics.add.staticImage(col * TILE + TILE / 2, r * TILE + TILE / 2, this.art('stone')).setDepth(WALL_DEPTH);
      block.setDisplaySize(TILE, TILE).refreshBody().setVisible(seen);
      if (seen) {
        const y = block.y;
        block.setY(y + rows * TILE); // its picture comes up from under the ground; its body is there already
        this.scene.tweens.add({ targets: block, y, duration: riseMs, ease: 'Back.easeOut' });
      }
      blocks.push(block);
      this.solids.push(block);
    }
    return blocks;
  }

  // The walls sink back into the ground, and the way is open.
  lowerWalls(now = false) {
    for (const block of this.walls) {
      this.solids.splice(this.solids.indexOf(block), 1);
      if (now || !block.visible) { block.destroy(); continue; }
      this.scene.tweens.add({ targets: block, y: block.y + OWL_FIGHT.walls.rows * TILE, duration: OWL_FIGHT.walls.sinkMs, ease: 'Sine.easeIn', onComplete: () => block.destroy() });
    }
    this.walls = [];
  }

  // He hit the owl in a weak moment.
  hit() {
    const result = this.rules.hit();
    if (!result) return;
    this.bar?.update(0, this.rules.health);
    if (result === 'hit') return;
    this.lowerWalls();
    this.camera.unlock();
    this.bar.hide();
    this.owl.endFight(result === 'beaten');
    if (result === 'beaten') {
      this.showHint('You beat the Storm Owl!', 3000);
      this.celebrate();
    } else this.showHint('The owl flees!\nKeep running: it\'ll be back', 2800);
  }

  // Back at his checkpoint after a lost heart: the fight's off, the walls gone at once.
  cancel() {
    if (!this.rules.fighting) return;
    this.rules.cancel();
    this.lowerWalls(true);
    this.camera.unlock();
    this.bar?.hide();
  }
}
