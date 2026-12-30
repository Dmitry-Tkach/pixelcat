// The crystal ray puzzle's third part (the owner's plan, 2026-12-30), for trying it while developing: open the adventure
// page with ?rays=3. Its new idea is the dark mirror, which stops the light, and which only the Stone Golem can break
// (data/adventure/golem.js). It isn't one of the game's levels.
//
// The room is the same on both sides of S, the split crystal in its middle. The first mirror stands between the lamp and
// S: the golem waits in it, and breaks out as Pix comes near, so its light goes on, and Pix has seen what he does. The other two
// stand before the door's two locks. Pix gets him to charge at each, standing behind it; then he falls apart. S pointing up lights P
// and Q, on the ledges, at once, and each sends its half down to its own lock.
// tests/adventure-golem.test.js plays him.
import { mapBuilder } from './mapBuilder.js';

const COLS = 49;
const ROWS = 18;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const LIGHT = FLOOR - 2;
const UP = 8; // the ledges are this far over the floor; the light goes up to them at a slant, as far across as up
const LEDGE = FLOOR - UP;
const STEP = FLOOR - 4; // an island half way up to each, out of the golem's reach
const ROOF = 2;
const S = 24, P = S - UP, Q = S + UP;
const LOCKS = [P - UP, Q + UP];
const DOOR = { cols: [LOCKS[1] + 3, LOCKS[1] + 4], rows: [FLOOR - 3, STAND] };
const ENTRY = { cols: [2, 3], rows: DOOR.rows };

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, ENTRY.cols[1], ROOF + 1, ENTRY.rows[0] - 1)
  .fill(0, ENTRY.cols[0] - 1, ENTRY.rows[0], STAND)
  .fill(DOOR.cols[0] - 1, COLS - 1, ROOF + 1, 5)
  .fill(DOOR.cols[0], COLS - 1, 6, DOOR.rows[0] - 1)
  .fill(DOOR.cols[1] + 1, COLS - 1, DOOR.rows[0], STAND)
  .island(P - 1, P + 1, LEDGE).island(Q - 1, Q + 1, LEDGE)
  .island(S - 6, S - 5, STEP).island(S + 5, S + 6, STEP)
  .put(3, STAND, '@')
  .coins(P - 1, P - 1, LEDGE - 1).coins(P + 1, P + 1, LEDGE - 1)
  .coins(Q - 1, Q - 1, LEDGE - 1).coins(Q + 1, Q + 1, LEDGE - 1)
  .put(DOOR.cols[1], STAND, 'E');

export const RAYS_GOLEM_TEST = {
  id: 'rays-golem-test',
  title: 'Dark mirrors (test)',
  world: 'caves',
  cave: true, // the rock goes on past its edges (systems/adventureMap.js)
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  // The camera stays high enough, all through the room, to show the ledges over him.
  camera: { zones: [{ cols: [ENTRY.cols[0], DOOR.cols[1]], rows: [ROOF + 1, STAND], middleRow: 9 }] },
  crystalDoors: true,
  caves: [{ ...ENTRY, shut: true }, { ...DOOR, shut: true }], // the dark behind the doors
  sky: '#26264a',
  // Scenery, all of it behind the light, and little of it: the golem needs to be seen.
  props: [
    { picture: 'pillar-back', col: 14, row: STAND, back: true },
    { picture: 'mine-cart', col: 33, row: STAND, back: true },
    { picture: 'hang-stones', col: 11, row: ROOF + 1, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 38, row: ROOF + 1, hang: true, dy: -8 },
  ],
  hint: 'Dark mirrors stop the light.\nSomething is moving in that one...',
  map: level.rows(),
  rays: [{
    lamp: { col: S - 6, row: LIGHT, aim: 'right' },
    crystals: [
      { col: S, row: LIGHT, split: true, aims: ['right', 'down', 'left', 'up'] },
      { col: P, row: LEDGE - 2, aims: ['up', 'right', 'downLeft'] },
      { col: Q, row: LEDGE - 2, aims: ['up', 'left', 'downRight'] },
    ],
    mirrors: [{ col: S - 3, row: STAND }, { col: P - 5, row: STAND }, { col: Q + 4, row: STAND }],
    locks: LOCKS.map((col) => ({ col, row: LIGHT })),
    door: DOOR,
    entry: ENTRY,
  }],
  golem: { puzzle: 0, mirror: 0, cols: [ENTRY.cols[1] + 1, DOOR.cols[0] - 1], hint: 'He breaks mirrors when he charges!\nStand behind one, and let him run.' },
};
