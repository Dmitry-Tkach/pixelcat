// The third adventure level: Heart of the Tree, the Wood world's boss level. Up into the giant tree,
// through its branches and the old ruins in it, to the Rootbreaker (data/adventure/rootbreaker.js),
// the stone guardian of the forest's heart, and past him to the portal. Longer than levels 1 and 2.
// (A second path, through caves under the tree to a troll, was tried and dropped by the owner; the
// arrow stones it used stay in systems/adventure/arrowStones.js for another level.)
//
// The map: the forest floor's surface at row 34, a river in the gap after the start. Letters as in
// wood.js and wood2.js.
import { mapBuilder } from './mapBuilder.js';

const COLS = 240;
const ROWS = 38; // four rows under the floor, as in the other Wood levels, so the camera shows as much ground
const SURFACE = 34; // the forest floor's surface row: the cat stands on row 33

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, SURFACE);

// ----- The start: on the forest floor, the minigun, a crate of rounds and a goon. Then a river: the
// way on is up the ladder, into the branches.
level.put(2, 33, '@').put(4, 33, '>').put(7, 33, 'b')
  .put(8, 33, 'w').coins(10, 13, 31).put(15, 33, 'a')
  .put(19, 33, 'g').put(22, 33, 'p')
  .put(27, 33, '/') // up
  .gap(30, 47); // the river

// ===== The jungle path: up the ladder by the signpost, across the river on branches, and on in the
// trees. Its star is the angry mushroom (data/adventure/traps.js): it bounces him up high while
// calm, then shakes and bites, so each bounce is timed. Built up:
// (J1) one to play with, then one by a trunk, the only way over it; (J2) thorn pits,
// crumbling leaves and a dart idol, a crystal on an arch a mushroom reaches; (J3) a breather in old ruins:
// maces swinging under arches, a rifle gunner, a heart; (J4) mushrooms in a chain, high over water, a
// pterodactyl over the gap, a crystal on the chain and a secret one out of sight above.
// Then the Rootbreaker's arena, and on to the Heart of the Tree.
const thorns = (from, to) => { // a thorn pit in the ground: two cells deep, spikes at its bottom
  level.hollow(from, to, SURFACE, SURFACE + 1);
  for (let c = from; c <= to; c++) level.put(c, SURFACE + 1, '^');
};

// ----- J0. Up the ladder, and across the river on branches.
level.island(25, 29, 26).ladder(28, 26, 33)
  .island(32, 35, 25).island(38, 41, 24).island(44, 47, 26)
  .island(33, 36, 31).island(41, 45, 30) // low branches over the river: somewhere to land, in view from the edges
  .coins(33, 34, 23).coins(39, 40, 22).coins(45, 46, 24);

// ----- J1. Vine Gate: an angry mushroom to play with, a column of coins over it and no ledge; then
// a cone head, and a trunk too high to climb with a second mushroom by it: bounce to its branch,
// the only way over. The play mushroom is 11 cells from that branch, past a bounce and a double jump
// (about 9), so the second mushroom can't be skipped.
level.trap('angryMushroom', 49, 33).coins(49, 49, 29).coins(49, 49, 26).coins(49, 49, 23)
  .put(56, 33, 'c') // a cone head by the mushroom: deal with it before timing the bounce
  .trap('angryMushroom', 62, 33).island(61, 63, 25).coins(62, 62, 24)
  .fill(64, 65, 22, SURFACE - 1).coins(64, 65, 20) // the trunk
  .island(67, 69, 27); // a step down from it

// ----- J2. Broken Aqueduct: a checkpoint, thorn pits, crumbling leaves over the widest, and past
// them a dart idol, its darts dying out before the leaves. A crystal on an arch, reached from a mushroom.
level.put(67, 33, 'C');
thorns(72, 74);
thorns(80, 82);
thorns(86, 92);
level.put(88, 33, '%').put(89, 33, '%').put(90, 33, '%')
  .coins(73, 73, 31).coins(81, 81, 31).coins(88, 90, 31)
  .trap('idol', 101, 33, { facing: -1 }) // its darts fall away (640 px) at column 91, past the leaves: met alone first
  .trap('angryMushroom', 103, 33).island(103, 106, 25).put(104, 24, '*');

