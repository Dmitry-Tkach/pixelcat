// The geode mines, the Crystal Cavern's first trap (the owner's choice, 2026-12-30): round stones with crystals inside. One
// wakes as Pix comes near, or as he claws or shoots it: it opens, blinks faster and faster, and explodes, once. The blast hurts Pix,
// knocks out enemies, sets off other mines beside it, and breaks a cracked wall. A ring shows how far it will reach.
// A level lists them as `mines`: [{ col, row }], each standing in its cell, and its cracked walls as `crackedWalls`:
// [{ col, row }], WALL.cols by WALL.rows cells from col, standing in row, which must be open in the map. A wall needs a mine by it.
// What they do is systems/adventure/geodeLogic.js; they're shown by systems/adventure/AdventureGeodes.js.
export const MINE = {
  // Awake once he's this near its middle (px), across and up or down. fuseMs: then it explodes; readyMs: the last of it,
  // wide open. chainMs: how soon another mine sets one off.
  wakes: { across: 150, up: 140 }, fuseMs: 900, readyMs: 280, chainMs: 150,
  blast: 150, // how far it reaches from its middle (px)
  body: { half: 40, tall: 72 }, // where claws and rounds hit it
  blinkMs: [260, 70], shakePx: 3, depth: 3.2, glow: 0xff4fc8,
  pieces: { out: [80, 420], up: [260, 680], turn: 10, gravity: 1500, lieMs: 700, fadeMs: 400, depth: 4.5 },
};
export const WALL = { cols: 2, rows: 3, depth: 3, chunks: 12 };

// Their pictures, at the size they're shown. STAND-INS drawn in code (tools/adventure-geode-art.mjs), until the owner's sheet is
// in: prompts/crystal-cave/traps/02-geode-mine.md, which draws the mine and its pieces. The wall is ours.
export const GEODE_ART = {
  path: 'assets/adventure/caves/geode', mine: { w: 110, h: 100 }, looks: ['asleep', 'awake', 'ready', 'after'], ring: 'ring', wall: 'wall',
  pieces: { shell: 5, crystal: 5 },
};
export const geodePieces = (kind) => Array.from({ length: GEODE_ART.pieces[kind] }, (_, i) => `${kind}-${i}`);
export const geodePictures = () => [...GEODE_ART.looks, GEODE_ART.ring, GEODE_ART.wall, ...geodePieces('shell'), ...geodePieces('crystal')];
export const geodeKey = (name) => `adventure-geode-${name}`;
