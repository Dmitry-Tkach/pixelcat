// The adventure's enemies: zombie critters from the free "gangsta cats" pack
// (images/assets/worlds/characters/gangsta-cats). tools/adventure-art.mjs cuts each one into an
// atlas in public/assets/adventure/enemies, and AdventureScene brings them to life.
//
// Each enemy's art faces left. Measurements are in the pack's frame pixels:
//   crop  the part of the pack's frames the atlas keeps, enough for every animation
//   body  what touches the cat, while it faces left
//   feet  how far down its feet are: the bottom of its paws, not of the shadow drawn under them,
//         which falls on the ground in front of the tile's edge
// step: the atlas keeps every step-th frame of the pack's, so there are fewer to load.
// hitFrame: the attack frame where the swipe lands.
// stompable: whether the cat can knock it out by landing on it. The spiky one hurts, so it
// has to be slid into, dashed into, shot or jumped over.
// hp: how many of the cat's bullets knock it out.
// speed: its patrol walk. chaseSpeed: how fast it runs at the cat once it's seen him.
//
// The Autumn world's are the owner's drawings, not the pack's: `sheet` is a grid of square cells
// (prompts/autumn-level), cut by tools/adventure-autumn-characters.mjs, each frame centred. Their
// measurements are in a cell's pixels, their anims name the sheet's row and how many frames it has,
// and `scale` is how big they're shown. feetAt: where the feet are in each frame, for a sheet that isn't
// drawn on one line: the cutter moves every frame so that they're at `feet`.
// charge: its attack is a run (systems/adventure/enemyCharge.js): it starts with the cat within `sees` px in
// front of it, and runs at `speed` from frame `from` on; the frames before are its warning.
export const ENEMY_SCALE = 0.62;

