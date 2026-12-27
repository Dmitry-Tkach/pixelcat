// A small test level for the crystal ray puzzle (data/adventure/rays.js), for trying it while
// developing: open the adventure page with ?rays. It isn't one of the game's levels (`test`: off the road
// map, out of the progress), in the Crystal Cavern's look (data/adventure/cavesArt.js): a cave, closed all round.
//
// One light, and three jobs for it: lift 1, lift 2 and the door (the owner's wish, 2026-12-27: complicated, starting
// from the lift). Crystal A, on the floor, sends the light along the floor to lift 1, or up to B. B, up on
// lift 1's ledge, sends it down to lift 2, or on through the glass to C. C, up on lift 2's ledge, sends it down to
// the door's lock. B and C can only be turned from their ledges, and never while the light runs through them to
// where it's wanted, so he aims them first, for later:
//   1. A to lift 1, ride up, aim B at lift 2;
//   2. A to B: lift 2 works; ride up, aim C at the lock;
//   3. A to lift 1 again, ride up, aim B at C;
//   4. A to B: the light runs A, B, C, lock.
// tests/adventure-rays.test.js plays it every way there is: there's no shorter way, and no getting stuck.
// No minigun here (the owner's choice, 2026-12-27): he turns them all with his claws.
import { mapBuilder } from './mapBuilder.js';

const COLS = 48;
const ROWS = 18;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const LIGHT = FLOOR - 2; // the row of the light of what stands on the floor
const UP = 8; // the ledges are this far over the floor: too high to jump to, or to claw from below
const LEDGE = FLOOR - UP;
const HIGH_LIGHT = LEDGE - 2;
// The light goes up and down at a slant, UP cells across for UP cells up, which sets where they all stand.
const A = 10, B = A + UP, LIFT_2_SOCKET = B + UP, C = LIFT_2_SOCKET + 1, LOCK = C + UP;
const LIFTS = [
  { socket: { col: B + 1, row: LIGHT }, col: B + 2, row: FLOOR, width: 2, up: UP },
  { socket: { col: LIFT_2_SOCKET, row: LIGHT }, col: LIFT_2_SOCKET - 2, row: FLOOR, width: 2, up: UP },
];
const DOOR = { cols: [LOCK + 3, LOCK + 4], rows: [FLOOR - 3, STAND] };

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  // The cave: its roof, lower at the ends, and its two side walls.
  .fill(0, COLS - 1, 0, 1)
  .fill(0, 6, 2, 4)
  .fill(DOOR.cols[0] - 2, COLS - 1, 2, 5)
  .fill(0, 0, 5, STAND)
  .fill(COLS - 1, COLS - 1, 6, STAND)
  .fill(...DOOR.cols, 6, DOOR.rows[0] - 1) // the wall the door is in
  .island(B - 1, B + 1, LEDGE)
  .island(C - 1, C + 1, LEDGE)
  .put(3, STAND, '@')
  .coins(B - 1, B + 1, HIGH_LIGHT - 1)
  .coins(C - 1, C + 1, HIGH_LIGHT - 1)
  .put(44, STAND, 'E');
for (const { col, width } of LIFTS) level.hollow(col, col + width - 1, FLOOR, FLOOR); // each lift lies in the floor

export const RAYS_TEST = {
  id: 'rays-test',
  title: 'Crystal ray (test)',
  world: 'caves',
  cave: true, // the rock goes on past its edges (systems/adventureMap.js)
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  // Scenery, all of it behind the light.
  props: [
    { picture: 'tree-back', col: 13, row: STAND, back: true },
    { picture: 'pillar-back', col: 31, row: STAND, back: true },
    { picture: 'tree', col: 42, row: STAND, back: true },
    { picture: 'violet-stones', col: 1, row: STAND, dx: 20 },
    { picture: 'crystal-rocks', col: 41, row: STAND, dx: -10 },
    { picture: 'hang-crystals', col: 4, row: 5, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 14, row: 2, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 31, row: 2, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 34, row: 2, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 43, row: 6, hang: true, dy: -8 },
  ],
  hint: 'One light, many jobs!\nShine it into a lift to make it work.\nHit a crystal (X) to turn it.',
  map: level.rows(),
  rays: [{
    lamp: { col: A - 5, row: LIGHT, aim: 'right' },
    crystals: [
      { col: A, row: LIGHT, aims: ['up', 'upRight', 'right'] },
      { col: B, row: HIGH_LIGHT, aims: ['up', 'downRight', 'upRight', 'right'] },
      { col: C, row: HIGH_LIGHT, aims: ['up', 'right', 'downRight'] },
    ],
    lifts: LIFTS,
    glass: [{ cols: [B + 5, B + 5], rows: [2, LEDGE + 2] }], // no jumping from one ledge to the other
    lock: { col: LOCK, row: LIGHT },
    door: DOOR,
  }],
};
