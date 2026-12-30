// The crystal ray puzzle (the owner's idea, 2026-12-27): a lamp shoots a ray of light, and pointing
// crystals send it on. Pix hits a crystal, with his claws or a round, and it turns to its next aim; the
// ray leaves from its tip. Turned the right way, one after another, the crystals make one long ray
// track to the crystal lock, and its door opens for good.
//
// A level lists its puzzles as rays: [{ lamp, crystals, lock, door, blocks }]:
//   lamp: { col, row, aim }            where the ray starts, and which way (RAY_AIMS)
//   crystals: [{ col, row, aims, start }]  each one's aims, in the order hits turn it through them, and
//                                      which it starts at (its place in aims, 0 if left out)
//                                      split: true makes one a split crystal, with two tips: it cuts the light in two,
//                                      each half one step (45 degrees) to a side of the way it points
//   lock: { col, row }                 where the ray must arrive; or locks: [{ col, row }], which must all have light
//                                      at the same time
//   door: { cols: [from, to], rows: [from, to] }  what opens: these cells, two wide and three high (its
//                                      picture's size), with ground over them so there's no way round
//   blocks: [{ col, row }]             rocks that stop the light (RAY_BLOCK cells, from their top left):
//                                      ground in the map, hidden (hiddenTiles) under the picture
//   lifts: [{ socket: { col, row }, col, row, width, up }]  lifts the light works: while it shines into a
//                                      lift's socket, the lift carries Pix from its floor (its top at row's top)
//                                      `up` cells up. The light ends in a socket, so it can't do two jobs at once
//                                      A lift may have a hatch: { row, socket }: a pane of glass across its way,
//                                      in row `row`, level with the ledge it goes to, which slides open while light is in its own socket,
//                                      hanging from the roof. The lift waits at its floor until it's open: so it needs two
//                                      lights at once to take him up
//   glass: [{ cols: [from, to], rows: [from, to] }]  crystal glass: light goes through it, Pix doesn't
//   mirrors: [{ col, row }]            dark mirrors: they stop the light (RAY_MIRROR cells, standing on row `row`'s floor,
//                                      from column col), but not Pix, until the Stone Golem breaks them
//                                      (data/adventure/golem.js): a level with any has him
//   entry: { cols, rows }              a crystal door he has come in by: it slides shut behind him as the level
//                                      starts. Only a picture: the rock behind it is what keeps him in
// A level with these doors at both its ends says crystalDoors: true: it has no start gate and no portal (the
// owner's choice, 2026-12-27). @ goes in the entry, and E in the last door's far cell, with rock right
// behind it: walking into the open door ends the level.
// The lamp, the crystals, the sockets and the lock are in the cell their light is in, one cell over the cell of the
// floor they stand on: the ground or island is two rows below them.
// Rules: systems/adventure/rayTrack.js. Shown by systems/adventure/AdventureRays.js.

// The eight ways a ray can go, in cells.
export const RAY_AIMS = {
  right: { dc: 1, dr: 0 }, downRight: { dc: 1, dr: 1 }, down: { dc: 0, dr: 1 }, downLeft: { dc: -1, dr: 1 },
  left: { dc: -1, dr: 0 }, upLeft: { dc: -1, dr: -1 }, up: { dc: 0, dr: -1 }, upRight: { dc: 1, dr: -1 },
};

// turnMs: how long a crystal takes to turn (less than a claw's cooldown, so every claw counts).
// quietMs: a burst from the minigun turns a crystal once: it turns again only after no round has hit it
// for this long. speed: how fast the light runs along its track (px a second), so the player's eye
// follows it to the next crystal. hit: how far round a crystal's middle a round or a claw hits it (px).
export const RAY = { turnMs: 260, quietMs: 260, speed: 2200, hit: 40 };

// The lifts. speed: up and down (px a second). boardMs: how long after he steps on, lit, it sets off.
// backMs: how long it waits, once he's off it or its light has gone, before it goes back down: so it's always
// waiting at its floor for him, and he can never be stuck. raise: its top is this far over the floor's (px), so he
// walks on and off it with no edge to catch on.
export const RAY_LIFT = { speed: 190, boardMs: 220, backMs: 900, raise: 2 };

// How it looks. standUnder: the floor is this many rows under a crystal's cell. Depths: over the ground
// (2), behind Pix; the door behind its frame. width: the ray's, its glow's
// and its bright middle's. pulse: how much its glow breathes, and how long a breath takes.
export const RAY_LOOK = {
  standUnder: 2,
  depth: { door: 2.5, frame: 2.55, stand: 2.5, ray: 2.6, mirror: 2.7, mirrorBroken: 2.5, crystal: 2.8 },
  colour: 0x5fe9ff, core: 0xffffff, width: { glow: 26, core: 6 },
  pulse: { from: 0.75, ms: 700 },
  doorMs: 1100,
  entryMs: 700, // how long the entry stays open behind him before it slides shut
};

export const RAY_BLOCK = { cols: 2, rows: 2 };
export const RAY_MIRROR = { cols: 2, rows: 5 };
export const RAY_DOOR = { cols: 2, rows: 3 };

