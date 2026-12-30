// The Crystal Cavern's main trap, the crystal eruption (the owner's choice, 2026-12-30): the floor glows and shakes, then
// crystals shoot up out of it, stand a moment, and break. Two kinds, told apart by both colour and shape:
//   sharp  hot pink, pointed: hurts Pix
//   flat   spring green, with a flat top: throws him up high, if he stands where it comes up, or lands on its top
// A level lists its eruptions as `eruptions`, each a row of patches that belong together:
//   { row, patches: [{ col, kind, afterMs? }], beat: { periodMs, phaseMs? } }  over and over, by the clock; afterMs: a patch
//     starting later than the others
//   { row, patches: [{ col, kind }], wave: { cols: [from, to], stepMs } }      one after another, in the order listed, stepMs
//     apart, from when he's on the floor (row) in those columns; and again, restMs after the last, if he's still there
// row: the cell he stands in there. Each patch is in the middle of its column, about a column and a half wide, so patches
// two columns apart leave no safe place between them. The floor under one must be SOIL_ROWS deep: the crystal comes up out of it.
// When and where is systems/adventure/eruptionLogic.js; it's shown by systems/adventure/AdventureEruptions.js.
export const ERUPTION = {
  // A patch's time: the glow, then up, standing (cracked for the last crackMs), and broken.
  warnMs: 800, riseMs: 110, upMs: 900, crackMs: 350,
  restMs: 1500, // a wave's rest before it can come again
  // How far they stand out of the floor (px), and half as wide as they hurt, or throw him.
  sharp: { tall: 150, half: 42, hurtTall: 0.85 }, // hurtTall: the share of it that hurts; its very tips don't
  flat: { tall: 110, half: 52, throwUp: -1700 }, // throwUp: his speed up off it, as the bounce mushroom's
  shakePx: 3, depth: { crystal: 1.995, floor: 3.4 }, // up from behind the ground's tiles; its glow in front of them
  glow: { sharp: 0xff4fc8, flat: 0x7dff8a, scale: { x: 5, y: 2.2 } },
  pieces: { out: [40, 260], up: [160, 480], turn: 8, gravity: 1500, lieMs: 350, fadeMs: 300, depth: 4.5 },
};
export const SOIL_ROWS = 4;

// Its pictures, at the size they're shown. STAND-INS drawn in code (tools/adventure-eruption-art.mjs), until the owner's
// sheet is in: prompts/crystal-cave/traps/04-crystal-eruption.md, which draws the same things.
export const ERUPTION_ART = {
  path: 'assets/adventure/caves/eruption', pieces: 5,
  crystal: { w: 110, h: 210 }, warning: { w: 160, h: 40 },
  sharp: ['sharp-1', 'sharp-2', 'sharp-3'], flat: 'flat', cracked: 'flat-cracked', warnings: { sharp: 'warn-sharp', flat: 'warn-flat' },
};
export const pieceName = (kind, i) => `${kind}-piece-${i}`;
export const eruptionPictures = () => [
  ...ERUPTION_ART.sharp, ERUPTION_ART.flat, ERUPTION_ART.cracked, ...Object.values(ERUPTION_ART.warnings),
  ...['sharp', 'flat'].flatMap((kind) => Array.from({ length: ERUPTION_ART.pieces }, (_, i) => pieceName(kind, i))),
];
export const eruptionKey = (name) => `adventure-eruption-${name}`;
