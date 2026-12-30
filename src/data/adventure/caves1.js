// The Crystal Cavern's first level, "Glittering Deep" (the owner's plan, 2026-12-30): down through the cave in a zigzag,
// with one new thing to learn on every stretch, first alone, then harder:
//   1. the start, to the right: crystal thorns, on the floor and on the roof, and one crystal to turn, for its door.
//   2. on and down: geode mines, one, then three; the lizard, to lead to a mine. Past the way down, a cracked wall hides a star.
//   3. to the left: resonance crystals, one, then two taking turns, then one at the end of a ledge, on the way up.
//   4. crystal eruptions, slow, then three, then in turns under a bat-dragon; a green one throws him up to a star.
//   5. to the right again, the quiet hall: coins, a treasure chest that isn't one, a star in a side cave, and a dark mirror
//      something strikes from inside.
//   6. the golem's room: the level's one puzzle, as raysGolemTest.js has it. Behind its door, the minecart to the next level.
// Nothing is said in play: he learns by looking. There's no weapon.
// It's a draft, not on the road map yet: open the adventure page with ?cave1, or with ?cave1=<place> for one of its places.
import { mapBuilder } from './mapBuilder.js';

const COLS = 150;
const ROWS = 56;
// Each stretch's floor: its surface row. He stands on the row over it.
const START = 14, MINES = 17, DOWN = 20; // parts 1 and 2, in steps down
const RINGS = 34, HIGH = 28, GREEN = 31; // part 3; part 4, up from it, and its last few steps
const HALL = 50; // parts 5 and 6

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, 0); // solid rock, and the cave cut out of it

// ----- 1. The start.
const ENTRY = { cols: [2, 3], rows: [START - 3, START - 1] };
const FIRST_DOOR = { cols: [56, 57], rows: ENTRY.rows };
level.hollow(...ENTRY.cols, ...ENTRY.rows).hollow(4, 55, 4, START - 1).hollow(...FIRST_DOOR.cols, ...FIRST_DOOR.rows)
  .fill(33, 41, 4, START - 5) // the low roof, with thorns: walk, don't jump
  .put(3, START - 1, '@')
  .coins(9, 12, START - 1)
  .put(17, START - 1, '^').put(18, START - 1, '^').arc(16, 19, START - 3, 1)
  .put(25, START - 1, '^').put(26, START - 1, '^').put(27, START - 1, '^').arc(24, 28, START - 3, 1)
  .put(36, START - 4, 'W').put(37, START - 4, 'W').put(38, START - 4, 'W').coins(36, 38, START - 1);

// ----- 2. The mines, and the way down.
const STAR_WALL = 133;
level.hollow(58, 78, 5, START - 1).hollow(79, 112, 6, MINES - 1).hollow(113, 132, 9, DOWN - 1).hollow(STAR_WALL, 141, DOWN - 3, DOWN - 1)
  .put(60, START - 1, 'C')
  .coins(70, 73, START - 1)
  .coins(94, 96, MINES - 1)
  .put(105, MINES - 1, 'L')
  .coins(115, 118, DOWN - 1)
  .put(138, DOWN - 1, '*').coins(136, 137, DOWN - 1)
  // The way down, a ledge at each side.
  .hollow(120, 124, DOWN, RINGS - 1).island(120, 122, 24).island(123, 124, 27).coins(121, 121, 23).coins(124, 124, 26);

// ----- 3. The resonance crystals.
level.hollow(67, 125, 25, RINGS - 1).hollow(50, 66, 20, RINGS - 1)
  .put(119, RINGS - 1, 'C')
  .coins(97, 99, RINGS - 3).coins(73, 75, RINGS - 3)
  .island(52, 62, RINGS - 3).coins(57, 59, RINGS - 6);

// ----- 4. The eruptions, and the way down at their end.
const FLAT = 13;
level.hollow(16, 49, 19, HIGH - 1).hollow(3, 15, 19, GREEN - 1)
  .put(47, HIGH - 1, 'C')
  .coins(39, 40, HIGH - 1).coins(30, 31, HIGH - 1)
  .bird('diver', 23, HIGH - 7, { look: 'bat', patrol: 2 })
  .island(9, 11, GREEN - 7).put(10, GREEN - 8, '*').coins(FLAT, FLAT, GREEN - 4).coins(FLAT, FLAT, GREEN - 6)
  .coins(3, 4, GREEN - 1)
  .hollow(5, 8, GREEN, HALL - 1).island(5, 6, 36).island(7, 8, 40).island(5, 6, 45);