// Its pictures: the owner's sheets (2026-12-27, and the lifts and their cups 2026-12-30), cut by tools/adventure-ray-art.mjs at the size they're
// shown. box: where each is on its sheet [x, y, w, h]; pivot: the point of the sheet that goes on its
// place: the hub a crystal turns about, or the middle of a thing's foot; scale: its size in the game, so
// that the lamp's nozzle, the stand's fork and the lock's crystal are all as high as the light, and the
// frame's opening is as tall as the door's cells.
export const RAY_ART = {
  sheets: {
    'ray-parts': 'images/assets/worlds/cristal-caves/ray-puzzle/ray-parts.png',
    'crystal-door': 'images/assets/worlds/cristal-caves/ray-puzzle/crystal-door.png',
    'lift-parts': 'images/levels/cristal-cave/ray-puzzle/lift-parts.png',
  },
  path: 'assets/adventure/caves/ray',
  parts: {
    lamp: { sheet: 'ray-parts', box: [49, 52, 271, 393], pivot: [169, 445], scale: 0.464 },
    crystal: { sheet: 'ray-parts', box: [407, 212, 346, 93], pivot: [578, 258], scale: 0.36 },
    'crystal-on': { sheet: 'ray-parts', box: [827, 211, 351, 93], pivot: [1000, 257], scale: 0.36 },
    stand: { sheet: 'ray-parts', box: [1237, 111, 246, 336], pivot: [1359, 447], scale: 0.329 },
    lock: { sheet: 'ray-parts', box: [193, 569, 311, 368], pivot: [349, 937], scale: 0.447 },
    'lock-on': { sheet: 'ray-parts', box: [626, 569, 311, 368], pivot: [782, 937], scale: 0.447 },
    block: { sheet: 'ray-parts', box: [1098, 637, 280, 292], pivot: [1238, 929], scale: 0.46 },
    frame: { sheet: 'crystal-door', box: [36, 36, 723, 773], pivot: [397.5, 809], scale: 0.333 },
    door: { sheet: 'crystal-door', box: [854, 129, 361, 683], pivot: [1034.5, 812], scale: 0.333 },
    'door-on': { sheet: 'crystal-door', box: [1361, 129, 357, 683], pivot: [1539.5, 812], scale: 0.333 },
    // A lift is two cells wide; its pivot is its crystal's middle. A socket's crystal is as high as the light.
    lift: { sheet: 'lift-parts', box: [117, 188, 472, 128], pivot: [361.5, 247], scale: 0.2712 },
    'lift-on': { sheet: 'lift-parts', box: [708, 188, 472, 128], pivot: [952.5, 247], scale: 0.2712 },
    socket: { sheet: 'lift-parts', box: [198, 485, 317, 449], pivot: [360, 933], scale: 0.277 },
    'socket-on': { sheet: 'lift-parts', box: [784, 484, 321, 449], pivot: [946, 932], scale: 0.277 },
  },
};
// The glass wall, from the same owner's sheet as the lifts, made by tools/adventure-ray-glass-art.mjs: a see-through
// pane, one cell wide, repeated down the wall (its height a power of two, which Phaser repeats without blurring), and the
// stone and gold end that holds it at the top and at the bottom. art: each one's size (px); pane: where the glass is on
// the sheet; ends: where each end is, and the row of the sheet with only glass, just past its stones.
export const RAY_GLASS = {
  sheet: 'lift-parts',
  art: { glass: { w: 64, h: 256 }, 'glass-top': { w: 83, h: 50 }, 'glass-bottom': { w: 83, h: 49 }, glow: { w: 160, h: 160 } }, // glow: the shine round a lit cup's or lift's crystal, light added over it
  cover: 3, // the ends reach this far (px) past the pane, so none of it shows beyond them
  pane: [1290, 176, 168, 664],
  ends: { 'glass-top': { box: [1265, 37, 219, 131], from: 167 }, 'glass-bottom': { box: [1265, 844, 219, 130], from: 844 } },
};
// A split crystal, until it has its own drawing: made by tools/adventure-ray-art.mjs from the pointing crystal, two of its
// points on one hub. half: how far its picture reaches from the hub (px of the sheet); hub: half the hub's width and
// height there.
export const RAY_SPLIT = { parts: { split: 'crystal', 'split-on': 'crystal-on' }, half: 180, hub: [35, 46] };
// A lift's hatch: the wall's glass lying down, its ends' size and its own (share of the wall's), its top level with the
// ledge. openMs: how long it takes to slide open or shut.
export const RAY_HATCH = { scale: 0.5, openMs: 350 };
export const RAY_LIFT_WIDTH = 2;
// Where the shine goes: the middle of a lift's crystal, from its top left (px). (A socket's is its light's cell.)
export const RAY_LIFT_GEM = (({ box: [x, y], pivot, scale }) => ({ x: (pivot[0] - x) * scale, y: (pivot[1] - y) * scale }))(RAY_ART.parts.lift);
export const rayKey = (name) => `adventure-ray-${name}`;
// Where a picture's pivot is on it, as shares of its size.
export function rayOrigin(name) {
  if (RAY_SPLIT.parts[name]) return [0.5, 0.5];
  const { box: [x, y, w, h], pivot } = RAY_ART.parts[name];
  return [(pivot[0] - x) / w, (pivot[1] - y) / h];
}
