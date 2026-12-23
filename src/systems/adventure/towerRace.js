import { TOWER } from '../../data/adventure/pressureTower.js';

// The Pressure Tower's race (data/adventure/pressureTower.js), as plain rules: no Phaser, so tests can
// play it. A race is { state, earned, rocco, waitMs }:
//   state: 'waiting' (not started), 'racing', 'won' (Pix at the top first) or 'lost' (Rocco first);
//   earned: the floor Pix's lift has the water to reach (one more for each valve, in order);
//   rocco: how high Rocco's lift is (floors, fractions allowed);
//   waitMs: until Rocco sets off.

export function newRace() {
  return { state: 'waiting', earned: 0, rocco: 0, waitMs: 0 };
}

/** The race starts (he passed the start): Rocco sets off a moment later. */
export function startRace(race, rules = TOWER) {
  if (race.state !== 'waiting') return false;
  race.state = 'racing';
  race.waitMs = rules.rocco.delayMs;
  return true;
}

/**
 * Pix pulls valve k: 'charged' (his lift has the water to rise to floor k + 1, taken from Rocco's,
 * whose lift sinks back), 'done' (pulled already), or 'notYet' (a valve higher than he has reached,
 * or no race on).
 */
export function pullValve(race, k, rules = TOWER) {
  if (race.state !== 'racing') return 'notYet';
  if (k < race.earned) return 'done';
  if (k > race.earned) return 'notYet';
  race.earned = k + 1;
  race.rocco = Math.max(0, race.rocco - rules.rocco.steal);
  return 'charged';
}

/** Rocco's lift creeps up, `ms` on. He reaches the top (floor `top`): the race is lost. Returns its state. */
export function stepRocco(race, ms, top, rules = TOWER) {
  if (race.state !== 'racing') return race.state;
  const waited = Math.min(race.waitMs, ms);
  race.waitMs -= waited;
  race.rocco = Math.min(top, race.rocco + (rules.rocco.floorsPerSecond * (ms - waited)) / 1000);
  if (race.rocco >= top) race.state = 'lost';
  return race.state;
}

/** Pix's lift reached floor `floor`: at the top, the race is won. */
export function pixReached(race, floor, top) {
  if (race.state === 'racing' && floor >= top) race.state = 'won';
  return race.state;
}

/**
 * The floor Pix's lift goes to: riding it, up to the floor it has the water for; not on it, to the
 * floor he's on (no higher than that), so it's always there for him: he never strands himself,
 * stepping off or falling down its shaft. pixFloor: his floor, or null outside the tower.
 */
export function liftTarget(race, pixFloor, riding) {
  if (riding || pixFloor === null) return race.earned;
  return Math.min(race.earned, pixFloor);
}

/** The floor he stands on, from the row he stands in: the highest floor at or under him. */
export function floorOf(floors, row) {
  return Math.max(0, floors.filter((standRow) => standRow >= row).length - 1);
}