// ----- J3. Bell Ruins: a checkpoint, two maces swinging under ruined arches over firm ground, a heart,
// and a rifle gunner on a low ruined tower, four cells up: he can be shot from a jump, or from up on
// the tower.
level.put(110, 33, 'C')
  .island(118, 122, 27).trap('mace', 120, 28, { hanging: true, chain: 237, swingDeg: 30 })
  .island(130, 134, 27).trap('mace', 132, 28, { hanging: true, chain: 237, swingDeg: 30, phaseMs: 1600 })
  .put(126, 33, '+').coins(119, 121, 31).coins(131, 133, 31)
  // Thorns on the arches' tops (the High Ropes, below): no jumping from them up to a rope halfway.
  .put(118, 26, '^').put(119, 26, '^').put(120, 26, '^').put(121, 26, '^').put(122, 26, '^')
  .put(130, 26, '^').put(131, 26, '^').put(132, 26, '^').put(133, 26, '^').put(134, 26, '^')
  .island(137, 140, 30).put(138, 29, '3');

// The High Ropes (the owner, 2026-12-22): a hard rope path, over the Bell Ruins, the other way on.
// The owner found it not hard enough at first, so: four ropes, fast, each its own length and speed
// (no two jumps timed alike), with gaps of 11, 10 and 6 cells. In each gap a pterodactyl flies to
// and fro across it, and a second hovers up and down in the middle one (the flyers are divers that
// never wake: they dive only at him on solid ground, so on the ropes they're moving walls). The
// rifle gunner on the ruined tower below shoots up at him. The canopies are thorny on top, and so
// are the arches, so it's rope to rope all the way. A fall lands him back in the ruins, among the
// maces. The last rope throws him up onto the branch by the Spore Lift's trunk top: past its
// mushrooms, but past its checkpoint too.
const HIGH_ROPES = {
  steps: [{ from: 111, to: 113, row: 29 }, { from: 114, to: 116, row: 24 }],
  beamRow: 15,
  ropes: [
    { col: 120, length: 4, periodMs: 2200, step: 0 },
    { col: 131, length: 3.5, periodMs: 1800, step: 0.55 },
    { col: 141, length: 4.5, periodMs: 2500, step: 0.2 },
    { col: 147, length: 3, periodMs: 1600, step: 0.7, beamRow: 13 }, // higher: it throws him up onto the branch
  ],
  // In each gap a pterodactyl on a wide beat; in the middle one, a second one too, hovering up and down.
  birds: [
    { kind: 'diver', col: 125, row: 19, patrol: 2 },
    { kind: 'diver', col: 135, row: 18, patrol: 2 },
    { kind: 'hover', col: 134, row: 20 },
    { kind: 'diver', col: 143, row: 18, patrol: 1.5 },
  ],
};
for (const { from, to, row } of HIGH_ROPES.steps) level.island(from, to, row);
for (const { col, length, periodMs, step, beamRow = HIGH_ROPES.beamRow } of HIGH_ROPES.ropes) {
  level.island(col - 2, col + 2, beamRow - 1) // the scrap of canopy the beam hangs from
    .swing(col, beamRow, { length, periodMs, phaseMs: step * periodMs });
  // Thorns on the canopy, so he can't hop up onto it and run along the tops, skipping ropes.
  for (let c = col - 2; c <= col + 2; c++) level.put(c, beamRow - 2, '^');
}
// Divers that never wake (their wake column is past the level): they only fly their beat.
for (const { kind, col, row, patrol } of HIGH_ROPES.birds) level.bird(kind, col, row, kind === 'diver' ? { patrol, wake: COLS + 1 } : {});
level.arc(123, 128, 17, 1).arc(134, 138, 17, 1).arc(143, 145, 17, 1); // coins over the gaps, for jumps at the top of a swing

