// The first adventure level: the Wood world (World Tree Roots), for the battle cat. From the forest
// floor, up through the roots and across a thorny hollow, up the trunk of a great root to the canopy,
// and down to the stone guardian before the portal.
//
// Its star is the mace, built up as the best platformers build up one idea: one mace alone on safe
// floor (2), two in a wave under a roof, with a stone to jump between them (3), one across a climb (5),
// one beside a gunner (6), and the stone guardian swinging two, with fire (7). Around it, each other
// thing is taught safely before it's tested, with the stakes rising: (1) running, jumping, the
// mushroom, the first goon and crusher; (2) ladders, islands, the minigun, the first gunner;
// (3) the Mace Ledge; (4) a bottomless hollow, with an optional higher route; (5) a climb up a tower
// of islands under fire, the first dart idol at its foot; (6) the canopy's jumps; (7) the guardian.
// One camera shot shows the guardian before his fight. A checkpoint
// starts each of the hardest parts, every coin, crystal and pickup can be reached, and no edge is
// a blind drop: from every edge, somewhere to land is in view, and coins mark the way down from the
// high places. Tests check the routes (systems/adventureRoutes.js). To see the level as a picture, run
// node tools/adventure-preview.mjs <out.png> 0 --routes
//
// Letters (see systems/adventureMap.js): # ground, = island, - bridge, H ladder, ^ spikes, o coin,
// * crystal, + heart, k key, T chest, ? bonus block, B crate, X stone, C checkpoint, E portal,
// @ start, w the minigun, a e z f h ammunition crates (standard, explosive, laser, freeze, fire), m rage
// mushroom, enemies g goon, c cone head, v spiky, gunners 1 blaster, 2 ray gun, 3 rifle, 5 elf archer (this level's, the owner's choice), and scenery
// R earth pillar (under a low island), b bush, p plant, s statue, > and / signs.
import { mapBuilder } from './mapBuilder.js';

const COLS = 180;
const ROWS = 34;
const FLOOR = 30; // the forest floor's surface row: the cat stands on row 29

const level = mapBuilder(COLS, ROWS).ground(0, COLS - 1, FLOOR);

// ----- 1. The Root Path: a safe start, each thing met alone. An angry mushroom to play with (it
// bounces him while calm, then bites now and then), and a secret: a high island only its bounce reaches, with a crystal, coins hinting at it. A stone to
// jump, a small spike pit, the first goon to land on, the first crusher, slamming onto the safe
// floor over a line of coins, and crates to climb.
level.put(2, 29, '@').put(4, 29, '>').put(8, 29, 'b')
  .coins(6, 9, 28)
  .trap('angryMushroom', 10, 29).coins(10, 10, 25).coins(10, 10, 23).island(9, 11, 21).put(10, 20, '*')
  .put(12, 29, 'X').arc(11, 13, 27, 1)
  .ground(16, 17, 33).put(16, 32, '^').put(17, 32, '^').arc(15, 18, 27, 2) // a pit, two spikes deep
  .put(22, 29, 'g').put(20, 29, 'p')
  .trap('crusher', 24, 22).coins(23, 25, 28) // the first crusher: time the run under it for the coins
  .put(26, 29, 'B').put(27, 29, 'B').put(27, 28, 'B').coins(26, 27, 26);

// ----- 2. Up the Roots: the first ladder, islands, crumbling leaves, a ? block, and the minigun, then the first
// gunner to try it on: he shoots back. He stands out of sight of the Mace Ledge's checkpoint.
level.island(30, 36, 25).ladder(31, 25, 29).put(34, 26, 'R')
  .coins(32, 35, 24)
  .island(39, 44, 22).put(41, 18, '?').put(43, 21, 'w').put(39, 21, '/')
  .arc(37, 38, 22, 1)
  // Crumbling leaves, met first here over the safe floor: a step between the two islands that
  // falls away once stood on. They come back over water at the end (section 7).
  .put(37, 23, '%').put(38, 23, '%')
  .put(47, 29, '5').coins(47, 49, 28)
  // The first mace, alone, over the safe floor under the minigun's island: met before the wave.
  .trap('mace', 42, 23, { hanging: true, chain: 300, swingDeg: 30 });

