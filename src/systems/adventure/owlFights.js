import { OWL_FIGHT } from '../../data/adventure/owl.js';

// The rules of the Storm Owl's fights in its chase (data/adventure/owl.js, OWL_FIGHT): which place's
// fight starts, counting his hits on it, winning a fight, and its health over all of them. Plain code,
// no Phaser, so the tests can check it. AdventureOwlFight.js shuts the places and shows the fights.
export class OwlFights {
  // spots: the level's places ({ left, right }: the columns of their edges). startCol: where he starts
  // (a checkpoint, after losing): the places he's already past count as won.
  constructor(spots, { startCol = -Infinity, hits = OWL_FIGHT.hits, wake = OWL_FIGHT.wake } = {}) {
    this.spots = spots;
    this.need = hits;
    this.wake = wake;
    this.won = spots.map(() => false);
    this.active = -1; // the fight on now, or -1
    this.hits = 0; // his hits in it
    this.passed(startCol);
  }

  // He's starting again at column `col` (a checkpoint): the places behind him count as won.
  passed(col) {
    this.spots.forEach((spot, i) => { if (spot.right < col) this.won[i] = true; });
  }

  get fighting() { return this.active >= 0; }

  get beaten() { return this.won.every(Boolean); }

  // The owl's health, as a share: all three fights' hits together.
  get health() {
    const done = this.won.filter(Boolean).length * this.need + this.hits;
    return 1 - done / (this.spots.length * this.need);
  }

  // The place whose fight starts now, with him at column `col` (on the ground), or -1: the first not
  // yet won that he's at least `wake` cells inside.
  starting(col, onGround) {
    if (this.fighting || !onGround) return -1;
    return this.spots.findIndex((spot, i) => !this.won[i] && col >= spot.left + 1 + this.wake && col < spot.right);
  }

  start(i) {
    this.active = i;
    this.hits = 0;
  }

  // He hit it: 'hit', or 'won' (this fight), or 'beaten' (the last).
  hit() {
    if (!this.fighting) return null;
    this.hits += 1;
    if (this.hits < this.need) return 'hit';
    this.won[this.active] = true;
    this.active = -1;
    this.hits = 0;
    return this.beaten ? 'beaten' : 'won';
  }

  // He's lost a heart and gone back to his checkpoint: the fight's off, to start again from scratch.
  cancel() {
    this.active = -1;
    this.hits = 0;
  }
}

// A place's stones: the level's rocks standing inside it (between its edges), as their columns
// ([from, to], the whole rock's width).
export function placeStones(rocks, left, right) {
  return rocks.map(rockSpan).filter(([c0, c1]) => c0 > left && c1 < right).map(([c0, c1]) => [c0, c1]);
}

// A rock's columns ([from, to]) and its top row.
const rockSpan = ({ parts }) => [Math.min(...parts.map((p) => p.cols[0])), Math.max(...parts.map((p) => p.cols[1])), Math.min(...parts.map((p) => p.rows[0]))];

// How tall a stone must stand (rows over the floor) for a ram to crash into it: the owl rams at the
// cat's height (owlFlight.js, FLIGHT.ram.catHeight), about two rows up.
export const STONE_ROWS = 3;

// What's wrong with a level's owl fights, as messages: each place inside the owl's chase, its edges in
// order, with room to fight (at least `least` columns between them), no two places overlapping, one
// stage of the owl for each, and a stone, tall enough, near each edge where its rams go wrong (one ram
// crosses the place either way).
export function owlFightProblems(level, least = 12) {
  const errors = [];
  const { owl } = level;
  const spots = owl?.fights ?? [];
  if (spots.length > OWL_FIGHT.stages.length) errors.push(`the owl has only ${OWL_FIGHT.stages.length} fights`);
  spots.forEach(({ left, right }, i) => {
    const name = `owl fight ${i + 1}`;
    if (!(right - left - 1 >= least)) errors.push(`${name} needs at least ${least} columns between its edges`);
    if (left < owl.from || right >= owl.to) errors.push(`${name} must be inside the owl's chase`);
    if (i > 0 && left <= spots[i - 1].right) errors.push(`${name} must come after owl fight ${i}`);
    if (level.map && OWL_FIGHT.stages[i]?.patterns?.crash?.some(Boolean)) {
      const floor = level.map.findIndex((row) => row[Math.floor((left + right) / 2)] === '#');
      const tall = (level.rocks ?? []).map(rockSpan).filter(([c0, c1, top]) => c0 > left && c1 < right && floor - top >= STONE_ROWS).map(([c0]) => c0);
      const middle = (left + right) / 2;
      if (!tall.some((c) => c < middle) || !tall.some((c) => c > middle)) errors.push(`${name}: its rams go wrong, so it needs a stone at least ${STONE_ROWS} rows tall on each side`);
    }
  });
  return errors;
}
