import { OWL_FIGHT } from '../../data/adventure/owl.js';

// The rules of the Storm Owl's fights in its chase (data/adventure/owl.js, OWL_FIGHT): which place's
// fight starts, counting his hits on it, winning a fight, and its health over all of them. Plain code,
// no Phaser, so the tests can check it. AdventureOwlFight.js shuts the places and shows the fights.
export class OwlFights {
  // spots: the level's places ({ left, right }: the columns of their walls). startCol: where he starts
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

// What's wrong with a level's owl fights, as messages: each place inside the owl's chase, its walls in
// order, with room to fight (at least `least` columns between them), no two places overlapping, and
// one stage of the owl for each.
export function owlFightProblems(level, least = 12) {
  const errors = [];
  const { owl } = level;
  const spots = owl?.fights ?? [];
  if (spots.length > OWL_FIGHT.stages.length) errors.push(`the owl has only ${OWL_FIGHT.stages.length} fights`);
  spots.forEach(({ left, right }, i) => {
    const name = `owl fight ${i + 1}`;
    if (!(right - left - 1 >= least)) errors.push(`${name} needs at least ${least} columns between its walls`);
    if (left < owl.from || right >= owl.to) errors.push(`${name} must be inside the owl's chase`);
    if (i > 0 && left <= spots[i - 1].right) errors.push(`${name} must come after owl fight ${i}`);
  });
  return errors;
}
