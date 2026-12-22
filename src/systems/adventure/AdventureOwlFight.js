import { TILE } from '../adventureMap.js';
import { OWL_FIGHT } from '../../data/adventure/owl.js';
import { AdventureBossBar } from '../../ui/AdventureBossBar.js';
import { OwlFights, placeStones } from './owlFights.js';
import { AdventureFightIslands } from './AdventureFightIslands.js';

// The Storm Owl's fights in its chase (the owner's plan, 2026-11-28; data/adventure/owl.js, OWL_FIGHT;
// its rules in owlFights.js). The level names its fight places (owl.fights: the columns of each one's
// two edges). As he walks into one, the camera holds the place, the owl's health bar shows, and the owl
// comes to fight (AdventureOwl.startFight). Enough hits in its weak moments win the fight: the camera
// follows him again, and the owl flies off, to chase him again; the third fight beats it. Losing a heart
// back to a checkpoint calls the fight off (cancel), to start again from scratch.
//
// No walls are seen (the owner's wish, 2026-11-28): only the camera stops. The place's edges are the
// screen's edges, and he can't walk out of the picture: an unseen edge stands at each, from the floor to
// the top of the map, as in the best platformers' boss rooms. Only he bumps into them: his rounds and
// the owl fly on through.
//
// Its stones (the owner's wish): the level's rocks inside a place. When the owl's ram goes wrong it
// crashes head first into one, and lies dizzy against it: a moment to hit it. The cat can stand on
// their tops, and the ram flies under him there.
//
// Its islands (the owner's wish, 2026-11-29): every place has floating islands, which its rockets and
// storm feathers break (AdventureFightIslands.js); whole again if the fight starts over.

export class AdventureOwlFight {
  // owl: the level's AdventureOwl. map: the level's map (its letters), for each place's floor. rocks:
  // the level's rocks (data/adventure/rocks.js), each place's stones among them.
  // startCol: where he starts (the places before it count as won). The scene's camera, hints and
  // celebration: lockCamera(frame), unlockCamera(), showHint(text, ms), celebrate().
  constructor(scene, owl, { spots, map, rocks = [], startCol, cat, lockCamera, unlockCamera, showHint, celebrate }) {
    this.scene = scene;
    this.owl = owl;
    // The places' unseen edges, and him bumping into them.
    this.edges = scene.physics.add.staticGroup();
    scene.physics.add.collider(cat, this.edges);
    this.camera = { lock: lockCamera, unlock: unlockCamera };
    this.showHint = showHint;
    this.celebrate = celebrate;
    this.rules = new OwlFights(spots, { startCol });
    // Each place's floor: the ground's top row under its middle (islands over it don't count).
    this.places = spots.map(({ left, right }) => {
      const col = Math.floor((left + right) / 2);
      const floor = map.findIndex((row) => row[col] === '#');
      return { left, right, floor, stones: placeStones(rocks, left, right).map(([c0, c1]) => ({ left: c0 * TILE, right: (c1 + 1) * TILE })) };
    });
    this.bar = null;
    this.told = false;
    this.islands = new AdventureFightIslands(scene, spots, { dropFeathers: (left, right, y) => owl.dropFeathers(left, right, y) });
    this.place = -1; // the place being fought in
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
    this.place = i;
    this.islands.fight(i);
    const floorY = place.floor * TILE;
    for (const col of [place.left, place.right]) this.addEdge(col, place.floor);
    // (A place wider than the screen: the camera slides with him inside it, the owner's wish.)
    this.camera.lock({ left: place.left * TILE, right: (place.right + 1) * TILE, top: floorY - OWL_FIGHT.frame.above, bottom: floorY + OWL_FIGHT.frame.below });
    this.bar?.hide();
    this.bar = new AdventureBossBar(this.scene, { name: OWL_FIGHT.name, marks: [1 / 3, 2 / 3] });
    this.bar.update(0, this.rules.health);
    this.owl.startFight(i, place.stones, { left: (place.left + 1) * TILE, right: place.right * TILE });
    if (!this.told) this.showHint('The owl blocks the way!\nDodge it, and hit it when it\'s stuck or dizzy', 3600);
    this.told = true;
  }

  // An unseen edge filling column `col`, from the top of the map down to the floor.
  addEdge(col, floor) {
    const edge = this.scene.add.zone(col * TILE + TILE / 2, (floor * TILE) / 2, TILE, floor * TILE);
    this.edges.add(edge);
  }

  // The edges go, and the way is open.
  openWay() {
    this.edges.clear(true, true);
  }

  // He hit the owl in a weak moment.
  hit() {
    const result = this.rules.hit();
    if (!result) return;
    this.bar?.update(0, this.rules.health);
    // This fight's owl calls its little owls after so many hits (data/adventure/owl.js, OWL_FIGHT.stages).
    const owlets = OWL_FIGHT.stages[this.place]?.owlets;
    if (result === 'hit' && owlets && this.rules.hits === owlets.afterHits) this.owl.summonOwlets();
    // Its last stand: its fury, and little owls beside it.
    const rally = OWL_FIGHT.stages[this.place]?.rally;
    if (result === 'hit' && rally && this.rules.hits === rally.afterHits) this.owl.rally(rally.squad);
    if (result === 'hit') return;
    this.islands.fight(-1); // won: its islands stay as they are
    this.place = -1;
    this.openWay();
    this.camera.unlock();
    this.bar.hide();
    this.owl.endFight(result === 'beaten');
    if (result === 'beaten') {
      this.showHint('You beat the Storm Owl!', 3000);
      this.celebrate();
    } else this.showHint('The owl flees!\nKeep running: it\'ll be back', 2800);
  }

  // Back at his checkpoint after a lost heart: the fight's off, the way open.
  cancel() {
    if (!this.rules.fighting) return;
    this.rules.cancel();
    this.islands.mend(this.place); // to start again from scratch
    const place = this.places[this.place];
    if (place) this.scene.runeStones?.mend(place.left * TILE, (place.right + 1) * TILE); // its stones whole again
    this.islands.fight(-1);
    this.place = -1;
    this.openWay();
    this.camera.unlock();
    this.bar?.hide();
  }
}
