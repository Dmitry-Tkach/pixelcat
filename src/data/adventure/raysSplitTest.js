// The crystal ray puzzle's second part (the owner's plan, 2026-12-30: three parts, one new idea in each), for
// trying it while developing: open the adventure page with ?rays=2. Its new idea is the split crystal, which
// cuts the light in two, so two jobs are done at the same time. As the first part (raysTest.js), it isn't one of the game's
// levels, and it's in the Crystal Cavern's look.
//
// Every job here needs two lights at once: each lift has a glass hatch over it, level with its ledge, which only opens
// while light is in its own socket on the roof, and the door has two locks. S, the split crystal on the floor, starts the light on its way;
// F, on the floor, sends one half up; Q and T are up on the ledges, T a split crystal too:
//   1. S up: lift 1 and its hatch. Ride up, aim Q at lift 2;
//   2. S up and right, F up at Q: hatch 2 and lift 2. Ride up, aim T down at both locks;
//   3. S up again: lift 1. Ride up, aim Q at T;
//   4. S up and right again: the light runs S, F, Q, T, and into both locks.
// tests/adventure-rays-split.test.js plays it every way there is.
import { mapBuilder } from './mapBuilder.js';

const COLS = 55;
const ROWS = 18;
const FLOOR = 14; // the floor's surface row: Pix stands on row 13
const STAND = FLOOR - 1;
const LIGHT = FLOOR - 2; // the row of the light of what stands on the floor
const UP = 8; // the ledges are this far over the floor: too high to jump to, or to claw from below
const LEDGE = FLOOR - UP;
const HIGH_LIGHT = LEDGE - 2;
const ROOF = 2; // the roof's lowest row
const ROOF_LIGHT = ROOF + 2; // the row of the light of what hangs from the roof
// The light goes up and down at a slant, as far across as it goes up, which sets where they all stand.
const S = 14, F = S + UP, Q = F + UP, T = Q + UP;
const SOCKET_1 = S - UP, SOCKET_2 = T, LOCKS = [T - UP, T + UP];
const LIFTS = [
  { socket: { col: SOCKET_1, row: HIGH_LIGHT }, col: Q + 2, row: FLOOR, width: 2, up: UP, hatch: { row: LEDGE, socket: { col: S + LIGHT - ROOF_LIGHT, row: ROOF_LIGHT } } },
  { socket: { col: SOCKET_2, row: LIGHT }, col: T + 2, row: FLOOR, width: 2, up: UP, hatch: { row: LEDGE, socket: { col: S, row: ROOF_LIGHT } } },
];
const GLASS_COL = Q + 4;
const ROOM_MIDDLE = 9; // the camera's middle row: the high crystals and the floor both in view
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
  .island(SOCKET_1 - 1, SOCKET_1 + 1, LEDGE)
  .island(Q - 1, Q + 1, LEDGE).island(GLASS_COL, GLASS_COL + 1, LEDGE)
  .island(T - 1, T + 1, LEDGE).island(T + 4, T + 5, LEDGE)
  .put(3, STAND, '@')
  .coins(Q - 1, Q - 1, LEDGE - 1).coins(Q + 1, Q + 1, LEDGE - 1)
  .coins(T - 1, T - 1, LEDGE - 1).coins(T + 1, T + 1, LEDGE - 1)
  .put(DOOR.cols[1], STAND, 'E');
for (const { col, width } of LIFTS) level.hollow(col, col + width - 1, FLOOR, FLOOR); // each lift lies in the floor

export const RAYS_SPLIT_TEST = {
  id: 'rays-split-test',
  title: 'Split crystal (test)',
  world: 'caves',
  cave: true, // the rock goes on past its edges (systems/adventureMap.js)
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  // The camera stays high enough, all through the room, to show the ledges over him.
  camera: { zones: [{ cols: [ENTRY.cols[0], DOOR.cols[1]], rows: [ROOF + 1, STAND], middleRow: ROOM_MIDDLE }] },
  // Sidi shows him what's near, briefly: the new crystal. What to do with it he finds himself.
  sidi: { tours: [{
    when: { cols: [S - 4, S], rows: [STAND, STAND] },
    stops: [{ col: S - 2, row: LIGHT - 3, look: { col: S + 1, row: ROOM_MIDDLE }, say: 'Look! This one cuts the light in two!', ms: 1700, mark: [{ col: S, row: LIGHT }] }],
  }] },
  crystalDoors: true,
  caves: [{ ...ENTRY, shut: true }, { ...DOOR, shut: true }], // the dark behind the doors
  sky: '#26264a',
  // Scenery, all of it behind the light.
  props: [
    { picture: 'mine-lamp', col: 5, row: STAND, back: true },
    { picture: 'pillar-back', col: 18, row: STAND, back: true },
    { picture: 'tree-back', col: 26, row: STAND, back: true },
    { picture: 'mine-cart', col: 35, row: STAND, back: true },
    { picture: 'crystal-pile', col: 43, row: STAND, back: true },
    { picture: 'hang-stones', col: 18, row: ROOF + 1, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 44, row: ROOF + 1, hang: true, dy: -8 },
  ],
  hint: 'One light, two rays!\nGlass over a lift? Light its cup on the roof too.\nHit a crystal (X) to turn it.',
  map: level.rows(),
  rays: [{
    lamp: { col: S - 5, row: LIGHT, aim: 'right' },
    crystals: [
      { col: S, row: LIGHT, split: true, aims: ['right', 'upRight', 'up'] },
      { col: F, row: LIGHT, aims: ['right', 'upLeft', 'upRight'] },
      { col: Q, row: HIGH_LIGHT, aims: ['up', 'right', 'downRight'] },
      { col: T, row: HIGH_LIGHT, split: true, aims: ['up', 'right', 'down', 'left'] },
    ],
    lifts: LIFTS,
    glass: [{ cols: [GLASS_COL, GLASS_COL], rows: [ROOF + 1, LEDGE - 1] }], // no jumping from one ledge to the other
    locks: LOCKS.map((col) => ({ col, row: LIGHT })),
    door: DOOR,
    entry: ENTRY,
  }],
};
