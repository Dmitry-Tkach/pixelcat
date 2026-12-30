// A small test level for the bat-dragons (data/adventure/birds.js, look 'bat'), for trying them while developing: open the
// adventure page with ?bats. It isn't one of the game's levels.
//
// Four parts, each adding one thing, with nothing written about them:
//   1. one bat-dragon over a flat floor: it screams, then dives where he stood. Move, or jump over it.
//   2. two of them, from both sides: they take turns.
//   3. one over three pairs of crystal eruptions that take turns: the safe floor moves, and the bat won't let him wait on it.
//   4. up over ledges, past one that flies slowly up and down in the gap.
import { mapBuilder } from './mapBuilder.js';

const COLS = 104;
const ROWS = 19;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const ROOF = 2;
const HIGH = FLOOR - 6; // the high floor's surface: only by the ledges
const SKY = FLOOR - 6; // the row the bats wait on
const TURNS = 3800; // the pairs of eruptions' beat: each half of it after the one before

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, 0, ROOF + 1, STAND)
  .fill(88, COLS - 1, HIGH, STAND)
  .island(74, 77, FLOOR - 3)
  .island(81, 85, HIGH)
  .put(3, STAND, '@')
  .coins(23, 25, STAND)
  .coins(47, 49, STAND)
  .coins(79, 79, FLOOR - 7)
  .bird('diver', 19, SKY, { look: 'bat', wake: 10 })
  .bird('diver', 33, SKY, { look: 'bat', wake: 28 })
  .bird('diver', 44, SKY, { look: 'bat', wake: 28 })
  .bird('diver', 63, SKY - 1, { look: 'bat', wake: 52, patrol: 2 })
  .bird('hover', 79, FLOOR - 5, { look: 'bat' })
  .put(99, HIGH - 1, 'E');

const pair = (from, phaseMs) => ({ row: STAND, patches: [from, from + 2].map((col) => ({ col, kind: 'sharp' })), beat: { periodMs: TURNS, phaseMs } });

export const BATS_TEST = {
  id: 'bats-test',
  title: 'Bat-dragons (test)',
  world: 'caves',
  cave: true,
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  hint: 'Something is flapping up there...',
  map: level.rows(),
  birds: level.birds(),
  eruptions: [pair(57, 0), pair(61, TURNS / 2), pair(65, 0)],
};