export const ENEMIES = {
  goon: {
    source: 'Enemy Reg 5',
    crop: { x: 64, y: 58, w: 190, h: 150 },
    body: { x: 95, y: 105, w: 95, h: 90 },
    feet: 195,
    speed: 70,
    chaseSpeed: 165,
    stompable: true,
    hp: 1,
    anims: {
      idle: { folder: 'Idle', step: 2, fps: 14, repeat: -1 },
      walk: { folder: 'Walk', step: 2, fps: 15, repeat: -1 },
      attack: { folder: 'Attack', step: 2, fps: 18, repeat: 0, hitFrame: 6 },
      dead: { folder: 'Dead', step: 3, fps: 20, repeat: 0 },
    },
  },
  cone: {
    source: 'Enemy Reg 7',
    crop: { x: 53, y: 52, w: 213, h: 155 },
    body: { x: 85, y: 100, w: 95, h: 94 },
    feet: 194,
    speed: 110,
    chaseSpeed: 240,
    stompable: true,
    hp: 1,
    anims: {
      idle: { folder: 'Idle', step: 2, fps: 14, repeat: -1 },
      walk: { folder: 'Walk', step: 2, fps: 18, repeat: -1 },
      attack: { folder: 'Attack', step: 2, fps: 18, repeat: 0, hitFrame: 6 },
      dead: { folder: 'Dead', step: 3, fps: 20, repeat: 0 },
    },
  },
  spiky: {
    source: 'Enemy Reg 6',
    crop: { x: 53, y: 46, w: 235, h: 167 },
    body: { x: 80, y: 100, w: 115, h: 102 },
    feet: 202,
    speed: 55,
    chaseSpeed: 125,
    stompable: false,
    hp: 2,
    anims: {
      idle: { folder: 'Idle', step: 2, fps: 14, repeat: -1 },
      walk: { folder: 'Walk', step: 2, fps: 14, repeat: -1 },
      attack: { folder: 'Attack', step: 2, fps: 18, repeat: 0, hitFrame: 6 },
      dead: { folder: 'Dead', step: 3, fps: 20, repeat: 0 },
    },
  },
  // The Autumn world's basic walker, the owner's pumpkin (prompts/autumn-level/08-pumpkin.md): it
  // hops along, leaps at the cat, and breaks apart when stomped.
  pumpkin: {
    sheet: { file: 'images/levels/autumn/pumpkin.png', cols: 6, rows: 4 },
    scale: 0.55,
    crop: { x: 0, y: 0, w: 256, h: 256 },
    body: { x: 66, y: 112, w: 124, h: 124 },
    feet: 236,
    speed: 70,
    chaseSpeed: 160,
    stompable: true,
    hp: 1,
    anims: {
      idle: { row: 0, count: 6, fps: 8, repeat: -1 },
      walk: { row: 1, count: 6, fps: 10, repeat: -1 },
      attack: { row: 2, count: 6, fps: 12, repeat: 0, hitFrame: 3 },
      dead: { row: 3, count: 6, fps: 12, repeat: 0 },
    },
  },
  // The Autumn world's spiky one, the owner's boar (06-boar.md): its spiny back can't be stomped,
  // and it charges.
  boar: {
    sheet: { file: 'images/levels/autumn/boar.png', cols: 6, rows: 4 },
    scale: 0.6,
    crop: { x: 0, y: 0, w: 256, h: 256 },
    body: { x: 50, y: 100, w: 156, h: 106 },
    feet: 209,
    speed: 60,
    chaseSpeed: 230,
    stompable: false,
    hp: 2,
    anims: {
      idle: { row: 0, count: 6, fps: 8, repeat: -1 },
      walk: { row: 1, count: 6, fps: 10, repeat: -1 },
      attack: { row: 2, count: 6, fps: 12, repeat: 0, hitFrame: 3 },
      dead: { row: 3, count: 6, fps: 10, repeat: 0 },
    },
  },
  // The Autumn world's river crab, the owner's (prompts/hidden-dam/06-crab.md): it scuttles along the
  // banks and the riverbed (under the water too: it walks the floor, it doesn't swim), and snaps its
  // big claw at the cat. Stomped, it flips onto its back.
  crab: {
    sheet: { file: 'images/levels/autumn/crab.png', cols: 6, rows: 4 },
    scale: 0.55,
    crop: { x: 0, y: 0, w: 256, h: 256 },
    body: { x: 46, y: 112, w: 164, h: 107 }, // its shell, measured on the sheet (the claws reach past it)
    feet: 219,
    speed: 75,
    chaseSpeed: 135,
    stompable: true,
    hp: 1,
    anims: {
      idle: { row: 0, count: 6, fps: 8, repeat: -1 },
      walk: { row: 1, count: 6, fps: 12, repeat: -1 },
      attack: { row: 2, count: 6, fps: 12, repeat: 0, hitFrame: 4 },
      dead: { row: 3, count: 6, fps: 10, repeat: 0 },
    },
  },
  // The Autumn world's mole miner (10-mole.md, drawn as grumpy.png): it burrows, so it never walks.
  // It waits under its mound, pops up when the cat comes near (rise), swings its pickaxe, and sinks
  // back after a while (entities/AdventureMole.js). Only while it's up can it be hit or stomped.
  // Its walk is its idle: it stands where it is.
  mole: {
    sheet: { file: 'images/levels/autumn/grumpy.png', cols: 6, rows: 4 },
    burrows: true,
    scale: 0.55,
    crop: { x: 0, y: 0, w: 256, h: 256 },
    body: { x: 70, y: 100, w: 110, h: 116 },
    feet: 216,
    speed: 1,
    chaseSpeed: 1,
    stompable: true,
    hp: 2,
    anims: {
      rise: { row: 0, count: 6, fps: 14, repeat: 0 },
      idle: { row: 1, count: 6, fps: 8, repeat: -1 },
      walk: { row: 1, count: 6, fps: 8, repeat: -1 },
      attack: { row: 2, count: 6, fps: 12, repeat: 0, hitFrame: 3 },
      dead: { row: 3, count: 6, fps: 10, repeat: 0 },
    },
  },
  // The Crystal Cavern's lizard, the owner's (prompts/crystal-cave/characters/07-spiky-lizard.md, drawn as crystal-lizard.png):
  // the crystals on its back can't be stomped. It scrapes the ground, then charges.
  lizard: {
    sheet: { file: 'images/levels/cristal-cave/characters/crystal-lizard.png', cols: 6, rows: 4 },
    scale: 0.6,
    crop: { x: 0, y: 0, w: 256, h: 256 },
    body: { x: 36, y: 96, w: 160, h: 120 }, // its head and trunk: not its tail, nor the tips of its crystals
    feet: 216,
    speed: 55,
    chaseSpeed: 150,
    charge: { sees: 260, from: 2, speed: 380 },
    stompable: false,
    hp: 2,
    anims: {
      idle: { row: 0, count: 6, fps: 8, repeat: -1, feetAt: [222, 221, 216, 215, 221, 219] },
      walk: { row: 1, count: 6, fps: 10, repeat: -1, feetAt: [216, 216, 215, 215, 217, 216] },
      attack: { row: 2, count: 6, fps: 9, repeat: 0, hitFrame: 4, feetAt: [217, 214, 208, 208, 208, 208] },
      dead: { row: 3, count: 6, fps: 10, repeat: 0, feetAt: [193, 191, 193, 195, 192, 192] },
    },
  },
  // The Crystal Cavern's monster chest, the owner's: a treasure chest till the cat is near (data/adventure/mimic.js, with its
  // drawings; entities/AdventureMimic.js). Its measurements are in its first sheet's pixels, round the middle of its feet.
  mimic: {
    drawn: true, // cut by a tool of its own, tools/adventure-mimic-art.mjs
    disguises: true,
    scale: 0.5,
    crop: { x: 0, y: 0, w: 280, h: 260 },
    body: { x: 62, y: 118, w: 156, h: 130 }, // the chest: not the crystals on its lid
    feet: 248,
    speed: 60,
    chaseSpeed: 60,
    stompable: false,
    hp: 2,
    anims: {
      idle: { count: 2, fps: 2, repeat: -1 },
      wake: { count: 6, fps: 12, repeat: 0 },
      walk: { count: 6, fps: 10, repeat: -1 },
      attack: { count: 8, fps: 9, repeat: 0, hitFrame: 4 },
      dead: { count: 4, fps: 8, repeat: 0 },
    },
  },
};

