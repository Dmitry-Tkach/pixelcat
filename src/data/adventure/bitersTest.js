// A small test level for the biting traps, the angry flower and the angry mushroom
// (data/adventure/traps.js), for trying them while developing: open the adventure page with
// ?biters. It isn't one of the game's levels (`test`: off the road map, out of the progress), and
// where they go in a real level is chosen with the owner.
//
// 1. One flower on flat ground, coins over it: walk past it, or stand on its bud for the coins.
// 2. A high island with a crystal, out of a jump's reach from the ground: only a jump from the
//    flower's bud reaches it.
// 3. A pit of spikes with three flowers in it as stepping stones, opening one after another.
// 4. A walker near a flower: lead it into the flower while it bites.
// 5. An angry mushroom under a very high island with a crystal: only its bounce reaches it, while
//    it's calm.
import { mapBuilder } from './mapBuilder.js';

const COLS = 80;
const ROWS = 14;
const FLOOR = 12; // the floor's surface row: Pix stands on row 11
const STAND = FLOOR - 1;
const PIT = { from: 31, to: 43, flowers: [33, 37, 41] };

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, FLOOR);
level.put(2, STAND, '@')
  // 1. One flower, coins over it.
  .trap('flower', 10, STAND).coins(9, 11, 7)
  // 2. The flower under the high island: 7 rows up from the floor, 5 from the bud's top.
  .trap('flower', 18, STAND)
  .island(20, 25, 5).coins(21, 23, 4).put(24, 4, '*');
// 3. The spike pit and its three flowers, a lag between them, so they open one after another.
for (let col = PIT.from; col <= PIT.to; col++) if (!PIT.flowers.includes(col)) level.put(col, STAND, '^');
PIT.flowers.forEach((col, i) => level.trap('flower', col, STAND, { phaseMs: i * 1200 }));
level.coins(33, 41, 8)
  // 4. A walker, and a flower beyond it.
  .put(50, STAND, 'g')
  .trap('flower', 54, STAND)
  // 5. The angry mushroom, and the island 9 rows up: out of any jump's reach, in its bounce's.
  .trap('angryMushroom', 64, STAND)
  .island(66, 71, 3).coins(67, 69, 2).put(70, 2, '*')
  .put(76, STAND, 'E');

export const BITERS_TEST = {
  id: 'biters-test',
  title: 'Biting traps (test)',
  world: 'wood',
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#8fd18f',
  hint: 'Angry flowers and mushrooms!\nStand on a bud, bounce on a cap.\nWhen they shake, get off!',
  map: level.rows(),
  traps: level.traps(),
};
