// World 2, level 2: The Hidden Dam, built to the owner's design (images/levels/autumn/level2.png):
// a "standard" level (5–8 minutes, data/adventure/levelKinds.js). Its idea: water, and controlling
// it. As in the owner's picture, the level is built into a cliff: the main path runs low (the white
// line), and over it the level stacks up in layers (the yellow lines), rock behind them (the rock
// kit): islands on earth pillars, timber walkways, ladders between them, coins and rewards up high.
// Three secret areas (the purple ones), three checkpoints. Its six sections:
//   1. Forest Approach: the start by the cottage, stairs up to a plateau, islands on pillars with a ?
//      block and the boar, a waterfall over a gap (a pool under it, coins, a ladder back up). Secret
//      1: walk left at the start, and fall into a cave under the cottage (a crystal, lanterns); out
//      by a ladder up to a trapdoor.
//   2. Riverside Caves: down to the minecart's floor, on its rails; a pool at the foot of
//      the rock cliff, its two waterfalls; the high route over it, to the ruined arch. Secret 2: a
//      trapdoor in the floor, a ladder down through it (Down, standing on it) into a dry cave: the silver chest (its key up
//      on the tall pillar), a crystal, purple crystals glowing.
//   3. Water Control: the water wheel over one long timber walkway (data/adventure/scaffolds.js)
//      across a pool, a dart statue's darts down its length, pumpkins on it; ladders from the water;
//      the wheel carries him up to the high route, and the minecart on its top.
//   4. The Grand Dam (data/adventure/dam.js), big, between two brick towers (data/adventure/bricks.js):
//      the valley's water low, a raft on it that drifts while he rides it, rocks stopping it; at
//      each, Sidi pulls a lever on the dam's top, a gate opens, and the water rises a stage, lifting
//      the raft over the rock; at last level with the towers' tops (tests/adventure-dam.test.js
//      reads DAM_PUZZLE).
//   5. Flooded Depths: a pool with three brick pillars and fish; over it, islands on earth pillars,
//      and over those more, with ? blocks, a ladder, a squirrel throwing acorns, the gold chest's
//      key, and a waterfall down the rock behind them.
//   6. The Rising Shaft (data/adventure/risingShaft.js): a tall tower, empty inside: Sidi turns a
//      lever at its top, water pours in and fills it, and Pix rides a raft up, steering it, dodging
//      the stones Rocco drops from his beam. At the top, the exit on the clifftop.
//      Secret 3: a room under the clifftop, by a trapdoor on it: the gold chest and a crystal.
import { mapBuilder } from './mapBuilder.js';

const COLS = 383; // the level's 290, and the Rising Shaft's tower, a room of its own, past them, with its zip line down
const ROWS = 58; // the level's 40, and the tower's height, with sky over Rocco's balcony

const level = mapBuilder(COLS, ROWS);

// ----- 1. Forest Approach (columns 0-47).
level.ground(0, 17, 27) // the start's low ground: the cat stands on row 26
  .put(4, 26, '@')
  .coins(13, 15, 22) // coins over the cottage's porch (no heart: he starts with all three)
  .ground(18, 31, 25) // the plateau, up the stairs (stairs, below)
  .trap('angryMushroom', 25, 24) // a bounce up to the islands
  .island(19, 23, 20).put(21, 16, '?').coins(19, 20, 19) // the ? block's island
  .island(26, 31, 17).put(29, 16, 'V') // the boar's island
  .island(35, 40, 14).coins(35, 37, 13).put(40, 13, 'j') // the tall pillar: the silver key, for secret 2's chest
  // The waterfall's gap: a pool under it, coins over its water, a ledge and a ladder back up.
  .ground(32, 34, 32)
  .coins(33, 33, 25).coins(33, 33, 24) // over the water (it costs a heart): reached from the ladder
  .island(33, 34, 23).ladder(34, 23, 27)
  .ground(35, 47, 23) // the far side, two rows up
  .put(44, 22, 'w'); // the minigun: the level's ammo is his from here
// Secret 1: walk left off the start and fall into a cave under the cottage; out by a ladder up to a
// trapdoor in the ground, its hatch seen on the start's ground: every player walks over it, and
// learns what a hatch is before secret 2's.
level.hollow(0, 1, 27, 29).hollow(0, 15, 30, 32)
  .hollow(12, 13, 28, 29).trapdoor(12, 13, 27).ladder(13, 27, 32)
  .coins(4, 7, 32).put(10, 32, '*');

