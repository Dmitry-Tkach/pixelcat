// A small test level for the monster chest (data/adventure/mimic.js), for trying it while developing: open the adventure page with
// ?chest. It isn't one of the game's levels.
//
// Three parts, each adding one thing, with nothing written about them:
//   1. one chest on a long flat floor, coins round it.
//   2. two chests, far enough apart to wake one at a time.
//   3. one on a ledge, on the only way up: it never leaves its floor.
import { mapBuilder } from './mapBuilder.js';

const COLS = 92;
const ROWS = 19;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const ROOF = 2;
const LEDGE = FLOOR - 3;
const HIGH = FLOOR - 6; // the high floor's surface: only by the ledge

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, 0, ROOF + 1, STAND)
  .fill(76, COLS - 1, HIGH, STAND)
  .island(60, 73, LEDGE)
  .put(3, STAND, '@')
  .coins(16, 17, STAND).put(19, STAND, 'i').coins(21, 22, STAND)
  .put(36, STAND, 'i')
  .put(48, STAND, 'i')
  .put(67, LEDGE - 1, 'i')
  .put(87, HIGH - 1, 'E');

export const MIMIC_TEST = {
  id: 'mimic-test',
  title: 'Monster chest (test)',
  world: 'caves',
  cave: true,
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  hint: 'Treasure!',
  map: level.rows(),
};