// ----- J4. Spore Lift: a checkpoint, then a tall trunk, crossed by two mushrooms in a chain: one on the
// ground to a branch, one on the branch to a branch above, by the trunk's top. Beyond it, water, as
// the river (a fall costs a heart, back to the checkpoint, not a pit of thorns to climb out of): high branches
// over it, crumbling leaves over the widest gap with a pterodactyl hovering by them; a mushroom to a crystal
// above; and, out of sight over the last branch, a secret crystal one odd coin hints at.
level.put(145, 33, 'C')
  .trap('angryMushroom', 149, 33).island(148, 151, 25).trap('angryMushroom', 150, 24)
  .island(148, 151, 17) // the second mushroom throws him straight up to this branch, by the trunk's top
  .island(143, 146, 23) // a branch under its left end: a step off it lands in view
  .fill(152, 153, 19, SURFACE - 1).coins(152, 153, 17); // the tall trunk
level.gap(154, 185);
level.island(157, 160, 19).trap('angryMushroom', 159, 18).island(160, 163, 10).put(161, 9, '*')
  .put(163, 19, '%').put(164, 19, '%')
  .bird('hover', 166, 16)
  .island(168, 171, 22).coins(169, 169, 17).island(170, 173, 13).put(172, 12, '*') // the secret, above
  .trap('angryMushroom', 169, 21)
  .island(176, 179, 21) // a branch under the secret's right edge, so the way down is in view
  .island(175, 178, 26).island(181, 184, 30).coins(176, 177, 24).coins(182, 183, 28);

// ----- The Rootbreaker's arena (data/adventure/rootbreaker.js): a checkpoint and a crate of explosive
// rounds, then his floor, with a low ledge each side, three cells up: from a ledge (or a jump, or a
// fist stuck in the floor) a round reaches his core, and his sweep passes under. Above each ledge a
// higher branch; and over his head the top branch, with a minigun on it (a reload for a cat who has
// one). His fists, shoulder stones and eye lasers reach them all. Beating him crumbles his door, on
// to the Heart of the Tree.
level.put(189, 33, 'C').put(191, 33, 'e')
  .island(196, 198, 31).island(211, 213, 31).put(197, 30, 'a')
  .island(197, 199, 28).island(209, 211, 28)
  .island(202, 206, 25).put(204, 24, 'w');

// ----- The Heart of the Tree: past his door, the portal.
level.put(229, 33, 'b').put(234, 33, 'E');

export const WOOD_HEART_LEVEL = {
  id: 'wood-3',
  title: 'Heart of the Tree',
  world: 'wood',
  cat: { speed: 420 },
  hearts: 3,
  hint: 'Heart of the Tree\nTime your bounces: the angry mushrooms bite!',
  water: { row: SURFACE + 1 },
  map: level.rows(),
  movers: level.movers(),
  traps: level.traps(),
  swings: level.swings(), // the High Ropes (J3)
  birds: level.birds(),
  // The boss (AdventureScene buildBoss): he waits in his arena until the cat walks in; beating him
  // crumbles his door.
  bosses: [
    {
      // His arena is one screen wide (20 cells), so the camera frames it whole (rising after a cat
      // up high); a gate shuts behind the cat as he wakes. Their stones are 8 high, and the walls go
      // on unseen to row SURFACE - 22, past a double jump from the top branch.
      kind: 'rootbreaker', col: 204, floor: SURFACE, arena: { left: 195, right: 214 },
      gate: { col: 194, rows: [SURFACE - 8, SURFACE - 1], wallTo: SURFACE - 22 },
      door: { col: 215, rows: [SURFACE - 8, SURFACE - 1], wallTo: SURFACE - 22 },
      hint: 'The Rootbreaker!\nMake him miss a smash, then hit his core',
    },
  ],
  places: {
    jungle: { col: 67, row: 33 },
    ruins: { col: 110, row: 33 },
    sporeLift: { col: 145, row: 33 },
    rootbreaker: { col: 189, row: 33 },
  },
};
