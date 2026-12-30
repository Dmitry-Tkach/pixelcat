// The Stone Golem and the dark mirrors, the Crystal Cavern's (the owner's art, 2026-12-30). A dark mirror stands in the
// ray puzzle's way and stops its light (data/adventure/rays.js, `mirrors`); Pix can walk past it, but nothing he
// has can break it. The golem can. He waits inside one of them, bursts out as Pix comes near, and hunts him along
// the floor: he walks after him, stops to get ready, and charges straight on until he hits something. If that's a mirror, it
// breaks for good, and he stumbles on through it before he's dizzy, so standing right behind one isn't safe; if it's the
// room's end, he's dizzy for less long. Each mirror makes him angrier: faster, with shorter warnings. While Pix hides up on a
// ledge, he beats the floor, and a crystal falls on Pix from the roof. He hunts on until the puzzle's solved: only then
// he falls apart. (Harder than at first, when both hiding places were safe: the owner's wish, 2026-12-30.)
//
// A level lists him as golem: { puzzle, mirror, cols: [from, to] }: the ray puzzle (by number) whose mirrors he breaks,
// the one he waits in, and the columns of flat floor he keeps to.
// Rules: systems/adventure/golemBrain.js. Shown by systems/adventure/AdventureGolem.js.

const SHEETS = 'images/levels/cristal-cave/characters';

// His pictures, cut by tools/adventure-golem-art.mjs into one atlas. sheets: the owner's files, and their cells. scale: his
// size in the game, of what he was drawn. frame: a frame's size on the sheets (px), his feet's line `feet` down it.
// anims: each one's frames, as [sheet, column, row]; fps; loop. by: what is kept in the frame's middle: his 'body' (head and
// shoulders, so his legs swing under him), or the 'whole' drawing.
export const GOLEM_ART = {
  path: 'assets/adventure/caves/golem',
  sheets: {
    stand: { file: `${SHEETS}/golem/stone-golem.png`, cols: 4, rows: 2 },
    walk: { file: `${SHEETS}/golem/golem-walk.png`, cols: 4, rows: 2 },
    walk2: { file: `${SHEETS}/golem/golem-runs.png`, cols: 4, rows: 1 },
    charge: { file: `${SHEETS}/golem/golem-charge.png`, cols: 4, rows: 2 },
    end: { file: `${SHEETS}/golem/golem-end.png`, cols: 4, rows: 2 },
  },
  scale: 0.55,
  frame: { w: 480, h: 450, feet: 436 },
  anims: {
    stand: { frames: [['stand', 0, 0], ['stand', 1, 0], ['stand', 2, 0], ['stand', 3, 0]], fps: 5, loop: true, by: 'body' },
    // One leg's step from the first sheet, the other's from the second.
    walk: { frames: [['walk', 0, 0], ['walk', 1, 0], ['walk', 2, 0], ['walk2', 0, 0], ['walk2', 1, 0], ['walk2', 2, 0], ['walk2', 3, 0]], fps: 8, loop: true, by: 'body' },
    ready: { frames: [['charge', 0, 1], ['charge', 1, 1]], fps: 3, by: 'whole' },
    charge: { frames: [['charge', 0, 0], ['charge', 1, 0], ['charge', 2, 0], ['charge', 3, 0]], fps: 12, loop: true, by: 'body' },
    crash: { frames: [['charge', 2, 1]], fps: 1, by: 'whole' },
    thrown: { frames: [['charge', 3, 1]], fps: 1, by: 'whole' },
    dizzy: { frames: [['end', 0, 0], ['end', 1, 0], ['end', 2, 0], ['end', 3, 0]], fps: 5, loop: true, by: 'whole' },
    punch: { frames: [['stand', 0, 1], ['stand', 1, 1], ['stand', 2, 1], ['stand', 3, 1]], fps: 6, by: 'whole' },
    fall: { frames: [['end', 0, 1], ['end', 1, 1], ['end', 2, 1], ['end', 3, 1]], fps: 5, by: 'whole' },
  },
};
export const GOLEM_KEY = 'adventure-golem';
export const golemAnim = (name) => `${GOLEM_KEY}-${name}`;

// The mirror's looks and its pieces of glass, from the owner's sheet, by the same tool. size: its picture's in the game
// (px); scale: of what it was drawn. glass: its opening in the picture, where he shows, waiting. shards: how many pieces.
// foot: how far over the floor the opening's bottom is.
export const MIRROR_ART = {
  file: `${SHEETS}/dark-mirror.png`, path: 'assets/adventure/caves/mirror', looks: ['whole', 'cracked', 'broken'],
  scale: 0.5, size: { w: 184, h: 318 }, glass: { w: 84, h: 200 }, foot: 34, shards: 8,
};
export const mirrorKey = (name) => `adventure-mirror-${name}`;
export const shardName = (n) => `shard-${n}`;
/** Every picture of the mirror's, by name. */
export const mirrorPictures = () => [...MIRROR_ART.looks, ...Array.from({ length: MIRROR_ART.shards }, (_, n) => shardName(n))];