// ----- 3. The Mace Ledge: the level's star. A raised ledge with a checkpoint and a crate of rounds,
// then two maces in a row on long chains from a root roof too high to reach (so there's no way over
// them); the second smashes a stack of crates as the player arrives. They swing as a wave, the second
// a little behind the first (MACE_WAVE), so they never touch. (A third, on a gallows at the ledge's
// end, made it too hard: the owner had it taken out.)
// A stone among them stops a slide, so it's not one slide through: run, wait, slide, jump.
const MACE_WAVE = { periodMs: 3200, lagMs: 360 };
level.put(53, 29, 'B').ground(54, 69, 26)
  .put(54, 25, 'a').put(55, 25, 'C').put(68, 25, 'b')
  .island(57, 64, 19) // the roof: seven cells above the ledge, out of reach; thorny on top (the Rope Run)
  .trap('mace', 59, 20, { hanging: true, chain: 237, swingDeg: 30, periodMs: MACE_WAVE.periodMs, phaseMs: 0 })
  .trap('mace', 62, 20, { hanging: true, chain: 237, swingDeg: 30, periodMs: MACE_WAVE.periodMs, phaseMs: -MACE_WAVE.lagMs, crate: true })
  .put(61, 25, 'X') // a stone where the two hanging maces' swings meet: a slide stops at it, so jump it in time
  .arc(60, 61, 23, 1).arc(64, 65, 23, 1); // coins among the swings, for the brave

// The Rope Run (the owner's idea, 2026-12-22): the other way past the maces, high over them. From the
// minigun's island, a jump up to a high island, then three swinging ropes (data/adventure/swings.js),
// each from a beam under a scrap of canopy, out of step, so each is waited for. A pterodactyl hovers
// up and down in each gap between them, at his height: time the jump past it, or shoot it first.
// The root roof under them is thorny, so a fall from the ropes costs a heart and sends him back to
// the checkpoint (without the thorns he'd land safe on the roof and walk off its end past the
// maces). From the last rope he drops onto the ledge's end, past the maces, where Sidi's scene starts.
// The last rope stops 11 cells short of the islands past the water, so the rope path doesn't skip
// Sidi's falling tree (her scene starts at the ledge's end, and the tree is the only way on). Let go
// of it over the roof and he lands on the thorns: he waits for it to swing out past the roof.
const ROPE_RUN = {
  launch: { from: 42, to: 44, row: 17 }, // over the minigun's island, beside the ? block
  beamRow: 10,
  swingDeg: 30,
  ropes: [{ col: 48, step: 0 }, { col: 56, step: 0.5 }, { col: 64, step: 0.15 }],
  periodMs: 2800,
  birds: [{ col: 52, row: 16 }, { col: 60, row: 15 }],
};
level.island(ROPE_RUN.launch.from, ROPE_RUN.launch.to, ROPE_RUN.launch.row).arc(42, 44, 15, 1);
for (const { col, step } of ROPE_RUN.ropes) {
  level.island(col - 2, col + 2, ROPE_RUN.beamRow - 1) // the scrap of canopy the beam hangs from
    .swing(col, ROPE_RUN.beamRow, { swingDeg: ROPE_RUN.swingDeg, periodMs: ROPE_RUN.periodMs, phaseMs: step * ROPE_RUN.periodMs });
  // Thorns on the canopy (the owner), so he can't hop up onto it and run along the tops, skipping ropes.
  for (let c = col - 2; c <= col + 2; c++) level.put(c, ROPE_RUN.beamRow - 2, '^');
}
for (const { col, row } of ROPE_RUN.birds) level.bird('hover', col, row);
for (let col = 57; col <= 64; col++) level.put(col, 18, '^'); // thorns on the root roof
level.arc(51, 53, 13, 1).arc(59, 61, 13, 1); // coins over the gaps, for a jump at the top of the swing

