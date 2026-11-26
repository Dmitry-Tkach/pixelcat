// World 2, the Autumn Forest, level 3: "The Hollow Oak", its first half: the giant behind the trees
// (the owner's idea, 2026-11-26; data/adventure/giant.js). The Walking Oak walks through the
// background beside the cat, falling behind and catching up, and now and then attacks: it throws
// rocks and branches (a ring shows where), sweeps its claw along the ground (jump it; when it gets
// stuck, hit it), stamps roots up along the ground (get up high), and searches the forest with its
// glowing eyes (hide in a bush). A log it throws at the cat lands across a gap: a bridge.
// Its attacks come in, one kind at a time, as the level goes on:
//   1. The edge of the wood: quiet; the minigun. The oak appears, roaring.
//   2. Throws only, over open ground: learn the ring. A bush to try hiding in. The log over the gap.
//   3. Throws and the claw: low islands to jump onto. A pumpkin.
//   4. Throws and the roots: higher islands to escape them, a crystal on one.
//   5. Everything, its eyes searching too: bushes to hide in, a hill, a boar, a high crystal.
//   6. A quiet run to the end (for now the portal: later the chase, and the fight in the clearing).
// Every coin, crystal and pickup can be reached, and no edge is a blind drop (tests check the routes:
// systems/adventureRoutes.js; the log counts as a bridge). To see it as a picture, run
// node tools/adventure-preview.mjs <out.png> 5 --routes
//
// Letters (see systems/adventureMap.js): # ground, = island, o coin, * crystal, + heart, C checkpoint,
// E portal, @ start, w the minigun, a ammunition, P pumpkin, V boar, > sign.
import { mapBuilder } from './mapBuilder.js';

const COLS = 170;
const ROWS = 26;
const GROUND = 20; // the ground's top row: the cat stands on row 19
const HILL = 18; // the hill in part 5
const LOW = 17; // low islands, an easy hop from the ground
const HIGH = 15; // higher islands, out of the roots' reach

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, GROUND);

// ----- 1. The edge of the wood: the start, the minigun, coins; no attacks yet.
level.put(2, 19, '@').put(5, 19, '>').put(8, 19, 'w').coins(10, 13, 19);

// ----- 2. Throws only: open ground, coins to run through, a low island with coins, a bush (cover)
// to try hiding in. Then the gap the oak's log falls across (bridges, below).
level.coins(17, 20, 19)
  .island(26, 29, LOW).coins(26, 29, LOW - 1)
  .coins(32, 35, 19)
  .gap(41, 45).arc(41, 45, 16, 2)
  .put(48, 19, 'C');

// ----- 3. Throws and the claw: low islands to hop onto over its sweep, a pumpkin, ammunition.
level.island(52, 54, LOW).coins(52, 54, LOW - 1)
  .put(57, 19, 'P')
  .island(60, 62, LOW).put(61, LOW - 1, 'a')
  .island(66, 68, LOW).coins(66, 68, LOW - 1)
  .coins(70, 72, 19);

// ----- 4. Throws and the roots: higher islands (two hops up) to wait out the roots, a crystal on one.
level.island(76, 78, LOW).island(79, 82, HIGH).coins(79, 81, HIGH - 1).put(82, HIGH - 1, '*')
  .coins(84, 86, 19)
  .island(88, 90, LOW).island(91, 94, HIGH).coins(91, 94, HIGH - 1)
  .put(98, 19, 'C').put(100, 19, '+');

// ----- 5. Everything: bushes to hide from its eyes, the hill, a boar on it, a high crystal.
level.coins(103, 106, 19)
  .ground(112, 128, HILL).coins(113, 116, HILL - 1)
  .put(120, HILL - 1, 'V')
  .island(122, 124, 14).island(125, 127, 11).put(126, 10, '*').coins(122, 124, 13)
  .coins(131, 134, 19)
  .island(137, 140, LOW).put(139, LOW - 1, '*')
  .put(144, 19, 'C');

// ----- 6. A quiet run to the portal.
level.coins(148, 154, 19).put(161, 19, 'E');

export const AUTUMN_OAK_LEVEL = {
  id: 'autumn-3',
  title: 'The Hollow Oak',
  world: 'autumn',
  cat: { speed: 420 },
  hearts: 3,
  hint: 'The Hollow Oak\nSomething big walks in the forest...',
  hintsAt: [
    { col: 16, text: 'Watch the ring: run from where it lands!' },
    { col: 22, text: 'Hide in a bush when its eyes search' },
    { col: 50, text: 'Jump over its claw!\nStuck? Hit it!' },
    { col: 74, text: 'A glowing crack: get up high!' },
  ],
  map: level.rows(),
  traps: level.traps(),
  movers: level.movers(),
  birds: level.birds(),
  // The giant behind the trees: where it's there, what it may do where, its bushes and its log.
  giant: {
    from: 12, to: 156,
    zones: [
      { cols: [14, 47], attacks: ['throw'] },
      { cols: [48, 73], attacks: ['throw', 'claw'] },
      { cols: [74, 97], attacks: ['throw', 'roots'] },
      { cols: [98, 150], attacks: ['throw', 'claw', 'roots', 'search'] },
    ],
    covers: [{ col: 23, row: 19 }, { col: 36, row: 19 }, { col: 64, row: 19 }, { col: 108, row: 19 }, { col: 118, row: HILL - 1 }, { col: 133, row: 19 }],
    bridges: [{ at: 36, from: 41, to: 45, row: GROUND }],
  },
  places: { giantStart: { col: 12, row: 19 }, logGap: { col: 36, row: 19 }, claw: { col: 50, row: 19 }, roots: { col: 75, row: 19 }, search: { col: 102, row: 19 } },
};
