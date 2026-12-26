// World 2, the Autumn Forest, level 3: "Wings of the Storm" (the owner's name, 2026-11-30; it was "The
// Hollow Oak", but the oak is gone): the chase, and its fights. The Storm Owl
// (the owner's boss, 2026-11-27; data/adventure/owl.js) hunts the cat through the forest, the way
// Rayman Legends' chases go: mostly it's a threat in the background, flying behind him (now and then
// overtaking and looking back), while he runs and jumps through the forest's obstacles. Only in the
// open stretches between them (owl.attacks) does it come forward and attack: a fan of feathers (run
// out of it, or slip between them), or a charge at his height (jump it); no dives from above. It laughs
// when it hits him and fumes when he gets away; missing again and again enrages it, and every third
// miss in a row it's embarrassed. In the chase it makes no mistakes: its weak moments are its fights'.
// Three times on the way (the owner's plan, 2026-11-28; owl.fights) the camera stops and he must fight
// it: dodge its attacks and hit it in its weak moments (stuck in the ground, or dizzy against one of
// the place's stones), three times, and it flies off and the chase goes on. The third, in the clearing, beats it (data/adventure/owl.js).
//
// The run, faster and harder as it goes (each obstacle met alone first, then mixed):
//   1. The edge of the wood: the start, the minigun. The owl flies in behind him.
//   2. Spike pits to jump, a pumpkin to stomp, a mushroom to bounce up for coins.
//   3. FIGHT 1: the way shut, low islands to jump onto. Gentle: only its feathers and its swoop.
//   In every fight its rockets and storm feathers break the islands, three shots each.
//   4. The crumbling canopy: a long drop crossed on crumbling leaves and two islands. Don't stop. Then
//      a zip line over the rest of the drop (data/adventure/ropes.js), as Rayman Legends': from a tall
//      pole on the crystal's island down to one on the far ground. He jumps up to catch it, slides
//      down by himself through a line of coins, and is flung off its end onto the ground.
//   5. The boar run: a charging boar, spikes to hop, a mole popping up.
//   6. FIGHT 2 (a checkpoint before it): a crystal on a stone, two low islands. Its feathers, swoop,
//      pass, rockets and ram.
//   7. Crushers and logs: two stone crushers slamming on the path, a gap crossed on moving logs, a
//      dart idol at its far side.
//   8. OPEN GROUND, the hill: its attacks with a squirrel throwing acorns from above; a high crystal.
//   9. The last dash (its last attack over the spike pit): a spike pit and crumbling leaves over a gap,
//      a diving bird; then FIGHT 3 in the clearing (two low islands), the owl enraged, with everything it has. Beaten,
//      it's gone, and the portal is just past the clearing.
// Every coin, crystal and pickup can be reached, and no edge is a blind drop (tests check the routes:
// systems/adventureRoutes.js). To see it as a picture, run
// node tools/adventure-preview.mjs <out.png> 5 --routes
//
// Letters (see systems/adventureMap.js): # ground, = island, o coin, * crystal, + heart, C checkpoint,
// E portal, @ start, w the minigun, a ammunition, P pumpkin, V boar, M mole, 4 squirrel, ^ spike,
// % crumbling leaves, > sign. Ropes aren't letters: rope() lists them.
import { mapBuilder } from './mapBuilder.js';

const COLS = 376;
const ROWS = 26;
const GROUND = 20; // the ground's top row: the cat stands on row 19
const PIT = 23; // a spike pit's floor: three rows down, its spikes on row 22
const HILL = 18; // the hill in part 8
const LOW = 17; // low islands, an easy hop from the ground
const HIGH = 15; // higher islands, two hops up
const CRUSHER = 12; // where a crusher waits, high over the path (room to jump under it)
// The zip-line run (part 4) made the level this many columns longer: everything after it, written from
// its own columns, is placed this much further on (mapBuilder's shifted).
const ZIP_RUN = 30;

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, GROUND);
// A spike pit, from column `from` to `to`, spikes all along its floor (built with `b`: the level, or a
// shifted part of it).
const spikePit = (from, to, b = level) => {
  b.ground(from, to, PIT);
  for (let c = from; c <= to; c++) b.put(c, PIT - 1, '^');
  return b;
};

// ----- 1. The edge of the wood: the start, the minigun, coins. The owl comes in behind.
level.put(2, 19, '@').put(5, 19, '>').put(8, 19, 'w').coins(11, 16, 19);

// ----- 2. Spike pits to jump, a pumpkin, a mushroom bounce for coins.
spikePit(22, 23).arc(21, 24, 17, 2);
level.coins(27, 29, 19);
spikePit(32, 34).arc(31, 35, 17, 2);
level.put(39, 19, 'P');
level.trap('angryMushroom', 45, 19).coins(45, 45, 15).coins(45, 45, 14); // a bounce up for the coins
spikePit(48, 51).arc(47, 52, 16, 2);
level.put(53, 19, 'C');

