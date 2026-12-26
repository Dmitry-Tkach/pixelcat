// A small test level for the swinging ropes (data/adventure/swings.js), for trying them while
// developing: open the adventure page with ?swings. It isn't one of the game's levels (`test`: off the
// road map, out of the progress), and where they go in a real level is chosen with the owner.
//
// Four ropes over the water, each hanging from a beam under the canopy, each swinging out of step with
// the last, so he waits for the next to come his way before he lets go. The fourth is longer and
// slower. Coins arc between them, for a jump off at the right moment.
import { mapBuilder } from './mapBuilder.js';

const COLS = 62;
const ROWS = 16;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const BEAM_ROW = 4; // the beams hang under the canopy (row 3)
const PERIOD = 2800;
// The ropes: their beams' columns, and how far through its swing each starts (a share of it).
const ROPES = [
  { col: 15, step: 0 },
  { col: 24, step: 0.5 },
  { col: 33, step: 0.25 },
  { col: 43, step: 0.75, length: 5, periodMs: 3400 },
];

const level = mapBuilder(COLS, ROWS)
  .ground(0, 9, FLOOR)
  .ground(49, COLS - 1, FLOOR)
  .put(3, STAND, '@');
for (const { col, step, length, periodMs = PERIOD } of ROPES) {
  level.island(col - 2, col + 2, BEAM_ROW - 1); // the canopy the beam hangs from
  level.swing(col, BEAM_ROW, { periodMs, phaseMs: step * periodMs, ...(length ? { length } : {}) });
}
level.arc(19, 21, 9, 1).arc(28, 30, 9, 1).arc(37, 40, 9, 1).arc(46, 48, 10, 1)
  .put(57, STAND, 'E');

export const SWINGS_TEST = {
  id: 'swings-test',
  title: 'Swinging ropes (test)',
  world: 'wood',
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#8fd18f',
  hint: 'Swinging ropes!\nJump to catch one, then jump off\nas it swings toward the next.',
  water: { row: FLOOR + 1 },
  map: level.rows(),
  swings: level.swings(),
};