// How many frames of each animation the pack has; the atlas keeps every step-th one.
export const PACK_FRAMES = { Idle: 20, Walk: 35, Attack: 25, Dead: 60 };
export const enemyFrameCount = (anim) => anim.count ?? Math.ceil(PACK_FRAMES[anim.folder] / anim.step);

// A character's size in the game, and its body, feet and (for gunners) muzzle in the atlas frame,
// from its measurements in the pack's frame pixels.
export function layoutOf({ crop, body, feet, muzzle }, s) {
  return {
    frameW: Math.round(crop.w * s),
    frameH: Math.round(crop.h * s),
    body: { x: Math.round((body.x - crop.x) * s), y: Math.round((body.y - crop.y) * s), w: Math.round(body.w * s), h: Math.round(body.h * s) },
    feet: Math.round((feet - crop.y) * s),
    muzzle: muzzle && { x: Math.round((muzzle.x - crop.x) * s), y: Math.round((muzzle.y - crop.y) * s) },
  };
}

// An enemy's layout, facing left.
export const enemyLayout = (kind) => layoutOf(ENEMIES[kind], ENEMIES[kind].scale ?? ENEMY_SCALE);

export const enemyKey = (kind) => `adventure-enemy-${kind}`;
export const enemyAnimKey = (kind, anim) => `adventure-enemy-${kind}-${anim}`;
export const enemyPath = (kind) => `assets/adventure/enemies/${kind}`;