// ----- 3. Fight 1, between edges at 55 and 90 (wider than the screen: the owner's wish, 2026-11-29,
// the camera slides with him): islands at different heights (the owner's wish), low ones from the
// ground, the highest reached from the ones beside them, like steps.
level.island(59, 61, LOW)
  .island(64, 66, HIGH).coins(64, 66, HIGH - 1)
  .island(70, 72, HIGH - 1)
  .coins(61, 63, 19).coins(72, 75, 19)
  .island(76, 78, LOW - 1)
  .island(82, 84, HIGH - 1).coins(82, 84, HIGH - 2)
  .island(87, 89, LOW)
  .coins(86, 89, 19)
  // A checkpoint at the canopy's lip, just past the fight (a fall in the canopy starts here, not back
  // through the fight's place: the review, 2026-11-30).
  .put(92, 19, 'C');

// ----- 4. The crumbling canopy: the ground falls away; crumbling leaves and two islands across. Then
// the zip-line run (the owner's wish, 2026-11-29): three zip lines down over the drop, each from a
// tall pole on a small island, as Rayman Legends' rides go: slide, land, jump up to the next, slide.
// Each has its obstacles (data/adventure/ropes.js): a thorny knot on the first (hop over it); a low
// branch on the second (don't hop under it) and a knot after it; the third broken (hop across the
// gap). Coins in arcs over each, for a good hop; a crystal for the hop over rope 2's knot. A checkpoint
// on the island before it. The branch stands well before rope 2's knot, so there's time to pass under it
// and then hop (the review, 2026-11-30: 0.3 s was too tight).
level.gap(93, 151)
  .put(94, 18, '%').put(95, 18, '%')
  .put(98, 17, '%').put(99, 17, '%')
  .island(102, 104, 16).coins(102, 104, 15)
  .put(107, 16, '%').put(108, 16, '%')
  .island(111, 113, 15).put(112, 14, 'o').put(113, 14, 'C')
  .rope([111, 14, 'tall'], [124, 16, 'tall'], { knots: [118] }).arc(116, 120, 11, 1)
  .island(124, 127, 17)
  .rope([127, 16, 'tall'], [140, 18, 'tall'], { branches: [130], knots: [136] }).put(135, 13, 'o').put(136, 12, '*').put(137, 13, 'o')
  .island(140, 143, 19)
  .rope([143, 18, 'tall'], [153, 19, 'tall'], { gaps: [[147, 148]] }).arc(146, 149, 14, 1)
  .put(155, 19, 'C');

// Everything after the run, written from its own columns, ZIP_RUN further on.
const later = level.shifted(ZIP_RUN);

// ----- 5. The boar run: a charging boar, spikes to hop, a mole.
later.put(134, 19, 'V')
  .put(139, 19, '^').arc(138, 140, 17, 1)
  .put(144, 19, '^').arc(143, 145, 17, 1)
  .island(147, 149, LOW).put(148, LOW - 1, 'a')
  .put(151, 19, 'M')
  .coins(157, 160, 19);

// ----- 6. Fight 2, between edges at 156 and 196 (a checkpoint before it; wider than the screen): three
// stones for its rams to crash into (one in the middle, so a crash is never far from him), the crystal
// coins on them; islands at different heights between them (high ones reached from a stone or a lower
// island), which its rockets break (the owner's wish, 2026-11-29: islands in every fight); a heart on
// the last stone (not an island: a broken one would leave it in the air); a checkpoint after it.
later.put(154, 19, 'C')
  .rock([{ cols: [159, 161], rows: [17, 19] }], { look: 'rune' }).coins(159, 161, 16)
  .island(164, 166, HIGH).coins(164, 166, HIGH - 1).island(169, 171, LOW)
  .coins(163, 166, 19)
  .rock([{ cols: [175, 177], rows: [17, 19] }], { look: 'rune' }).coins(175, 177, 16)
  .island(180, 182, HIGH - 1).island(185, 187, LOW - 1).coins(185, 187, LOW - 2)
  .coins(181, 184, 19)
  .rock([{ cols: [191, 193], rows: [17, 19] }], { look: 'rune' }).put(192, 16, '+')
  .put(197, 19, 'C');

