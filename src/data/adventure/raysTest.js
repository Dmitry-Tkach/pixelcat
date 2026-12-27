// A small test level for the crystal ray puzzle (data/adventure/rays.js), for trying it while
// developing: open the adventure page with ?rays. It isn't one of the game's levels (`test`: off the road
// map, out of the progress), in the Crystal Cavern's look (data/adventure/cavesArt.js): a cave, closed all round.
//
// Four crystals, from the lamp to the lock of the door before the portal:
//   1. on the ground, by the lamp: at first its light runs into a rock. One hit sends it up;
//   2. on an island: three aims, one of them on;
//   3. on the next island, across the spikes: one hit sends the light back down;
//   4. on the ground, a walker by it: two hits send it into the lock.
// No minigun here (the owner's choice, 2026-12-27): he turns them all with his claws.
import { mapBuilder } from './mapBuilder.js';

const COLS = 48;
const ROWS = 16;
const FLOOR = 13; // the floor's surface row: Pix stands on row 12
const STAND = FLOOR - 1;
const LIGHT = FLOOR - 2; // the row of the light of what stands on the floor
const ISLAND = 9;
const HIGH_LIGHT = ISLAND - 2;
const DOOR = { cols: [38, 39], rows: [FLOOR - 3, STAND] };

const BLOCK = { col: 15, row: LIGHT }; // the rock that stops the first light

const level = mapBuilder(COLS, ROWS)
  .ground(0, COLS - 1, FLOOR)
  // The cave: its roof, lower at the ends, and its two side walls.
  .fill(0, COLS - 1, 0, 1)
  .fill(0, 8, 2, 3)
  .fill(29, COLS - 1, 2, 3)
  .fill(0, 0, 4, STAND)
  .fill(COLS - 1, COLS - 1, 4, STAND)
  .fill(BLOCK.col, BLOCK.col + 1, LIGHT, STAND)
  .island(17, 20, ISLAND)
  .island(23, 26, ISLAND)
  .fill(...DOOR.cols, 4, DOOR.rows[0] - 1) // the wall the door is in
  .put(3, STAND, '@')
  .coins(21, 22, ISLAND - 3)
  .put(32, STAND, 'g')
  .put(44, STAND, 'E');
for (let col = 20; col <= 23; col++) level.put(col, STAND, '^');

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
  // Scenery, none of it where the light runs but dark, behind it.
  props: [
    { picture: 'tree-back', col: 10, dx: -10, row: STAND, back: true },
    { picture: 'pillar-back', col: 33, row: STAND, back: true },
    { picture: 'tree', col: 42, row: STAND, back: true },
    { picture: 'violet-stones', col: 1, row: STAND, dx: 20 },
    { picture: 'crystal-rocks', col: 41, row: STAND, dx: -10 },
    { picture: 'hang-crystals', col: 5, row: 4, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 12, row: 2, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 21, row: 2, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 27, row: 2, hang: true, dy: -8 },
    { picture: 'hang-crystals', col: 34, row: 4, hang: true, dy: -8 },
    { picture: 'hang-stones', col: 44, row: 4, hang: true, dy: -8 },
  ],
  hint: 'Bring the light to the door!\nHit a crystal (X) to turn it.',
  map: level.rows(),
  hiddenTiles: [LIGHT, STAND].map((row) => ({ cols: [BLOCK.col, BLOCK.col + 1], row })), // under its picture
  rays: [{
    lamp: { col: 7, row: LIGHT, aim: 'right' },
    crystals: [
      { col: 13, row: LIGHT, aims: ['right', 'upRight'] },
      { col: 17, row: HIGH_LIGHT, aims: ['upRight', 'downRight', 'right'] },
      { col: 25, row: HIGH_LIGHT, aims: ['right', 'downRight'] },
      { col: 29, row: LIGHT, aims: ['up', 'upRight', 'right'] },
    ],
    lock: { col: 35, row: LIGHT },
    door: DOOR,
    blocks: [BLOCK],
  }],
};