// ----- 5. The quiet hall.
const FIST = { col: 66, row: HALL - 1 };
level.hollow(5, 51, 40, HALL - 1).hollow(52, 80, 44, HALL - 1).hollow(81, 87, HALL - 3, HALL - 1)
  .put(12, HALL - 1, 'C')
  .coins(18, 22, HALL - 1).put(30, HALL - 1, 'i').coins(34, 36, HALL - 1)
  .island(46, 50, HALL - 4).coins(47, 48, HALL - 5)
  .hollow(52, 62, HALL - 11, HALL - 9).coins(55, 58, HALL - 9).put(61, HALL - 9, '*')
  .put(74, HALL - 1, '+').put(78, HALL - 1, 'C');

// ----- 6. The golem's room, from its left wall's column on: the same on both sides of S, its split crystal (raysGolemTest.js).
const UP = 8, ROOM = 84, LIGHT = HALL - 2, LEDGE = HALL - UP;
const S = ROOM + 24, P = S - UP, Q = S + UP, A = P - UP, B = Q + UP;
const LOCKS = [P, B + UP];
const LAST_DOOR = { cols: [LOCKS[1] + 3, LOCKS[1] + 4], rows: [HALL - 3, HALL - 1] };
const CART = 142;
level.hollow(ROOM + 4, LAST_DOOR.cols[0] - 2, HALL - 11, HALL - 1).hollow(LAST_DOOR.cols[0] - 1, LAST_DOOR.cols[0] - 1, HALL - 8, HALL - 1)
  .hollow(...LAST_DOOR.cols, ...LAST_DOOR.rows).hollow(LAST_DOOR.cols[1] + 1, CART + 3, HALL - 5, HALL - 1)
  .put(CART, HALL - 1, 'E');
for (const col of [P, Q, A, B]) level.island(col - 1, col + 1, LEDGE);
for (const col of [A, B]) level.coins(col - 1, col - 1, LEDGE - 1).coins(col + 1, col + 1, LEDGE - 1);
level.island(S - 6, S - 5, HALL - 4).island(S + 5, S + 6, HALL - 4);

const sharp = (...cols) => cols.map((col) => ({ col, kind: 'sharp' }));
const TURNS = 3800; // the beat of the pairs of eruptions: each half of it after the one before
const pair = (from, phaseMs) => ({ row: HIGH - 1, patches: sharp(from, from + 2), beat: { periodMs: TURNS, phaseMs } });
const TWO = 3000; // the beat of the two resonance crystals that take turns

