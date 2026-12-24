// The Rising Shaft's art (data/adventure/risingShaft.js): the owner's sheet of the tower's parts
// (images/levels/autumn/tower-trap/tower-trap.png, drawn to match their picture of the scene,
// images/previews/tower-trap.png), cut by tools/adventure-tower-trap-art.mjs into the Autumn
// world's art (public/assets/adventure/autumn), each piece at the size it's shown in the game.

export const TOWER_TRAP_SHEET = 'images/levels/autumn/tower-trap/tower-trap.png';
// The owner's second sheet: the tower's door and the pipe the water pours from.
export const DOOR_PIPE_SHEET = 'images/levels/autumn/tower-trap/door-pipe.png';
// The owner's balloon (2026-12-24): Rocco's gang get away in it at the end (systems/adventure/
// AdventureRoccoBalloon.js). One drawing, its basket drawn empty.
export const BALLOON_SHEET = 'images/levels/autumn/tower-trap/balloon.png';

// Each piece: box: where it is on the sheet [x, y, w, h] (px); scale: how big it's shown, of its
// drawing (never over 1: art isn't shown bigger than drawn); and how it's made:
//   opaque: cut straight from the sheet, a texture with no see-through parts (the wall);
//   loop: 'both': made to repeat with no seam, both ways (the wall);
//   pieces: true: every blob in the box is a piece of its own, numbered (the stone bits);
//   sheet: 'door-pipe': from the second sheet (DOOR_PIPE_SHEET), not the first;
//   door: the door's drawing split in three: 'arch' (its stone arch, always there), 'leaf' (the
//     wooden door, which swings shut) and 'dark' (the doorway's dark inside, the leaf's shape);
//   across: true: a cut through a longer piece, its sides kept as cut (the pipe: repeated);
//   sheet: 'balloon': from the balloon's drawing (BALLOON_SHEET);
//   basket: the balloon split, so the rats stand IN its basket: 'all' (the whole drawing, behind
//     them) and 'front' (only the basket's front wall, from its rim's front edge down, over them),
//     both cut to one box, so they line up. `rim` [x0, x1, y0, y1]: where the tool looks for the
//     rim's front edge, in the drawing's px: the basket's dark inside ends on it.
// The pipe is cut from the middle of its straight piece, from one iron band to the next, so it
// repeats to any length; its bend ends in the mouth the water pours from; its flange is where it
// comes out of the pillar. The door is shown 3 tiles tall, as its doorway is.
// The pillar and the beam are cut in parts, so they can be built to any length: the pillar's
// trunk (from one iron band to the next: stacked, it repeats them) and its foot; the beam's two
// ends and its middle (from the middle of one band to the middle of the next: its joins are under
// them). The three rafts are cut at one scale, so their logs match: the cracked ones are shorter.
export const TOWER_TRAP_PIECES = {
  'shaft-wall': { box: [34, 30, 398, 535], scale: 0.85, opaque: true, loop: 'both' },
  'shaft-pillar': { box: [470, 157, 140, 138], scale: 1 },
  'shaft-pillar-foot': { box: [470, 733, 140, 60], scale: 1 },
  'shaft-window': { box: [625, 26, 340, 352], scale: 0.63 },
  'shaft-lantern': { box: [985, 34, 140, 309], scale: 0.47 },
  'shaft-flag': { box: [1134, 33, 195, 332], scale: 0.49 },
  'shaft-ivy': { box: [1334, 15, 184, 594], scale: 0.48 },
  'shaft-beam-left': { box: [621, 455, 275, 100], scale: 0.6 },
  'shaft-beam-middle': { box: [896, 455, 205, 100], scale: 0.6 },
  'shaft-beam-right': { box: [1101, 455, 310, 100], scale: 0.6 },
  'shaft-shelf': { box: [21, 632, 435, 125], scale: 0.45 },
  'shaft-raft': { box: [7, 824, 467, 162], scale: 0.418 },
  'shaft-raft-cracked': { box: [501, 823, 403, 163], scale: 0.418 },
  'shaft-raft-broken': { box: [910, 824, 332, 161], scale: 0.418 },
  'shaft-stone-big': { box: [1025, 590, 218, 213], scale: 0.267 },
  'shaft-stone-small': { box: [1315, 650, 139, 126], scale: 0.336 },
  'shaft-bit': { box: [1250, 800, 286, 224], scale: 0.3, pieces: true },
  'shaft-door-arch': { sheet: 'door-pipe', box: [30, 137, 562, 717], scale: 0.268, door: 'arch' },
  'shaft-door-leaf': { sheet: 'door-pipe', box: [30, 137, 562, 717], scale: 0.268, door: 'leaf' },
  'shaft-door-dark': { sheet: 'door-pipe', box: [30, 137, 562, 717], scale: 0.268, door: 'dark' },
  'shaft-pipe': { sheet: 'door-pipe', box: [1001, 205, 274, 180], scale: 0.3, across: true },
  'shaft-pipe-bend': { sheet: 'door-pipe', box: [790, 478, 380, 440], scale: 0.3 },
  'shaft-pipe-flange': { sheet: 'door-pipe', box: [1285, 505, 210, 310], scale: 0.3 },
  'rocco-balloon': { sheet: 'balloon', box: [0, 0, 1024, 1536], scale: 0.4, basket: 'all' },
  'rocco-balloon-front': { sheet: 'balloon', box: [0, 0, 1024, 1536], scale: 0.4, basket: 'front', rim: [200, 830, 1120, 1215] },
};

// Where the door's and the pipe's pictures meet, in their own pixels as cut (measured from them;
// tests/adventure-rising-shaft.test.js checks them):
// - the door: the wooden door's hinge side (its leftmost column: it swings shut from there);
// - the bend (the pipe, one piece, the owner's wish: out of the pillar, its straight piece and
//   flange no longer shown): its arm's middle, and its mouth's middle and bottom (where the water
//   pours from);
// - the balloon (both its parts, cut to one box): its basket's rim's middle, where its front edge
//   is (the rats stand in the basket from there).
export const SHAFT_FIT = {
  door: { hinge: 28 },
  bend: { arm: 27, mouthX: 31, mouthY: 114 },
  balloon: { rimX: 162, rimY: 469 },
};

// How many stone bits the sheet has (shaft-bit-1 to -N): the tool checks it finds them all.
export const SHAFT_BITS = 12;

// Every picture the tool makes, by name.
export const TOWER_TRAP_ART = [
  ...Object.keys(TOWER_TRAP_PIECES).filter((name) => !TOWER_TRAP_PIECES[name].pieces),
  ...Array.from({ length: SHAFT_BITS }, (_, i) => `shaft-bit-${i + 1}`),
];
