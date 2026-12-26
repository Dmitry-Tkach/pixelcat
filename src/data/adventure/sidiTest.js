// A small test level for Sidi's help, for trying it while developing: open the adventure page with
// ?sidi. It isn't one of the game's levels (`test`: off the road map, out of the progress), and its
// spots are only examples: where Sidi helps in a real level is chosen with the owner, spot by spot.
//
// 1. A scene spot: a gate shuts the way, its lever out of Pix's reach behind it. As he walks up,
//    he stops, and the camera shows Sidi turning the lever.
// 2. A call spot: a high island, too high to jump to. Its sign shows the help key; she drops her
//    ladder down from it.
// 3. Two gunners: the help key near them sends her to strike or bomb them.
import { mapBuilder } from './mapBuilder.js';

const COLS = 60;
const ROWS = 14;
const FLOOR = 12; // the floor's surface row: Pix stands on row 11
const GATE_COL = 15;

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, FLOOR);
level.put(2, 11, '@').put(5, 11, 'b').coins(7, 10, 10)
  // The gate's wall: from the gate's top up near the sky, so only Sidi can fly over it.
  .fill(GATE_COL, GATE_COL, 2, 6)
  .coins(19, 21, 10)
  // The high island, seven rows up (out of a jump's reach), with the ladder's column at its left
  // end, and a crystal on it.
  .island(25, 31, 4).coins(27, 29, 3).put(30, 3, '*')
  .put(36, 11, 'p')
  // The gunners, on islands ahead.
  .island(41, 43, 9).put(42, 8, '5')
  .island(47, 49, 8).put(48, 7, '5')
  .coins(40, 50, 10)
  .put(57, 11, 'E');

export const SIDI_TEST = {
  id: 'sidi-test',
  title: 'Sidi\'s help (test)',
  world: 'wood',
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'chase', bpm: 138 },
  sky: '#86c98a',
  hint: 'Sidi\'s help!\nWatch her open the gate, press E by the high island,\nand press E near the gunners to send her at them.',
  sidi: {
    gates: [{ name: 'first', col: GATE_COL, rows: [7, 11] }],
    jobs: [
      { kind: 'lever', col: GATE_COL + 3, row: 11, opens: 'first', scene: { when: { cols: [9, 11], rows: [11, 11] } } },
      { kind: 'ladder', col: 25, row: 4, bottom: 11, side: -1, call: true },
    ],
  },
  map: level.rows(),
};