export const CAVES_DEEP_LEVEL = {
  id: 'caves-1',
  title: 'Glittering Deep',
  world: 'caves',
  cave: true, // the rock goes on past its edges (systems/adventureMap.js)
  test: true, // not a level of the game yet: out of the progress and off the road map
  draft: true, // but played as one: losing all his hearts, he starts again at his last checkpoint
  cat: { speed: 420 },
  hearts: 3,
  music: { track: 'village', bpm: 112 },
  sky: '#26264a',
  hint: 'Glittering Deep',
  map: level.rows(),
  birds: level.birds(),
  crystalDoors: true, // he comes in by a crystal door, and leaves by the minecart: no gate and no portal
  caves: [{ ...ENTRY, shut: true }],
  camera: { zones: [
    { cols: [3, 15], rows: [GREEN - 8, GREEN - 1], middleRow: GREEN - 4.5 }, // the green crystal, and the ledge it throws him to
    { cols: [ROOM + 4, LAST_DOOR.cols[1]], rows: [HALL - 11, HALL - 1], middleRow: HALL - 5 }, // the golem's room, its ledges in view
  ] },
  mines: [
    ...[67, 88, 90, 92, 99].map((col) => ({ col, row: (col < 79 ? START : MINES) - 1 })),
    { col: STAR_WALL - 2, row: DOWN - 1 },
  ],
  crackedWalls: [{ col: STAR_WALL, row: DOWN - 1 }],
  resonators: [
    { col: 104, row: RINGS - 1 },
    { col: 80, row: RINGS - 1, periodMs: TWO },
    { col: 67, row: RINGS - 1, periodMs: TWO, phaseMs: TWO / 2 },
    { col: 53, row: RINGS - 4, periodMs: 2800 },
  ],
  eruptions: [
    { row: HIGH - 1, patches: sharp(42), beat: { periodMs: 3400 } },
    { row: HIGH - 1, patches: sharp(33, 35, 37), beat: { periodMs: TURNS, phaseMs: 1200 } },
    pair(26, 0), pair(22, TURNS / 2), pair(18, 0),
    { row: GREEN - 1, patches: [{ col: FLAT, kind: 'flat' }], beat: { periodMs: 2800 } },
  ],
  rays: [
    { // the lesson: one crystal, one hit
      lamp: { col: 45, row: START - 2, aim: 'right' },
      crystals: [{ col: 49, row: START - 2, aims: ['up', 'right'] }],
      lock: { col: 53, row: START - 2 },
      door: FIRST_DOOR,
      entry: ENTRY,
    },
    {
      lamp: { col: S - 6, row: LIGHT, aim: 'right' },
      crystals: [
        { col: S, row: LIGHT, split: true, aims: ['right', 'down', 'left', 'up'] },
        { col: P, row: LEDGE - 2, aims: ['up', 'right', 'left'] },
        { col: Q, row: LEDGE - 2, aims: ['up', 'left', 'right'] },
        { col: A, row: LEDGE - 2, aims: ['up', 'right', 'downRight'] },
        { col: B, row: LEDGE - 2, aims: ['up', 'right', 'left', 'downRight'] },
      ],
      mirrors: [{ col: S - 3, row: HALL - 1 }, { col: P - 4, row: HALL - 1 }, { col: B + 4, row: HALL - 1 }],
      locks: LOCKS.map((col) => ({ col, row: LIGHT })),
      door: LAST_DOOR,
    },
  ],
  golem: { puzzle: 1, mirror: 0, cols: [ROOM + 4, LAST_DOOR.cols[0] - 1], top: HALL - 11, glimpse: FIST },
  props: [
    { picture: 'mine-lamp', col: 7, row: START - 1, back: true },
    { picture: 'tree-back', col: 22, row: START - 1, back: true },
    { picture: 'hang-crystals', col: 13, row: 4, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 74, row: 5, hang: true, dy: -8 },
    { picture: 'pillar-back', col: 83, row: MINES - 1, back: true },
    { picture: 'barrel', col: 63, row: START - 1, back: true },
    { picture: 'hang-crystals', col: 116, row: 9, hang: true, dy: -8 },
    { picture: 'crystal-pile', col: 110, row: RINGS - 1, back: true },
    { picture: 'pillar-back', col: 91, row: RINGS - 1, back: true },
    { picture: 'mine-lamp', col: 45, row: HIGH - 1, back: true },
    { picture: 'hang-stones', col: 38, row: 19, hang: true, dy: -8 },
    { picture: 'tree-back', col: 25, row: HALL - 1, back: true },
    { picture: 'mine-lamp', col: 14, row: HALL - 1, back: true },
    { picture: 'pillar-back', col: 41, row: HALL - 1, back: true },
    { picture: 'hang-crystals', col: 20, row: 40, hang: true, dy: -8 },
    { picture: 'mine-lamp', col: 76, row: HALL - 1, back: true },
    { picture: 'pillar-back', col: ROOM + 8, row: HALL - 1, back: true },
    { picture: 'mine-cart', col: CART, row: HALL - 1, back: true },
    { picture: 'mine-lamp', col: CART - 3, row: HALL - 1, back: true },
  ],
  // For trying it while developing: /?cave1=<place>.
  places: {
    mines: { col: 60, row: START - 1 }, rings: { col: 119, row: RINGS - 1 }, eruption: { col: 47, row: HIGH - 1 },
    hall: { col: 12, row: HALL - 1 }, golem: { col: 78, row: HALL - 1 },
  },
};