// ----- 4. Thorn Hollow: no floor at all, crossed on islands. It opens with Sidi's first
// scene (FALLING_TREE): off the Mace Ledge, the water is too wide to jump, and a dead tree stands
// on the first island's end, held up by a rope. Pix stops at the edge, and Sidi flies ahead and cuts the
// rope: the tree falls across the water, and he walks over it. A crate of freeze rounds on the
// first island, for the spiky enemy who holds the narrow middle island (he can't be stomped), a cone head
// the last, and an elf archer shoots down from above. A crusher, met safely in the Root Path, hangs
// under the gunner's island and slams onto the first island. Above the spiky one, a step leads up to the
// gunner's island, with a rage mushroom and a crystal.
const FALLING_TREE = {
  kind: 'rope', col: 78, row: 25, length: 8.8, falls: -1, rope: { up: 3.5, across: 1.1 },
  // Pix stops at the Mace Ledge's end, and the camera frames the water, the tree and him.
  scene: { when: { cols: [66, 69], rows: [25, 25] }, look: { col: 74, row: 22.5 } },
};
level.gap(70, 97)
  .coins(72, 76, 25) // over the water, along where the tree will lie
  .island(78, 81, 26).coins(78, 81, 24).put(81, 25, 'f') // level with the Mace Ledge: the fallen tree joins them flat
  .trap('crusher', 80, 18) // hanging high under the gunner's island, it slams down onto the island
  .island(84, 87, 24).put(86, 23, 'v')
  .island(91, 94, 27).put(93, 26, 'c').coins(95, 96, 26)
  .island(88, 89, 21) // the step up
  // The gunner's island starts past the tree's top, so the tree stands clear of it.
  .island(80, 86, 17).put(84, 16, '5').put(82, 16, 'm').put(80, 16, '*').coins(81, 81, 16)
  // The way back down from up there, marked in coins: onto the step, then the last island.
  .put(87, 18, 'o').put(87, 19, 'o').put(90, 22, 'o').put(90, 24, 'o');

// ----- 5. The Great Root: a checkpoint, a heart, crates of fire and freeze rounds, and the first dart idol,
// alone on the floor, its darts reaching the foot of the ladder: time the climb. Then a tower of
// islands zigzagging up, a goon and a cone head on the way, under an elf archer. The root's trunk, a wall
// from the canopy to the floor, means the climb is the only way on. Its top ledge, off the route,
// has the key.
// Freezing a trap is taught here: a fire crate, then a freeze crate, so freeze is what he's holding.
// From beside them he can freeze the goon (one round) and the idol (three), out of its darts' reach,
// and climb in peace while they're ice.
level.put(100, 29, 'C').put(102, 29, '+').put(99, 29, 'b').put(101, 29, 'h').put(103, 29, 'f')
  .island(104, 108, 26).ladder(104, 26, 29).put(107, 27, 'R').coins(105, 107, 25)
  .island(111, 116, 22).put(114, 21, 'g').arc(109, 110, 22, 2)
  .island(104, 109, 18).put(105, 17, 'e').coins(107, 109, 17)
  .island(110, 115, 14).put(113, 13, 'c')
  .trap('mace', 112, 15, { hanging: true, chain: 300, swingDeg: 30 }) // swinging across the climb
  .island(103, 108, 10).put(104, 9, '5').put(106, 9, 'k').put(102, 9, 'X')
  // The way down from the top ledge, and on up to the canopy, marked in coins.
  .put(109, 11, 'o').put(110, 12, 'o').put(116, 12, 'o').put(116, 11, 'o')
  .put(110, 29, 'g').trap('idol', 113, 29, { facing: -1 })
  .ground(117, 118, 11); // the trunk, under the canopy's first island: the floor below can't skip the climb

// ----- 6. The Canopy: high islands and wide jumps. A laser crate to start, a cone head, and an
// elf archer at the far end of the chest's island, with a mace on a gallows swinging over the chest.
// Water under the jumps, crumbling leaves among them, so a miss costs a heart. The chest's mace can
// be frozen (the freeze crate in the Great Root), to open the chest safely; its ice is a second way
// up to the secret. Past them, a floor with a ladder back up, and a
// hidden crystal high above, for whoever tries the mushroom.
level.island(117, 122, 10).put(118, 9, 'C').put(120, 9, 'z')
  .island(129, 131, 8).put(129, 7, 'c').arc(123, 126, 9, 2)
  .put(125, 10, '%').put(126, 10, '%') // crumbling leaves over the water, learnt over floor in Up the Roots
  .island(133, 142, 11).ladder(134, 11, 29).put(142, 10, '5').put(137, 10, 'T')
  .arc(132, 132, 9, 0).put(133, 10, 'o')
  .trap('mace', 139, 10, { facing: -1 }) // beside the gunner, over the chest: freeze it to open the chest in peace
  .coins(141, 142, 8)
  .put(138, 29, 'c').put(136, 29, '+').coins(136, 140, 28)
  // A secret: an angry mushroom on the chest's island throws the cat high above the canopy, out of
  // the camera's view, to a hidden island with a crystal.
  .trap('angryMushroom', 135, 10).island(135, 137, 3).put(136, 2, '*')
  .coins(134, 134, 5).coins(134, 134, 7); // the way down from it: to the left, clear of the mace