// ----- 2. Riverside Caves (columns 48-92): down to the minecart's floor.
level.ground(48, 69, 27) // the minecart's floor, one flat floor to the pool (a drop down from the checkpoint)
  .put(56, 26, 'P')
  .ground(70, 75, 32) // the pool at the cliff's foot (pools), a row under the floor; its bed
  .arc(71, 74, 25, 1) // over the pool: jump it for them
  .ground(76, 92, 27)
  .trap('angryMushroom', 86, 26) // a bounce up the step, or to the high route
  .put(80, 26, 'Q') // the crab, met first on dry ground
  // Secret 2: a trapdoor in the floor (drawn as the floor, its wooden hatch on it), a ladder down
  // through it into a dry cave: standing on the hatch, Down climbs him down.
  .hollow(50, 66, 31, 33)
  .hollow(60, 61, 28, 30).trapdoor(60, 61, 27).ladder(61, 27, 33)
  .put(55, 33, 'U').coins(57, 59, 33).put(52, 33, '*')
  // The high route, from the tall pillar: an arc of coins, an island with a ladder down, an ammo
  // crate, islands on the cliff, and the ruined arch.
  .arc(41, 44, 12, 1)
  .ladder(50, 16, 26) // down from the rock's top (the rock, below) to the minecart's floor
  .island(53, 58, 13).coins(54, 55, 12).put(57, 12, 'f')
  .island(62, 66, 17).coins(63, 65, 16)
  .island(68, 71, 14).coins(69, 70, 13)
  .island(76, 81, 15).coins(77, 80, 14)
  .put(86, 11, 'z') // on the rock's top, under the ruined arch: laser rounds
  .put(82, 11, '4') // a squirrel guarding the high route's best coins
  .island(91, 95, 16).coins(92, 94, 15); // and down to the wheel's walkway

// ----- 3. Water Control (columns 93-142): up the step onto the long walkway over the wheel's pool.
level.ground(93, 100, 24)
  .put(98, 23, 'C') // the first checkpoint, by the mill, before the walkway
  .ground(101, 136, 33) // the pool's bed (pools)
  .walkway(101, 136, 24, { posts: [101, 105, 110, 114, 120, 125, 130, 136] })
  .ladder(107, 24, 32).ladder(123, 24, 32) // up from the water to the walkway
  .put(110, 23, 'P').put(128, 23, 'P')
  .island(102, 106, 28) // islands and a brick pillar in the water, a fall's soft landing
  .brickPillar(117, 28, 32).coins(117, 118, 27)
  .island(129, 133, 28).coins(130, 132, 27)
  .put(120, 32, 'Q') // a crab on the bed
  .wheel(118, 18, { dir: 1 }) // its lowest seat just over the walkway, up to the high route
  .island(106, 111, 16).coins(107, 110, 15)
  .island(123, 127, 12).coins(124, 126, 11)
  .coins(132, 135, 13).ladder(133, 14, 23) // on the rock's top, a ladder down to the walkway
  .island(138, 141, 19).coins(139, 140, 18)
  .ground(137, 142, 24)
  .trap('idol', 139, 23, { facing: -1 }) // darts down the walkway: jump them
  .put(142, 23, '+'); // a heart past them, after the hardest part before the dam

// ----- 4. The Grand Dam (columns 143-206): the left tower, the valley with the big dam behind it,
// the far tower, both as high as the dam's top. The owner's raft (2026-12-23: no swimming; the
// water lifts what he crosses on; Sidi works the levers): the valley's water is low, too wide to
// cross, and costs a heart. A short raft floats on it, by the left tower's ladder, and drifts right
// while he stands on it (systems/adventure/pools.js floats, with rocks), until a rock sticking out
// of the water stops it. There, Sidi flies up by herself and pulls a lever on the dam's top, over
// its gate (the game going on: the owner didn't want it stopped; the camera rises to show her): the gate opens, the water rises a stage, the raft
// rises over the rock and drifts on to the next. Three rocks, three levers; the last stage lifts it
// level with the towers' tops, and it drifts to the far tower. On the way: fish leaping across its
// path, and over the last stretch the far tower's dart statue firing along it and the owl. He falls
// in: back to the checkpoint, the raft back at its start (the levers stay pulled). Before the last
// lever the far tower is out of reach (tests/adventure-dam.test.js reads DAM_PUZZLE).
const VALLEY_FLOOR = 31; // the valley's bed
// The water starts two rows deep (row 29), so the raft is near enough the dam's top for the camera
// to show Sidi at the first lever and him on the raft together.
const LOW_WATER = 29;
const STAGES = [26, 23, 20]; // the water's surface, a stage for each lever: at last level with the towers' tops (row 20)
const FAR_TOWER = { col: 194, row: 19 }; // the far tower's checkpoint
// The raft: 3 cells wide, from column 152, by the ladder's foot; it drifts to column 190, by the far
// tower. Each rock sticks up out of the water a stage before its lever (top over that surface), and
// is two rows under once its lever is pulled, so he can't stand on it in the water (WATER.wadePx).
const RAFT = { from: 152, to: 154, end: 190 };
// In front of the dam, clear of its gates where they can be (the tall last one past its right gate,
// the second on the pier between the first two), so the doors and their water show. The last is far
// from the far tower: no leap from it there, past the last lever (tests/adventure-dam.test.js).
const ROCKS = [{ col: 160, top: 28 }, { col: 167, top: 25 }, { col: 176, top: 22 }];
// Sidi's levers, on the dam's walkway (its top, row 20), each over the gate it opens.
const DAM_LEVERS = [{ col: 166, row: 19, sidi: true }, { col: 170, row: 19, sidi: true }, { col: 174, row: 19, sidi: true }];
level.wall(143, 149, 20, ROWS - 1) // the left tower: up onto it from the walkway's end
  .ground(150, 190, VALLEY_FLOOR)
  .island(150, 151, 20).ladder(150, 20, LOW_WATER - 1) // down the left tower's face to the raft, from a step by its top (the risen raft meets it)
  .put(147, 19, 'C') // on the left tower
  .coins(152, 167, 17).coins(172, 185, 17) // over the raft at its last stage: jump for them as it drifts
  .bird('hover', 188, 17, { look: 'owl' }) // over the last stretch, out to the far tower: time it
  .wall(191, 206, FAR_TOWER.row + 1, ROWS - 1) // the far tower
  .trap('idol', 196, FAR_TOWER.row, { facing: -1 }) // its darts along the risen raft's way: jump them as it drifts
  .put(FAR_TOWER.col, FAR_TOWER.row, 'C');