// How he behaves; times in ms, lengths in px, speeds in px a second.
//   wakeWithin: he breaks out once Pix is this near, across. crackMs: how long his mirror cracks first. burstMs: his smash out.
//   walk: his speed; ms: how long he walks after Pix before he gets ready to charge; near: he doesn't walk closer than this.
//   Where there are three numbers, they're for how angry he is: with none, one, and two mirrors broken after his own.
//   level: Pix is on the floor with him, and worth charging at, with his feet less than this over it.
//   readyMs: his warning before a charge: he won't turn any more. charge: faster than Pix runs, so he must jump over him,
//   get up on a ledge, or have a mirror between them. crashMs, thrownMs: his hit, and thrown back from it.
//   through: how far he stumbles on past a mirror's middle as it breaks. dizzyMs: after a mirror, and after the room's end. fallMs: how long he takes to fall apart. pileMs: then his stones fade.
//   quake: Pix has been up out of his reach this long (after): he beats the floor.
//   punch: when Pix is this near (within) in front of him: the whole of it (ms), when it hits (from, to), and how far (reach) and how
//   high (up) it does. body: half his width and his height, where touching him hurts: low enough to jump over.
export const GOLEM = {
  wakeWithin: 400, crackMs: 900, burstMs: 650,
  walk: { speed: 95, ms: [1500, 1000, 700], near: 60 },
  level: 130, readyMs: [800, 650, 520], charge: { speed: [560, 660, 740] }, through: 200, crashMs: 200, thrownMs: 320,
  dizzyMs: { mirror: [2400, 2000, 1800], wall: [1300, 1000, 800] }, fallMs: 800, pileMs: 1600,
  punch: { within: 135, ms: 1000, from: 334, to: 520, reach: 135, up: 130 },
  quake: { after: 2200 },
  body: { half: 58, height: 145 },
  depth: { behindGlass: 2.72, him: 4 },
};

// The crystals that fall from the roof as he beats the floor, over where Pix is then: one long, sharp crystal on its own, the
// big one of the owner's hanging crystals, cut by the same tool. It slides out of the rock (outMs of its warnMs), shining, and
// shakes harder and harder before it falls and breaks into pieces (the owner's wish: easy to see, and shaking first).
// shake: how far it shakes to each side (px), as it comes out and just before it falls. glow: the light round it, made by the
// art tool: its colour, and how far it reaches past the crystal (px); it and a shine over the crystal pulse (from, to; a pulse's ms). cuts: its outline and its pieces' on the owner's sheet, as corners [x, y]; outside its drawn
// edge, except where it's broken off. root: how much of it stays up in the rock (px). half, tall: where it hurts, from its tip up.
// depths: in the rock, behind the ground; then falling, in front.
export const ROOF_FALL = {
  file: 'images/levels/cristal-cave/Crystal Cavern Platformer Asset Sheet.png', path: 'assets/adventure/caves/golem',
  scale: 0.65, edge: '#24007f',
  cuts: {
    crystal: [[780, 372], [786, 363], [792, 370], [801, 360], [808, 369], [815, 363], [823, 373], [824, 385], [832, 385], [832, 492], [774, 492], [774, 430], [777, 387], [780, 387]],
    'piece-0': [[780, 372], [786, 363], [792, 370], [801, 360], [808, 369], [815, 363], [823, 373], [824, 384], [813, 396], [804, 388], [792, 399], [780, 388]],
    'piece-1': [[777, 392], [781, 390], [792, 400], [801, 393], [803, 412], [797, 424], [799, 437], [786, 444], [774, 440]],
    'piece-2': [[804, 391], [813, 398], [823, 387], [832, 387], [832, 440], [816, 446], [801, 437], [799, 424], [805, 412]],
    'piece-3': [[774, 446], [786, 447], [800, 440], [816, 449], [832, 444], [832, 492], [774, 492]],
  },
  shake: [1, 6], glow: { colour: '#ff9dff', reach: 26, from: 0.55, to: 1, shine: 0.75, pulseMs: 220 },
  warnMs: 1000, outMs: 300, root: 12, gravity: 1700, half: 13, tall: 60, depths: { rock: 1.995, falling: 4.6 },
};
export const roofPieces = () => Object.keys(ROOF_FALL.cuts).filter((name) => name !== 'crystal');
export const roofPictures = () => [...Object.keys(ROOF_FALL.cuts), 'crystal-glow'];
export const roofKey = (name) => `adventure-roof-${name}`;

// How the glass flies off as a mirror breaks: each piece's speed out and up (px a second, from, to), its turning (radians a
// second), its fall, and how long it lies before it fades.
export const SHARDS = { out: [60, 420], up: [120, 560], turn: 9, gravity: 1500, lieMs: 900, fadeMs: 500, depth: 4.5 };