// Water under the canopy's jumps: a missed jump costs a heart, and he's back at the checkpoint just
// above. Past a trunk, a floor down the ladder, with a heart and coins.
level.gap(119, 132)
  .ground(133, 133, 11); // a trunk under the chest island's end: the floor past it is reached by the ladder only

// ----- 7. The Guardian: the finale, over water. Down from the canopy on crumbling leaves and a step
// with a checkpoint, to a long stone path. Over it, on a stone platform, stands a giant stone
// guardian, solid from his feet to his head, so there's no way over him, who wakes and roars as he comes into view, and swings a mace on a chain in each
// hand down onto the path, in turn: each arm winds up outward (the warning) and strikes back down.
// Past his left mace, safe under his platform, past his right one, to the portal. The level's maces,
// learnt alone, then as a wave, end on him.
level.gap(142, COLS - 1).put(141, 29, 'X') // the floor ends at a stone: water from here to the end
  .put(144, 14, '%').put(145, 14, '%').put(146, 14, '%')
  .island(148, 150, 18).put(149, 17, 'C') // out of the maces' reach
  .island(152, COLS - 1, 22)
  .put(160, 17, 'X').put(161, 17, 'X').put(162, 17, 'X').put(163, 17, 'X') // his platform, five cells up: his solid body fills it
  .trap('guardian', 162, 16)
  .coins(161, 162, 20) // under him
  .put(162, 21, 'X') // a stone under his fire: a slide stops at it, so the middle must be crossed in time
  .put(175, 21, 'E');

export const WOOD_LEVEL = {
  id: 'wood-1',
  title: 'Into the Roots',
  world: 'wood',
  cat: { speed: 420 },
  hearts: 3,
  // Water in its bottomless gaps, its surface a row under the forest floor (data/adventure/water.js).
  water: { row: FLOOR + 1 },
  // The forest's own sound under the music, all through the level (the owner's, 2026-12-24;
  // data/adventure/recordings.js ADVENTURE_SOUNDS).
  ambience: 'forest',
  // No moods (data/adventure/moods.js): the owner didn't like the light changing from one part of
  // the level to the next, so it's the same all through.
  map: level.rows(),
  traps: level.traps(),
  // The Rope Run's swinging ropes and pterodactyls (section 3).
  swings: level.swings(),
  birds: level.birds(),
  // Sidi's jobs (systems/adventure/AdventureSidiJobs.js): her first scene, the falling tree.
  sidi: { jobs: [FALLING_TREE] },
  // The camera's moments (systems/adventure/AdventureCameraShots.js): one shot only, at the end. It
  // shows the guardian, who wakes on camera, from the checkpoint before him; and it frames him whole,
  // from his head to the path, while the cat is near him. (The owner asked for no other shots: the
  // Mace Ledge had one, taken out.) Sidi's scene (FALLING_TREE) is her own, added to these.
  camera: {
    shots: [
      { when: { cols: [148, 150], rows: [17, 17] }, look: { col: 162, row: 16.35 }, panMs: 1100, holdMs: 1500 },
    ],
    zones: [{ cols: [151, COLS - 1], rows: [12, 23], middleRow: 16.35 }],
  },
  // Places to start at while developing, with /adventure.html?at=<name> (systems/adventure/devPlaces.js).
  places: {
    maces: { col: 55, row: 25 }, // the Mace Ledge's checkpoint
    guardian: { col: 149, row: 17 }, // the checkpoint before the stone guardian
  },
};