// The rocks, two cells wide, in front of the dam, standing in the water on the valley's bed.
for (const { col, top } of ROCKS) level.rock([{ cols: [col, col + 1], rows: [top, VALLEY_FLOOR - 1] }], { foot: 'water', front: true });

// ----- 5. Flooded Depths (columns 207-236): the pool, brick pillars between islands on earth
// pillars, more islands over them, rock and a waterfall behind.
level.ground(207, 236, 34) // the pool's bed
  .ground(207, 212, 31) // a bank at the far tower's foot, level with the pillars' heads
  .brickPillar(214, 31, 33).brickPillar(222, 31, 33).brickPillar(230, 31, 33) // their heads a row over the water
  .island(208, 213, 24).coins(209, 211, 23)
  .island(216, 221, 24).coins(217, 220, 23)
  .island(224, 229, 23).put(226, 22, 'P')
  .island(232, 236, 24).coins(233, 235, 23)
  .arc(216, 221, 28, 1).arc(224, 229, 28, 1).put(230, 30, '+') // the low route, pillar to pillar, over the leaping fish
  .island(208, 213, 18).put(210, 14, '?').ladder(213, 18, 23)
  .island(216, 221, 16).put(218, 15, '4') // a squirrel up here, throwing acorns at the ledges
  .put(226, 10, '?').put(228, 13, 'k') // on the rock's top: the gold chest's key
  .island(230, 231, 21).coins(230, 231, 20); // a step down off the rock's right edge (too far from the exit's cliff to cross to it)

// ----- 6. The Rising Shaft (columns 237-289): the owner's design, in place of the flood
// (2026-12-23; data/adventure/risingShaft.js). Outside, the tower's front, its door open: he walks
// in (a door to its own area, systems/adventure/areas.js: the tower is a room past the level's
// right end, as tall as it needs, the owner's wish: twice its first height). Inside, the door shuts
// and locks behind him: a dry shaft 15 cells wide, a raft lying on its floor. Sidi flies up to the
// lever high on the left wall and turns it: water gushes from a pipe at the top and fills the shaft,
// steadily, to the top (row 10), lifting the raft: he gets on it, or drowns once it's over his
// head. He steers it (the arrow keys move the raft), under Rocco on his beam over the shaft and his
// helpers, dropping stones: dodge them, for himself and the raft. At the top they run off, out
// their doorway onto their balcony, into Rocco's balloon, and fly away; he steps out his doorway
// onto the tower's balcony, and zips down to the land, back out by the tower's front, to the exit.
const MAIN = { cols: [0, 289], rows: [0, 39] }; // the level, outside the tower: its own area
const FRONT = { cols: [238, 256], door: { cols: [246, 247], rows: [28, 30] } }; // the tower's front: its door in the middle
const ROOM = { cols: [293, COLS - 1] }; // the tower's inside, past the level's end: its left pillar to the balcony beside it
const SHAFT_COLS = [295, 309]; // inside the tower
// The sky over Rocco's balcony (rows): room for his balloon, waiting at its end, all of it in sight.
const SKY = 4;
const BEAM_ROW = SKY + 4; // Rocco's beam over the shaft, and his balcony outside: they stand on it
const SHAFT_TOP = BEAM_ROW + 6; // where it stops: the raft's deck level with the doorway's sill and the balcony
const SHAFT_FOOT = SHAFT_TOP + 40; // the shaft's lowest row, over its floor: the water's first; 40 rows under its top
const CLIFF_TOP = SHAFT_TOP; // Pix's balcony's floor: he stands on the row over it
const TOWER_TOP = 0; // the tower's pillars and back wall go up to here: off the top of the view, as in the owner's picture
const TOP_DOOR = [SHAFT_TOP - 4, SHAFT_TOP - 1]; // the doorway at the top of the right pillar, out to the balcony (rows): 4 tall (the owner's wish)
const RATS_DOOR = [BEAM_ROW - 2, BEAM_ROW - 1]; // the doorway over it, on Rocco's beam: his and his helpers' way in and out (rows)
// Outside the top doorways, a stone balcony on the tower (the owner's wish: open sky round the
// tower, all the way down): he steps out onto it (Rocco's gang have their own, over it), and at its end a
// zip line takes him down to the land far below (the owner's wish), where he walks on, out to the
// level beside the tower.
const BALCONY = { cols: [SHAFT_COLS[1] + 3, 321], row: CLIFF_TOP };
const ZIP = { from: [BALCONY.cols[1], CLIFF_TOP - 1, 'tall'], to: [COLS - 7, SHAFT_FOOT, 'tall'] }; // tall poles: his feet clear of the land till its end
const OUT_ROW = 30; // outside, beside the tower, he stands on the ground (row 31), as he does in front of it
const IN_DOOR = { cols: [SHAFT_COLS[0], SHAFT_COLS[0] + 1], rows: [SHAFT_FOOT - 2, SHAFT_FOOT] }; // the door inside, on the back wall: he comes in at it
level.ground(237, MAIN.cols[1], FRONT.door.rows[1] + 1) // in front of the tower, and beside it, where he comes down to (the zip line), the exit there
  .fill(255, 256, 0, FRONT.door.rows[1]) // its front is a picture behind him, but its right pillar's a wall: no way past but through it
  .put(258, OUT_ROW, '4') // a squirrel by the tower
  // Secret 3: a room under the ground: a trapdoor on it, its hatch seen, a ladder down through it.
  .hollow(259, 266, OUT_ROW + 3, OUT_ROW + 5).put(263, OUT_ROW + 5, 'T').put(266, OUT_ROW + 5, '*').coins(259, 260, OUT_ROW + 5)
  .hollow(261, 262, OUT_ROW + 2, OUT_ROW + 2).trapdoor(261, 262, OUT_ROW + 1).ladder(262, OUT_ROW + 1, OUT_ROW + 5)
  .put(272, OUT_ROW, 'E');