// ----- 7. Crushers and logs: two crushers slamming on the path, the gap on moving logs, a dart idol.
later.trap('crusher', 199, CRUSHER).coins(198, 200, 19)
  .trap('crusher', 204, CRUSHER, { phaseMs: 900 }).coins(203, 205, 19)
  .gap(209, 222)
  .mover(209, 18, { across: 5, width: 3 })
  .mover(216, 17, { across: 3, width: 3 })
  // Coins over the logs, the crystal at their top: earned with a jump from a moving log (the review).
  .put(210, 14, 'o').put(211, 13, 'o').put(212, 13, 'o').put(213, 12, 'o').put(214, 12, 'o').put(215, 12, '*')
  .put(216, 12, 'o').put(217, 12, 'o').put(218, 13, 'o').put(219, 13, 'o').put(220, 14, 'o')
  // Spikes a little after the landing, so he lands, then meets them, then the dart (the review).
  .put(228, 19, '^').put(229, 19, '^').arc(227, 230, 17, 2)
  .trap('idol', 233, 19, { facing: -1 })
  .put(237, 19, 'C');

// ----- 8. Open ground, the hill: its attacks, a squirrel throwing acorns from above, a high crystal.
later.coins(241, 244, 19)
  .ground(248, 266, HILL).coins(249, 252, HILL - 1).put(253, HILL - 1, 'a') // ammo for the last fight
  .put(256, HILL - 1, 'P')
  .island(258, 261, 13).put(259, 12, '4')
  .island(263, 265, 11).put(264, 10, '*')
  .coins(269, 272, 19);

// ----- 9. The last dash: a spike pit, crumbling leaves over a gap, a diving bird; the clearing.
spikePit(277, 280, later).arc(276, 281, 16, 2);
later.gap(286, 295)
  .put(287, 18, '%').put(288, 18, '%')
  .put(291, 17, '%').put(292, 17, '%')
  .bird('diver', 290, 11)
  .put(297, 19, 'C')
  // Fight 3, between edges at 298 and 336 (wider than the screen): its stones, for its rams to crash
  // into (one in the middle), and its islands at different heights, for its rockets and storm to break.
  .rock([{ cols: [301, 303], rows: [17, 19] }], { look: 'rune' })
  .rock([{ cols: [316, 318], rows: [17, 19] }], { look: 'rune' })
  .rock([{ cols: [330, 332], rows: [17, 19] }], { look: 'rune' })
  .island(305, 307, LOW - 1).island(310, 312, HIGH - 1).island(320, 322, HIGH).island(325, 327, LOW)
  .put(317, 16, '+') // a heart on the middle stone, for the hardest fight
  .coins(305, 310, 19).coins(321, 326, 19)
  .put(339, 19, 'E');

export const AUTUMN_STORM_LEVEL = {
  id: 'autumn-3',
  title: 'Wings of the Storm',
  world: 'autumn',
  cat: { speed: 420 },
  hearts: 3,
  hint: 'Wings of the Storm\nSomething is hunting you...',
  hintsAt: [
    { col: 14, text: 'The owl is after you: keep running!' },
    { col: 91, text: 'The leaves crumble: don\'t stop!' },
    { col: 109, text: 'Jump up to the rope and zip down it!\nSpace jumps off · ↓ lets go' },
    { col: 113, text: 'Space hops over thorns and gaps\nDon\'t hop under branches!' },
    { col: 196 + ZIP_RUN, text: 'Time the crushers' },
  ],
  map: level.rows(),
  traps: level.traps(),
  movers: level.movers(),
  birds: level.birds(),
  ropes: level.ropes(),
  rocks: level.rocks(), // the fights' stones: the owner's rune stones (data/adventure/rocks.js)
  hiddenTiles: level.hiddenTiles(), // their tops, stood on, not shown: the stone's picture is what he stands on
  // The Storm Owl: the columns it chases him between, the stretch where it may come forward and attack
  // as it chases (the hill), and its three fights: the columns of each place's edges (data/adventure/
  // owl.js). Elsewhere it only follows him in the background.
  owl: {
    // (Its attacks end well before the last dash's leaves, so no rocket still in the air reaches them.)
    from: 10, to: 338 + ZIP_RUN, attacks: [[234 + ZIP_RUN, 270 + ZIP_RUN]],
    fights: [{ left: 55, right: 90 }, { left: 156 + ZIP_RUN, right: 196 + ZIP_RUN }, { left: 298 + ZIP_RUN, right: 336 + ZIP_RUN }],
  },
  // Places to start at in development (?at=...).
  places: { owlStart: { col: 12, row: 19 }, owlCanopy: { col: 88, row: 19 }, owlRope: { col: 111, row: 14 }, owlCrushers: { col: 195 + ZIP_RUN, row: 19 }, owlFight1: { col: 53, row: 19 }, owlFight2: { col: 154 + ZIP_RUN, row: 19 }, owlFight3: { col: 296 + ZIP_RUN, row: 19 }, owlHill: { col: 239 + ZIP_RUN, row: 19 }, owlEnd: { col: 274 + ZIP_RUN, row: 19 }, owlZip: { col: 112, row: 14 } },
};
