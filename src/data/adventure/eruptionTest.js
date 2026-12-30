// A small test level for the crystal eruptions (data/adventure/eruption.js), for trying them while developing: open the
// adventure page with ?eruption. It isn't one of the game's levels.
//
// Four parts, each adding one thing, with nothing written on the screen about them:
//   1. sharp crystals on a slow beat: one alone, then three together. Wait, then run past.
//   2. a flat one before a wall too high to jump: it throws him up through the island over it. Coins show the way up.
//   3. sharp ones in two pairs, taking turns, so the safe floor moves; then a flat one up the next wall.
//   4. a wave of sharp ones that runs after him along the floor, to a flat one at the end, which throws him clear of them.
import { mapBuilder } from './mapBuilder.js';

const COLS = 98;
const ROWS = 21;
const FLOOR = 16; // the low floors' surface row: Pix stands on row 15
const STAND = FLOOR - 1;
const HIGH = FLOOR - 7; // the high floors' surface: more than he can jump
const ROOF = 3;
const FLAT = [29, 53, 82]; // the flat crystals' columns, each under an island level with the high floor past it
const WAVE = { from: 61, to: 81 }; // from where he lands, so it comes up behind him, to the last column before its flat one

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  .fill(0, COLS - 1, 0, ROOF)
  .fill(0, 0, ROOF + 1, STAND)
  .fill(31, 40, HIGH, STAND)
  .fill(55, 60, HIGH, STAND)
  .fill(84, COLS - 1, HIGH, STAND)
  .put(3, STAND, '@');
for (const col of FLAT) level.island(col - 1, col + 1, HIGH).coins(col, col, HIGH + 1).coins(col, col, HIGH + 3);
level.put(93, HIGH - 1, 'E');

const row = (patches, timing) => ({ row: STAND, patches, ...timing });
const sharp = (...cols) => cols.map((col) => ({ col, kind: 'sharp' }));
const flat = (col) => ({ col, kind: 'flat' });
const TURNS = 3800; // the two pairs' beat: half of it apart
const waveCols = [];
for (let col = WAVE.from; col < WAVE.to; col += 2) waveCols.push(col);

export const ERUPTION_TEST = {
  id: 'eruption-test',
  title: 'Crystal eruption (test)',
  world: 'caves',
  cave: true,
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  // High enough to show the islands over the low floors.
  camera: { zones: [{ cols: [0, COLS - 1], rows: [ROOF + 1, STAND], middleRow: 11.8 }] },
  sky: '#26264a',
  hint: 'The floor is glowing...\nPink hurts. Green helps.',
  map: level.rows(),
  eruptions: [
    row(sharp(10), { beat: { periodMs: 3400 } }),
    row(sharp(17, 19, 21), { beat: { periodMs: 3800, phaseMs: 1200 } }),
    row([flat(FLAT[0])], { beat: { periodMs: 2800 } }),
    row(sharp(44, 46), { beat: { periodMs: TURNS } }),
    row(sharp(48, 50), { beat: { periodMs: TURNS, phaseMs: TURNS / 2 } }),
    row([flat(FLAT[1])], { beat: { periodMs: 2800 } }),
    row([...sharp(...waveCols), flat(FLAT[2])], { wave: { cols: [61, 83], stepMs: 290 } }),
  ],
};