// The tower's inside: rock between it and the level; its walls the owner's stone pillars
// (systems/adventure/shaftDressing.js), so plain ground (fill), with no brick kit's masonry. Beside
// it, open sky, down to the land it stands on.
level.fill(MAIN.cols[1] + 1, SHAFT_COLS[1] + 2, 0, ROWS - 1)
  .ground(SHAFT_COLS[0], SHAFT_COLS[1], SHAFT_FOOT + 1) // the shaft, down to its floor
  .hollow(SHAFT_COLS[1] + 1, SHAFT_COLS[1] + 2, RATS_DOOR[0], RATS_DOOR[1]) // the right pillar's two doorways
  .hollow(SHAFT_COLS[1] + 1, SHAFT_COLS[1] + 2, TOP_DOOR[0], TOP_DOOR[1])
  .ground(BALCONY.cols[0], COLS - 1, SHAFT_FOOT + 1) // outside it, the land it stands on, far below (first: ground clears what's over it)
  .fill(BALCONY.cols[0], BALCONY.cols[1], BALCONY.row, BALCONY.row) // and the balcony (shaft.balcony)
  .rope(ZIP.from, ZIP.to) // the zip line down from its end (data/adventure/ropes.js), to walk on out to the level's
  .put(IN_DOOR.cols[1] + 1, SHAFT_FOOT, 'C') // where he comes in, beside the door (it shuts behind him): back here after a fall in
  // Shelves on its walls, left and right by turns (the owner's picture): coins on them to hop off
  // the raft for, before the water covers them; and under one, cover from one stone (it breaks it).
  .island(307, 309, 46 + SKY).coins(307, 309, 45 + SKY)
  .island(295, 297, 42 + SKY).coins(295, 297, 41 + SKY)
  .island(307, 309, 38 + SKY).coins(307, 309, 37 + SKY)
  .island(295, 297, 34 + SKY).coins(295, 297, 33 + SKY)
  .island(307, 309, 30 + SKY).coins(307, 309, 29 + SKY)
  .island(295, 297, 26 + SKY).coins(295, 297, 25 + SKY)
  .island(307, 309, 22 + SKY).coins(307, 309, 21 + SKY)
  .island(295, 297, 18 + SKY).coins(295, 297, 17 + SKY)
  .island(307, 309, 14 + SKY).coins(307, 309, 13 + SKY);

// The cliff the level is built into, last, so its tops (stood on, as ground) leave what's already
// placed as it is: rock behind the layers, as in the owner's picture, the waterfalls pouring down it.
level.rock([{ cols: [32, 34], rows: [15, 31] }], { foot: 'water' }) // the first waterfall's
  .rock([{ cols: [41, 50], rows: [16, 26] }]) // behind the tall pillar: its top the way on, down behind the ground and to the minecart's floor past its end
  .rock([{ cols: [69, 77], rows: [10, 31] }], { foot: 'water' }) // the riverside cliff, over its pool, clear of secret 2's cave (its side and its plants reach past it)
  .rock([{ cols: [78, 90], rows: [12, 28] }]) // its top the ruined arch's floor
  .rock([{ cols: [132, 142], rows: [14, 24] }]) // its top the high route's end, its ladder down
  .rock([{ cols: [223, 229], rows: [14, 33] }], { foot: 'water' }); // the depths' waterfall, the key on its top

