// A small test level for the geode mines and cracked walls (data/adventure/geode.js), for trying them while developing: open
// the adventure page with ?mines. It isn't one of the game's levels.
//
// Five parts, each adding one thing, with nothing written about them:
//   1. one mine, then two apart: run on, or step back.
//   2. three side by side: each sets off the next, faster than he can run past, so he wakes the first and steps back.
//      Then crystal thorns, to jump over.
//   3. a spiky enemy, too sharp to jump on, and a mine: lead him to it. (The spiky zombie, till the cave's lizard is cut.)
//   4. a cracked wall across the only way on, with a mine beside it, and thorns on the roof past it: walk, don't jump.
//   5. the way out is up on a ledge; past it, on the floor, a second cracked wall hides a star crystal.
import { mapBuilder } from './mapBuilder.js';

const COLS = 98;
const ROWS = 19;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const ROOF = 4;
const LOW = FLOOR - 4; // the low roof's last row over a wall: three rows of way under it
const WALLS = [69, 88];

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, 0, ROOF + 1, STAND)
  .fill(64, 75, ROOF + 1, LOW)
  .fill(88, COLS - 1, ROOF + 1, LOW)
  .fill(95, COLS - 1, LOW + 1, STAND)
  .put(3, STAND, '@')
  .put(42, STAND, '^').put(43, STAND, '^').put(44, STAND, '^')
  .put(72, LOW + 1, 'W').put(73, LOW + 1, 'W').put(74, LOW + 1, 'W')
  .put(55, STAND, 'v')
  .coins(72, 74, STAND)
  .island(78, 83, FLOOR - 4).put(81, FLOOR - 5, 'E')
  .coins(91, 91, STAND).put(92, STAND, '*').coins(93, 93, STAND);

export const GEODE_TEST = {
  id: 'geode-test',
  title: 'Geode mines (test)',
  world: 'caves',
  cave: true,
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  hint: 'Some of these stones are awake...',
  map: level.rows(),
  mines: [12, 20, 26, 34, 36, 38, 50, 67, 86].map((col) => ({ col, row: STAND })),
  crackedWalls: WALLS.map((col) => ({ col, row: STAND })),
};
