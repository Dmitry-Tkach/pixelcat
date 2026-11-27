// World 2, the Autumn Forest, level 3: "The Hollow Oak", its first half: the chase. The Storm Owl
// (the owner's boss, 2026-11-27; data/adventure/owl.js) flies along with the cat through the forest,
// attacking: a fan of feathers (run out of it, or slip between them), a swoop (jump it, or get up on an
// island), a charge across at his height (jump it). It laughs when it hits him and fumes when he gets
// away; missing again and again enrages it (quicker, fiercer), and every third miss in a row it's
// embarrassed. In the chase it makes no mistakes: its weak moments are for its fight, later.
// The level, for now the old giant's layout (the owner will redesign it for the owl):
//   1. The edge of the wood: quiet; the minigun. The owl flies in.
//   2. Open ground, coins to run through, a low island, the gap.
//   3. Low islands to hop onto over its swoops. A pumpkin.
//   4. Higher islands, a crystal on one.
//   5. A hill, a boar on it, a high crystal.
//   6. A quiet run to the end: the owl flies off (for now the portal: later the fight in the clearing).
// Every coin, crystal and pickup can be reached, and no edge is a blind drop (tests check the routes:
// systems/adventureRoutes.js). To see it as a picture, run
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
const HIGH = 15; // higher islands, two hops up

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, GROUND);

// ----- 1. The edge of the wood: the start, the minigun, coins; no attacks yet.
level.put(2, 19, '@').put(5, 19, '>').put(8, 19, 'w').coins(10, 13, 19);

// ----- 2. Open ground, coins to run through, a low island with coins; then a gap to jump.
level.coins(17, 20, 19)
  .island(26, 29, LOW).coins(26, 29, LOW - 1)
  .coins(32, 35, 19)
  .gap(42, 44).arc(42, 44, 17, 2)
  .put(48, 19, 'C');

// ----- 3. Low islands to hop onto over its sweep, a pumpkin, ammunition.
level.island(52, 54, LOW).coins(52, 54, LOW - 1)
  .put(57, 19, 'P')
  .island(60, 62, LOW).put(61, LOW - 1, 'a')
  .island(66, 68, LOW).coins(66, 68, LOW - 1)
  .coins(70, 72, 19);

// ----- 4. Higher islands (two hops up), a crystal on one.
level.island(76, 78, LOW).island(79, 82, HIGH).coins(79, 81, HIGH - 1).put(82, HIGH - 1, '*')
  .coins(84, 86, 19)
  .island(88, 90, LOW).island(91, 94, HIGH).coins(91, 94, HIGH - 1)
  .put(98, 19, 'C').put(100, 19, '+');

// ----- 5. The hill, a boar on it, a high crystal.
level.coins(103, 106, 19)
  .ground(112, 128, HILL).coins(113, 116, HILL - 1)
  .put(120, HILL - 1, 'V')
  .island(122, 124, 14).island(125, 127, 11).put(126, 10, '*').coins(122, 124, 13)
  .coins(131, 134, 19)
  .island(137, 140, LOW).put(139, LOW - 1, '*')
  .put(144, 19, 'C');

// ----- 6. A quiet run to the portal: the owl flies off.
level.coins(148, 154, 19).put(161, 19, 'E');

export const AUTUMN_OAK_LEVEL = {
  id: 'autumn-3',
  title: 'The Hollow Oak',
  world: 'autumn',
  cat: { speed: 420 },
  hearts: 3,
  hint: 'The Hollow Oak\nSomething flies in the forest...',
  hintsAt: [
    { col: 16, text: 'Its feathers: run out of the fan,\nor slip between them!' },
    { col: 50, text: 'It swoops and charges: jump!' },
  ],
  map: level.rows(),
  traps: level.traps(),
  movers: level.movers(),
  birds: level.birds(),
  // The Storm Owl: the columns it chases him between (data/adventure/owl.js).
  owl: { from: 12, to: 156 },
  // Places to start at in development (?at=...).
  places: { owlStart: { col: 12, row: 19 }, owlIslands: { col: 50, row: 19 }, owlHill: { col: 102, row: 19 } },
};