// The Grand Dam's puzzle, for tests/adventure-dam.test.js: the valley's floor row, its water's
// stages, and the far tower's checkpoint, reached only with all three.
export const DAM_PUZZLE = { floor: LOW_WATER, stages: STAGES, farTower: FAR_TOWER, raft: RAFT, rocks: ROCKS };

// Sidi's lever jobs: lever i, pulled as the raft (him on it) reaches rock i, at the stage before it:
// the three cells in front of the rock, on the raft's deck at that stage's water.
const leverJobs = DAM_LEVERS.map((lever, i) => {
  const surface = i ? STAGES[i - 1] : LOW_WATER;
  return { kind: 'lever', col: lever.col, row: lever.row, pulls: i, side: 1, auto: { when: { cols: [ROCKS[i].col - 3, ROCKS[i].col - 1], rows: [surface - 1, surface - 1] } } };
});

export const AUTUMN_DAM_LEVEL = {
  id: 'autumn-2',
  title: 'The Hidden Dam',
  world: 'autumn',
  cat: { speed: 420 },
  hearts: 3,
  hint: 'The Hidden Dam\nFollow the water',
  map: level.rows(),
  traps: level.traps(),
  movers: level.movers(),
  birds: level.birds(),
  drawbridges: level.drawbridges(),
  vines: level.vines(),
  wheels: level.wheels(),
  walkways: level.walkways(), // the timber walkway round the wheel (data/adventure/scaffolds.js)
  masonry: level.masonry(), // the brick towers and pillars (data/adventure/bricks.js)
  stairs: [{ at: 18, row: 26, dir: 1 }], // up from the start's ground to the plateau
  // Scenery from the owner's pictures, as thick as in their level picture: the cottage, lanterns,
  // fences, posts, boulders half-buried in the earth, the minecart on its rails, the mill, a trough
  // pouring off the walkway, banners, crystals glowing in the secret caves, the exit's sign.
  props: [
    // 1. Forest Approach.
    { picture: 'big-tree', col: 11, row: 26, back: true },
    { picture: 'cottage', col: 8, row: 26, back: true, smoke: { x: 0.33, y: 0.08 } },
    { picture: 'start-sign', col: 3, row: 26 },
    { picture: 'lamp-post', col: 16, row: 26 },
    { picture: 'fence', col: 14, row: 26 },
    { picture: 'hang-lantern', col: 6, row: 30, hang: true, glow: true }, // in secret 1's cave
    { picture: 'hang-lantern', col: 11, row: 30, hang: true, glow: true },
    { picture: 'crystal-purple', col: 8, row: 32 },
    { picture: 'crystal-purple', col: 2, row: 32 },
    { picture: 'lamp-post', col: 23, row: 19 },
    { picture: 'fence-2', col: 20, row: 24 },
    { picture: 'post-rope', col: 30, row: 24 },
    { picture: 'torch', col: 38, row: 13, width: 84, glow: true },
    { picture: 'post-cross', col: 41, row: 22 },
    { picture: 'boulder-big', col: 5, row: 35, inGround: true },
    { picture: 'boulder-small', col: 22, row: 28, inGround: true },
    { picture: 'boulder-big', col: 28, row: 31, inGround: true },
    { picture: 'boulder-small', col: 40, row: 27, inGround: true },
    // 2. Riverside Caves.
    { picture: 'drawbridge', col: 12, row: 27, inGround: true, dy: -61 }, // secret 1's trapdoor: its hatch
    { picture: 'drawbridge', col: 13, row: 27, inGround: true, dy: -61 },
    { picture: 'drawbridge', col: 60, row: 27, inGround: true, dy: -61 }, // secret 2's trapdoor: its hatch, on the floor
    { picture: 'drawbridge', col: 61, row: 27, inGround: true, dy: -61 },
    { picture: 'mine-mouth', col: 55, row: 26, width: 420, back: true }, // its dark tunnel, behind it
    { picture: 'mine-frame', col: 55, row: 26, width: 420, back: true },
    { picture: 'mine-rail', col: 51, row: 26 }, { picture: 'mine-rail', col: 53, row: 26 },
    { picture: 'mine-rail', col: 55, row: 26 }, { picture: 'mine-rail', col: 57, row: 26 },
    { picture: 'minecart', col: 54, row: 26 },
    { picture: 'hang-lantern', col: 58, row: 31, hang: true, glow: true }, // in secret 2's cave
    { picture: 'crystal-purple', col: 63, row: 33 },
    { picture: 'crystal-purple', col: 50, row: 33 },
    { picture: 'post-candle', col: 54, row: 33, glow: true },
    { picture: 'ruin-arch', col: 86, row: 11, back: true },
    { picture: 'crystal-blue', col: 88, row: 11 },
    { picture: 'barrel', col: 79, row: 14 },
    { picture: 'fence', col: 65, row: 26 },
    { picture: 'torch', col: 90, row: 26, width: 84, glow: true },
    { picture: 'boulder-big', col: 58, row: 36, inGround: true },
    { picture: 'boulder-small', col: 80, row: 31, inGround: true },
    { picture: 'boulder-big', col: 89, row: 33, inGround: true },
    // 3. Water Control.
    { picture: 'mill-house', col: 97, row: 23, back: true },
    // Troughs under the deck, carrying the wheel's water: each pours into a fall down to the pool.
    { picture: 'scaffold-trough', col: 110, row: 25, hang: true, dx: -29, dy: 12 },
    { picture: 'scaffold-trough', col: 126, row: 25, hang: true, dx: -29, dy: 12 }, // clear of the ladder
    { picture: 'barrel', col: 113, row: 23 },
    { picture: 'torch', col: 125, row: 23, width: 84, glow: true },
    { picture: 'minecart', col: 125, row: 11 },
    { picture: 'hang-lantern', col: 108, row: 25, hang: true, glow: true },
    { picture: 'hang-lantern', col: 131, row: 25, hang: true, glow: true },
    { picture: 'boulder-small', col: 96, row: 28, inGround: true },
    { picture: 'boulder-big', col: 140, row: 29, inGround: true },
    // 4. The Grand Dam (its own banner is on its left).
    { picture: 'banner-open', col: 146, row: 19 },
    { picture: 'torch', col: 148, row: 19, width: 84, glow: true },
    { picture: 'torch', col: 192, row: 19, width: 84, glow: true },
    { picture: 'small-tree', col: 204, row: 19, back: true },
    // 5. Flooded Depths.
    { picture: 'hang-lantern', col: 210, row: 25, hang: true, glow: true },
    { picture: 'hang-lantern', col: 234, row: 25, hang: true, glow: true },
    { picture: 'fence-2', col: 220, row: 15 },
    // 6. Dam Exit.
    { picture: 'crystal-purple', col: 259, row: OUT_ROW + 5 }, // in secret 3's room
    { picture: 'crystal-purple', col: 265, row: OUT_ROW + 5 },
    { picture: 'post-candle', col: 260, row: OUT_ROW + 5, glow: true },
    { picture: 'drawbridge', col: 261, row: OUT_ROW + 1, inGround: true, dy: -61 }, // its trapdoor's hatch, on the ground
    { picture: 'drawbridge', col: 262, row: OUT_ROW + 1, inGround: true, dy: -61 },
    { picture: 'boulder-big', col: 280, row: OUT_ROW + 1, inGround: true },
    { picture: 'exit-sign', col: 279, row: OUT_ROW }, // the portal's own cat statues flank it
    { picture: 'big-tree', col: 285, row: OUT_ROW, back: true },
  ],
  // Earth pillars under the islands, each in its island's middle, as in the owner's picture.
  columns: [
    { col: 20, width: 3, top: 21, bottom: 25 },
    { col: 28, width: 2, top: 18, bottom: 25 }, // its foot on the plateau, clear of the waterfall's gap
    { col: 37, width: 2, top: 15, bottom: 23 },
    { col: 63, width: 3, top: 18, bottom: 27 },
    { col: 78, width: 2, top: 16, bottom: 27 },
    { col: 210, width: 2, top: 25, bottom: 33 }, // the depths' islands, down to the pool's bed
    { col: 218, width: 2, top: 25, bottom: 33 },
    { col: 233, width: 3, top: 25, bottom: 33 },
    { col: 210, width: 2, top: 19, bottom: 23 }, // and the islands over them
    { col: 218, width: 2, top: 17, bottom: 23 },
  ],
  // The waterfall gap's pool; the pool at the riverside cliff's foot; the wheel's pool; the dam's
  // valley, rising a stage with each lever; the flooded depths.
  pools: [
    { cols: [32, 34], bottom: 31, surface: 29 },
    { cols: [70, 75], bottom: 31, surface: 28 },
    { cols: [101, 136], bottom: 32, surface: 29 },
    { cols: [150, 190], bottom: VALLEY_FLOOR - 1, surface: LOW_WATER, stages: STAGES },
    { cols: [207, 236], bottom: 33, surface: 32 }, // the depths
    { cols: SHAFT_COLS, bottom: SHAFT_FOOT, surface: SHAFT_FOOT + 1, rises: true }, // the Rising Shaft's: empty, until it fills it
  ],
  levers: DAM_LEVERS,
  // The camera zooms out in the Rising Shaft's tower (the owner's wish): the whole of it across, the
  // stones coming from high up. Its zone: the tower, pillars and all, a little out its door.
  camera: { zones: [{ cols: ROOM.cols, rows: [0, ROWS - 1], zoom: 0.7 }] },
  // Its areas (systems/adventure/areas.js): the level, and the Rising Shaft's tower, a room of its
  // own; the doors between them: in at the tower's front door (to the door inside, on its floor),
  // and out off the balcony beside it (to the level's clifftop, by the tower's front).
  areas: [{ id: 'level', ...MAIN }, { id: 'tower', cols: ROOM.cols, rows: [0, ROWS - 1] }],
  doors: [
    { at: { cols: FRONT.door.cols, row: FRONT.door.rows[1] }, to: { col: IN_DOOR.cols[1] + 1, row: SHAFT_FOOT } },
    { at: { cols: [COLS - 3, COLS - 1], row: SHAFT_FOOT }, to: { col: FRONT.cols[1] + 2, row: OUT_ROW } },
  ],
  // The Rising Shaft (data/adventure/risingShaft.js): pool 5; Rocco's beam over it; its door at the
  // foot, locking behind him; the pipe the water gushes from, out of the right pillar under the beam.
  shaft: {
    pool: 5, cols: SHAFT_COLS, top: SHAFT_TOP, beamRow: BEAM_ROW, towerTop: TOWER_TOP,
    room: true, // a room of its own: its back wall to the room's left edge
    door: { ...IN_DOOR, back: true }, // on the back wall: he comes in at it, and it shuts
    // The tower's front, outside (its door, open, where he goes in), as tall as the view shows.
    front: { cols: FRONT.cols, top: 0, bottom: FRONT.door.rows[1], door: FRONT.door, pillars: { left: [238, 239], right: [255, 256] },
      decor: [
        { art: 'shaft-window', col: 247.5, row: 18 }, { art: 'shaft-window', col: 247.5, row: 7 },
        { art: 'shaft-flag', col: 243.2, row: 26.4 }, { art: 'shaft-flag', col: 251.8, row: 26.4 },
        { art: 'shaft-lantern', col: 244.8, row: 27.2 }, { art: 'shaft-lantern', col: 250.2, row: 27.2 },
        { art: 'shaft-ivy', col: 239.4, row: 12, front: true }, { art: 'shaft-ivy', col: 255.6, row: 4, front: true, flip: true },
      ] },
    // The pipe: out of the left wall, Sidi's lever standing on it (the owner's wish), so the water
    // comes from what she turned (row: its arm's middle; its top, 5 px over the picture's top's
    // 27 px over it, a couple of px into the lever's foot, on her lever's row's floor).
    pipe: { wall: 'left', row: BEAM_ROW + 3.3 },
    music: 'tower-trap', // the owner's tune for it (data/adventure/recordings.js), in its room
    pillars: { left: { cols: [293, 294], bottom: SHAFT_FOOT }, right: { cols: [310, 311], bottom: SHAFT_FOOT, doors: [RATS_DOOR, TOP_DOOR] } },
    balcony: BALCONY, // its stones (shaftDressing.js shaftBalcony): its tiles hidden (hiddenTiles)
    // Rocco's and his helpers' way (the owner's wish: not in and out of the wall, and a balcony of
    // their own): the doorway on the beam, their balcony outside it, on the beam's row, high over
    // Pix's (a picture: no one else stands on it); the stones they bring, in a pile on it, close to
    // Rocco (the owner's wish; `pile`: its middle's column); and, at the top, where they run off to
    // (`away`: its end), where Rocco's balloon waits: they jump in and fly away, up, not down
    // (`balloon`: its basket's rim's middle, AdventureRoccoBalloon.js; clear of the zip line, under it).
    // Theirs ends a column short of Pix's: the zip line's tall pole stands clear of it, in the open.
    ratsBalcony: { cols: [BALCONY.cols[0], BALCONY.cols[1] - 1], row: BEAM_ROW },
    pile: { col: 313 },
    away: BALCONY.cols[1] - 1,
    balloon: { col: BALCONY.cols[1] + 3.5, row: BEAM_ROW + 0.35 },
    // As in the owner's picture: the window over Rocco's beam, a flag each side, lanterns down the
    // walls between the shelves (the left ones out of the water pouring from the pipe), ivy over the
    // pillars' tops (col, row: each picture's top middle).
    decor: [
      { art: 'shaft-window', col: 302.5, row: SKY + 0.6 }, // its sill on the beam
      { art: 'shaft-flag', col: 298.2, row: SKY + 0.3 }, { art: 'shaft-flag', col: 306.8, row: SKY + 0.3 },
      { art: 'shaft-lantern', col: 297.4, row: SKY + 11.2 }, { art: 'shaft-lantern', col: 309.4, row: SKY + 16.2 },
      { art: 'shaft-lantern', col: 297.4, row: SKY + 20.6 }, { art: 'shaft-lantern', col: 309.4, row: SKY + 25.2 },
      { art: 'shaft-lantern', col: 297.4, row: SKY + 29.6 }, { art: 'shaft-lantern', col: 309.4, row: SKY + 34.2 },
      { art: 'shaft-lantern', col: 297.4, row: SKY + 38.6 }, { art: 'shaft-lantern', col: 309.4, row: SKY + 42.2 },
      { art: 'shaft-ivy', col: 294.4, row: 0, front: true }, { art: 'shaft-ivy', col: 310.6, row: 0, front: true, flip: true },
      { art: 'shaft-ivy', col: 295.5, row: 0.2 },
    ],
  },
  // The raft (systems/adventure/pools.js floats, with rocks): on the valley's water, pool 3.
  floats: [{ ...RAFT, pool: 3, rocks: ROCKS }, { from: 298, to: 300, pool: 5, steer: true, range: SHAFT_COLS, aground: SHAFT_FOOT + 1 }],
  // Sidi pulls the dam's levers herself, as the raft reaches each rock, the game going on.
  // And the Rising Shaft's lever: high on the tower's left wall, under the beam, across from
  // Rocco's doorway (the owner's choice), standing on the pipe the water comes from. A scene
  // (the camera must show her), as he's in the tower, the door shut behind him (on its floor, or on
  // the raft lying a tile over it): she flies straight up to it and turns it; the camera shows her
  // there, Rocco on his beam and the pipe, and goes back down to Pix: the water rises once it's
  // back (systems/adventure/AdventureRisingShaft.js).
  sidi: { jobs: [...leverJobs, {
    kind: 'lever', col: SHAFT_COLS[0], row: BEAM_ROW + 2, starts: 'shaft', side: -1,
    scene: { when: { cols: [IN_DOOR.cols[1] + 2, SHAFT_COLS[1]], rows: [SHAFT_FOOT - 1, SHAFT_FOOT] }, look: { col: 302, row: BEAM_ROW + 2 } },
  }] },
  // Fish leaping out of the water (data/adventure/fish.js), leaping from it as it is: up through the
  // raft's way in the valley, one past each rock (none on the first ride, one on the second, two on
  // the third, all three on the last), clear of where he waits for Sidi; and in the depths between
  // its pillars, taking turns.
  fish: [
    { col: 162, rise: 4, across: 1, phaseMs: 0 },
    { col: 169, rise: 4, across: -1, phaseMs: 1000 },
    { col: 178, rise: 4, across: 1, phaseMs: 2000 },
    { col: 218, rise: 4, across: 2, phaseMs: 0 },
    { col: 227, rise: 4, across: -2, phaseMs: 1500 },
  ],
  // The cliff the level is built into (data/adventure/rocks.js): rock behind the layers, as in the
  // owner's picture, the waterfalls pouring down it; its tops stood on (mapBuilder's rock()).
  rocks: level.rocks(),
  hiddenTiles: [...level.hiddenTiles(), { cols: BALCONY.cols, row: BALCONY.row }], // the cliff's ledges, and the tower's balcony (a picture)
  waterfalls: [
    { col: 33, top: 15, bottom: 29, width: 96 },
    { col: 72, top: 10, bottom: 28, width: 112 },
    { col: 86, top: 12, bottom: 27, width: 96 },
    { col: 111, top: 26, bottom: 29, width: 64 }, // from the troughs under the walkway
    { col: 127, top: 26, bottom: 29, width: 64 },
    { col: 227, top: 14, bottom: 32, width: 80 },
  ],
  dam: { col: 170, row: 30 },
  secrets: [{ cols: [0, 1], rows: [27, 29] }, { cols: [0, 15], rows: [28, 32] }, { cols: [50, 66], rows: [28, 33] }, { cols: [259, 266], rows: [OUT_ROW + 2, OUT_ROW + 5] }],
  caves: [{ cols: [0, 15], rows: [27, 32] }, { cols: [50, 66], rows: [28, 33] }, { cols: [259, 266], rows: [OUT_ROW + 2, OUT_ROW + 5] }],
  ropes: level.ropes(), // the zip line down from the tower's balcony
  hintsAt: [
    { col: 70, text: 'Swim! Up to stroke, out at the top' },
    { col: 146, text: 'The Grand Dam!\nRide the raft: Sidi works the levers' },
    { col: 161, text: 'Rings on the water: a fish!\nShoot it, or step back on the raft' }, // past the first rock, before the first fish
    { col: 237, text: 'Into the tower!' },
    { col: 298, text: 'Arrows steer the raft: dodge the stones' }, // inside the tower
    { col: 318, text: 'Jump up to the rope and zip down it!' }, // on the balcony
  ],
  places: {
    damStart: { col: 4, row: 26 },
    damRiver: { col: 45, row: 22 }, // over the minecart's floor
    damWheel: { col: 99, row: 23 }, // by the walkway
    valley: { col: 146, row: 19 }, // the dam's left tower, by lever 1 and its checkpoint
    damFront: { col: 151, row: 19 }, // the step at the ladder's top, over the raft, in front of the Grand Dam
    depths: { col: 194, row: 19 }, // the far tower's top
    tower: { col: 240, row: FRONT.door.rows[1] }, // in front of the Rising Shaft's tower
    balcony: { col: 316, row: CLIFF_TOP - 1 }, // on the tower's balcony, by the zip line
  },
};
