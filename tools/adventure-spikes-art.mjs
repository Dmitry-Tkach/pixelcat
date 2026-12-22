// Draws the adventure's spikes in code (the owner's wish, 2026-11-29: tall, sharp and grey, for every
// world, low enough to jump over): steel spikes on a riveted base plate, lit from the left, with a thin,
// soft outline (never a bold black one). Three pictures, each one tile wide, so a row of them joins into
// one plate with no seam; they differ in their spikes, so a row isn't one picture copied
// (data/adventure/spikes.js picks one for each cell).
// They're drawn into the Wood world's folder; the other worlds borrow them (adventureArtWorld).
// Run: node tools/adventure-spikes-art.mjs [folder for a review picture] (part of npm run assets).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEEL_SPIKES } from '../src/data/adventure/spikes.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'wood');
const REVIEW = process.argv[2];

// The picture: one tile wide (W) and H tall, its base plate's height (plate) and its rivets' size.
const W = 64, H = 64, PLATE = 9, RIVET = 1.6;
// Drawn this many times bigger, then shrunk to its size, for smooth edges.
const OVERSAMPLE = 4;
// The steel: the lit face, the shaded face, the edge's glint, the plate, and the outline (thin and
// soft: dark slate, part see-through, about a pixel wide).
const STEEL = { lit: ['#e4e8ee', '#a9b1bd'], shade: ['#8c95a3', '#5b6372'], glint: '#ffffff', plate: ['#7d8592', '#4b525e'], rivet: '#c9ced6' };
const OUTLINE = { colour: '#2b2f38', opacity: 0.75, width: 1.2 };

// Each picture's spikes: where each one's middle is across the tile (px) and its height over the plate
// (px), its base's width (px). The tallest reach near the picture's top; the outer ones sit inside the
// tile, so neighbours' spikes never touch.
const SPIKES = [
  [{ x: 12, h: 46, w: 17 }, { x: 32, h: 53, w: 19 }, { x: 52, h: 46, w: 17 }],
  [{ x: 10, h: 40, w: 14 }, { x: 25, h: 52, w: 16 }, { x: 40, h: 49, w: 16 }, { x: 54, h: 41, w: 14 }],
  [{ x: 14, h: 52, w: 19 }, { x: 34, h: 44, w: 17 }, { x: 51, h: 53, w: 18 }],
];

// One spike: its lit left face and shaded right face (a long thin triangle, split down its middle),
// a glint along its lit edge, its outline round it.
function spike({ x, h, w }, i, n) {
  const base = H - PLATE, tip = base - h, left = x - w / 2, right = x + w / 2;
  const id = `${n}-${i}`;
  return `
    <linearGradient id="lit${id}" x1="0" y1="${tip}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${STEEL.lit[0]}"/><stop offset="1" stop-color="${STEEL.lit[1]}"/></linearGradient>
    <linearGradient id="shade${id}" x1="0" y1="${tip}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${STEEL.shade[0]}"/><stop offset="1" stop-color="${STEEL.shade[1]}"/></linearGradient>
    <polygon points="${left},${base + 1} ${x},${tip} ${x},${base + 1}" fill="url(#lit${id})"/>
    <polygon points="${x},${tip} ${right},${base + 1} ${x},${base + 1}" fill="url(#shade${id})"/>
    <line x1="${x - 0.6}" y1="${tip + 3}" x2="${left + 2.2}" y2="${base - 1}" stroke="${STEEL.glint}" stroke-opacity="0.7" stroke-width="0.9" stroke-linecap="round"/>
    <polygon points="${left},${base + 1} ${x},${tip} ${right},${base + 1}" fill="none" stroke="${OUTLINE.colour}" stroke-opacity="${OUTLINE.opacity}" stroke-width="${OUTLINE.width}" stroke-linejoin="round"/>`;
}

// The base plate along the tile's foot, flush with both edges (so neighbours' plates join), its rivets
// at the same places in every picture. Its outline only along its top: its ends meet the next plate.
function plate() {
  const top = H - PLATE;
  const rivets = [8, 24, 40, 56].map((x) => `<circle cx="${x}" cy="${top + PLATE / 2}" r="${RIVET}" fill="${STEEL.rivet}" stroke="${OUTLINE.colour}" stroke-opacity="0.5" stroke-width="0.6"/>`).join('');
  return `
    <linearGradient id="plate" x1="0" y1="${top}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${STEEL.plate[0]}"/><stop offset="1" stop-color="${STEEL.plate[1]}"/></linearGradient>
    <rect x="0" y="${top}" width="${W}" height="${PLATE}" fill="url(#plate)"/>
    <line x1="0" y1="${top + 0.6}" x2="${W}" y2="${top + 0.6}" stroke="${OUTLINE.colour}" stroke-opacity="${OUTLINE.opacity}" stroke-width="${OUTLINE.width}"/>
    <line x1="0" y1="${H - 0.6}" x2="${W}" y2="${H - 0.6}" stroke="${OUTLINE.colour}" stroke-opacity="${OUTLINE.opacity}" stroke-width="${OUTLINE.width}"/>
    ${rivets}`;
}

const svg = (spikes, n) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W * OVERSAMPLE}" height="${H * OVERSAMPLE}" viewBox="0 0 ${W} ${H}">
  ${spikes.map((s, i) => spike(s, i, n)).join('')}
  ${plate()}
</svg>`;

mkdirSync(OUT, { recursive: true });
const files = [];
for (const [i, name] of STEEL_SPIKES.pictures.entries()) {
  const big = await sharp(Buffer.from(svg(SPIKES[i], i))).png().toBuffer();
  const file = join(OUT, `${name}.png`);
  await sharp(big).resize(W, H, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(file);
  files.push(file);
}
console.log(`Spikes: ${files.length} pictures, ${W} x ${H}`);

// A review picture: a row of them, as in a pit, on the game's sky colour, twice its size.
if (REVIEW) {
  mkdirSync(REVIEW, { recursive: true });
  const order = [0, 1, 2, 1, 0, 2, 2, 0];
  const row = await sharp({ create: { width: W * order.length, height: H, channels: 4, background: '#f2c890' } })
    .composite(order.map((i, k) => ({ input: files[i], left: k * W, top: 0 }))).png().toBuffer();
  await sharp(row).resize(W * order.length * 2, H * 2, { kernel: 'nearest' }).toFile(join(REVIEW, 'spikes.png'));
}
