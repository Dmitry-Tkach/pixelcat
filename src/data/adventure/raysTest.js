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

const COLS = 47;
const ROWS = 18;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const LIGHT = FLOOR - 2; // the row of the light of what stands on the floor
const UP = 8; // the ledges are this far over the floor: too high to jump to, or to claw from below
const LEDGE = FLOOR - UP;
const HIGH_LIGHT = LEDGE - 2;
// The light goes up and down at a slant, UP cells across for UP cells up, which sets where they all stand.
const A = 12, B = A + UP, LIFT_2_SOCKET = B + UP, C = LIFT_2_SOCKET + 1, LOCK = C + UP;
const GLASS_COL = B + 5;
const ROOM_MIDDLE = 9; // the camera's middle row: the high crystals and the floor both in view
const LIFTS = [
  { socket: { col: B + 1, row: LIGHT }, col: B + 2, row: FLOOR, width: 2, up: UP },
  { socket: { col: LIFT_2_SOCKET, row: LIGHT }, col: LIFT_2_SOCKET - 2, row: FLOOR, width: 2, up: UP },
];
// A crystal door at each end, in the rock (the owner's choice, 2026-12-27: no gate and no portal here). Past the
// last one a dark tunnel leads on, and the level ends in it.
const DOOR = { cols: [LOCK + 3, LOCK + 4], rows: [FLOOR - 3, STAND] };
const ENTRY = { cols: [2, 3], rows: DOOR.rows };
const TUNNEL = { cols: [DOOR.cols[0], DOOR.cols[1] + 2], rows: DOOR.rows };

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  // The cave: its roof, lower at the ends, and the rock its two doors are in.
  .fill(0, COLS - 1, 0, 1)
  .fill(0, 8, 2, 4)
  .fill(DOOR.cols[0] - 2, COLS - 1, 2, 5)
  .fill(0, ENTRY.cols[1], 5, ENTRY.rows[0] - 1)
  .fill(0, ENTRY.cols[0] - 1, ENTRY.rows[0], STAND)
  .fill(DOOR.cols[0], COLS - 1, 6, DOOR.rows[0] - 1)
  .fill(TUNNEL.cols[1] + 1, COLS - 1, DOOR.rows[0], STAND)
  .island(B - 1, B + 1, LEDGE)
  .island(C - 1, C + 1, LEDGE)
  .put(3, STAND, '@')
  .coins(B - 1, B + 1, HIGH_LIGHT - 1)
  .coins(C - 1, C + 1, HIGH_LIGHT - 1)
  .put(DOOR.cols[1] + 1, STAND, 'E');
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
  // The camera stays high enough, all through the room, to show the ledges over him: they're part of the puzzle.
  camera: { zones: [{ cols: [ENTRY.cols[0], DOOR.cols[1]], rows: [2, STAND], middleRow: ROOM_MIDDLE }] },
  // And Sidi shows them to him first (the owner's idea, 2026-12-27): both high crystals, then a lift's cup. She says what's
  // there, not how to solve it.
  sidi: { tours: [{
    when: { cols: [A - 4, B], rows: [STAND, STAND] },
    stops: [
      { col: B - 1, row: LEDGE - 1, look: { col: B, row: ROOM_MIDDLE }, say: 'Pix! There is a crystal up here!', ms: 2200, mark: [{ col: B, row: HIGH_LIGHT }] },
      { col: C - 1, row: LEDGE - 1, via: [{ col: GLASS_COL, row: LEDGE + 5 }], look: { col: C - 2, row: ROOM_MIDDLE }, say: 'And one more here!', ms: 1900, mark: [{ col: C, row: HIGH_LIGHT }] },
      { col: B, row: STAND - 1, via: [{ col: GLASS_COL, row: LEDGE + 5 }], look: { col: B, row: ROOM_MIDDLE }, say: 'These lifts can take you up. But they need light!', ms: 2800, mark: LIFTS.map(({ socket }) => socket) },
    ],
  }] },
  crystalDoors: true,
  caves: [ENTRY, TUNNEL], // the dark behind the doors
  sky: '#26264a',
  // Scenery, all of it behind the light.
  props: [
    { picture: 'tree-back', col: 15, row: STAND, back: true },
    { picture: 'pillar-back', col: 33, row: STAND, back: true },
    { picture: 'hang-crystals', col: 6, row: 5, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 16, row: 2, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 32, row: 2, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 36, row: 2, hang: true, dy: -8 },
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
    glass: [{ cols: [GLASS_COL, GLASS_COL], rows: [2, LEDGE + 2] }], // no jumping from one ledge to the other
    lock: { col: LOCK, row: LIGHT },
    door: DOOR,
    entry: ENTRY,
  }],
};
