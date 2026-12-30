// A small test level for the resonance crystals (data/adventure/resonance.js), for trying them while developing: open the
// adventure page with ?resonance. It isn't one of the game's levels.
//
// Four parts, each adding one thing, with nothing written about them:
//   1. one crystal on a long flat floor: watch it fill, and jump over its waves.
//   2. two, taking turns: waves from both sides.
//   3. up over ledges, each with a crystal at its far end.
//   4. on the high floor, one that sends two waves close together: a double jump clears both.
import { mapBuilder } from './mapBuilder.js';

const COLS = 106;
const ROWS = 19;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const ROOF = 2;
const HIGH = FLOOR - 6; // the high floor's surface: only by the ledges
const LEDGE = FLOOR - 3;

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, 0, ROOF + 1, STAND)
  .fill(80, COLS - 1, HIGH, STAND)
  .island(55, 65, LEDGE)
  .island(68, 78, HIGH)
  .put(3, STAND, '@')
  .coins(35, 37, STAND - 2)
  .coins(58, 58, LEDGE - 3).coins(71, 71, HIGH - 3)
  .put(102, HIGH - 1, 'E');

export const RESONANCE_TEST = {
  id: 'resonance-test',
  title: 'Resonance crystals (test)',
  world: 'caves',
  cave: true,
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  hint: 'Listen to the crystals...',
  map: level.rows(),
  resonators: [
    { col: 17, row: STAND },
    { col: 30, row: STAND, periodMs: 3000 },
    { col: 43, row: STAND, periodMs: 3000, phaseMs: 1500 },
    { col: 64, row: LEDGE - 1, periodMs: 2800 },
    { col: 77, row: HIGH - 1, periodMs: 2800, phaseMs: 1400 },
    { col: 94, row: HIGH - 1, periodMs: 3200, rings: 2 },
  ],
};
