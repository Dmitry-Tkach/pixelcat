// A small test level for the angry flower (data/adventure/traps.js, flower), for trying it while
// developing: open the adventure page with ?flowers. It isn't one of the game's levels (`test`: off
// the road map, out of the progress), and where flowers go in a real level is chosen with the owner.
//
// 1. One flower on flat ground, coins over it: walk past it, or stand on its bud for the coins.
// 2. A high island with a crystal, out of a jump's reach from the ground: only a jump from the
//    flower's bud reaches it.
// 3. A pit of spikes with three flowers in it as stepping stones, opening one after another.
// 4. A walker near a flower: lead it into the flower while it bites.
import { mapBuilder } from './mapBuilder.js';

const COLS = 64;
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
  // 4. A walker, and a flower between it and the portal.
  .put(50, STAND, 'g')
  .trap('flower', 54, STAND)
  .put(60, STAND, 'E');

export const FLOWER_TEST = {
  id: 'flower-test',
  title: 'Angry flowers (test)',
  world: 'wood',
  test: true,
  cat: { speed: 420 },
  hearts: 5,
  music: { track: 'village', bpm: 112 },
  sky: '#8fd18f',
  hint: 'Angry flowers!\nStand on a closed bud. When it shakes, jump off!',
  map: level.rows(),
  traps: level.traps(),
};
