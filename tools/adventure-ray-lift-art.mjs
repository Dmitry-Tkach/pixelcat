// Draws the crystal ray puzzle's lifts, their sockets and the crystal glass (data/adventure/rays.js,
// RAY_LIFT_ART) into public/assets/adventure/caves/ray: stand-ins in the look of the owner's ray sheets (blue
// stone, gold bands, pale crystals that light up cyan), until the owner's own come.
// It only writes its own pictures, so it can be run alone; npm run assets runs it too.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAY_ART, RAY_LIFT_ART } from '../src/data/adventure/rays.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', RAY_ART.path);
const INK = '#1a1f3d', STONE = '#5566a8', STONE_LIGHT = '#8296d6', STONE_DARK = '#3a477f', GOLD = '#d08a2c', GOLD_LIGHT = '#f6c25a';
const crystal = (on) => (on ? ['#f2ffff', '#5fe9ff', '#1fa9e6'] : ['#dfe6fb', '#a9b6e0', '#7281b8']);
const gem = (on, x, y, w, h) => {
  const [light, mid, dark] = crystal(on);
  const p = (dx, dy) => `${x + (dx * w) / 2},${y + (dy * h) / 2}`;
  return `<polygon points="${p(0, -1)} ${p(1, 0)} ${p(0, 1)} ${p(-1, 0)}" fill="${mid}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="${p(0, -0.8)} ${p(0, 0.8)} ${p(-0.75, 0)}" fill="${light}"/><polygon points="${p(0, 0)} ${p(0.75, 0)} ${p(0, 0.8)}" fill="${dark}"/>`;
};
// The shine round a lit crystal, on its own, fading to nothing well inside its picture, so no edge cuts it: the
// game puts it over whatever is lit.
const DEFS = `<defs><radialGradient id="glow">${[[0, 0.8], [0.25, 0.45], [0.5, 0.18], [0.75, 0.05], [1, 0]].map(([at, a]) => `<stop offset="${at}" stop-color="#7ff0ff" stop-opacity="${a}"/>`).join('')}</radialGradient></defs>`;

// A slab he stands on, its top flat at the picture's top, a crystal in its middle and gold at its ends.
const lift = (on) => `<path d="M3 2 H125 V20 L112 32 H16 L3 20 Z" fill="${STONE}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M5 4 H123 V9 H5 Z" fill="${on ? '#9ff4ff' : STONE_LIGHT}"/><path d="M16 30 L6 20 H122 L112 30 Z" fill="${STONE_DARK}"/>
  ${[14, 98].map((x) => `<rect x="${x}" y="3" width="16" height="28" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/><rect x="${x + 3}" y="5" width="4" height="24" fill="${GOLD_LIGHT}"/>`).join('')}
  ${gem(on, 64, 22, 34, 30)}`;

// A stone cup on a foot, its crystal where the light comes in: the middle of its cell, 96 px over the floor.
const socket = (on) => `<path d="M16 121 L24 100 H60 L68 121 Z" fill="${STONE_DARK}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M31 62 H53 L57 101 H27 Z" fill="${STONE}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M34 64 H40 L37 99 H31 Z" fill="${STONE_LIGHT}"/>
  <rect x="23" y="94" width="38" height="9" rx="3" fill="${GOLD}" stroke="${INK}" stroke-width="2.5"/>
  <path d="M10 26 C8 52 22 66 42 66 C62 66 76 52 74 26 L62 32 C62 46 54 53 42 53 C30 53 22 46 22 32 Z" fill="${GOLD}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M14 32 C14 48 24 60 38 62" stroke="${GOLD_LIGHT}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${gem(on, 42, 28, 34, 48)}
  <path d="M36 80 l6 -8 l6 8 M36 90 l6 -8 l6 8" stroke="${on ? '#9ff4ff' : INK}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

// A pane of crystal glass, joining the next one over and under it: see-through, with a bright edge and shine.
const glass = `<rect width="64" height="64" fill="#8fe6ff" fill-opacity="0.2"/><path d="M8 0 H56 V64 H8 Z" fill="#b9f1ff" fill-opacity="0.16"/>
  <path d="M16 46 L34 18 H42 L24 46 Z M36 52 L46 36 H50 L40 52 Z" fill="#ffffff" fill-opacity="0.3"/>
  <path d="M2.5 0 V64 M61.5 0 V64" stroke="${INK}" stroke-width="5"/><path d="M6.5 0 V64 M57.5 0 V64" stroke="#a8efff" stroke-width="3" stroke-opacity="0.9"/>`;

const glassEnd = `<rect x="1.5" y="1.5" width="73" height="19" rx="5" fill="${GOLD}" stroke="${INK}" stroke-width="3"/><rect x="5" y="5" width="66" height="4" rx="2" fill="${GOLD_LIGHT}"/>${gem(true, 38, 11, 16, 14)}`;

mkdirSync(OUT, { recursive: true });
const bodies = { lift: lift(false), 'lift-on': lift(true), socket: socket(false), 'socket-on': socket(true), glass, 'glass-end': glassEnd, glow: '<circle cx="80" cy="80" r="78" fill="url(#glow)"/>' };
for (const [name, { w, h }] of Object.entries(RAY_LIFT_ART)) {
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${DEFS}${bodies[name]}</svg>`)).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
}
console.log(`Ray lifts: ${Object.keys(bodies).length} pictures`);
