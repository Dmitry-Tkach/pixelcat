// Draws the practice knight's puppet as a picture, to check it without a browser: his rest pose
// (data/adventure/knight.js) beside the assembled knight the owner's sheet shows, at the same size; or,
// with KNIGHT_OVERLAY=1, his pose drawn over the sheet's knight, half see-through, to compare every
// part's place. With KNIGHT_TIME=<seconds> it draws his idle at that moment instead of his rest pose.
// KNIGHT_FRAMES=<n> draws n moments of one idle loop side by side, to see it move. KNIGHT_STRENGTH=<k>
// makes every move k times bigger, to check no joint opens a gap when he moves more.
// Run: node tools/knight-render.mjs out.png
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KNIGHT_PATH } from '../src/data/adventure/knight.js';
import { knightPose, KNIGHT_IDLE } from '../src/systems/adventure/knightRig.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] ?? 'knight.png';
const DIR = join(ROOT, 'public', KNIGHT_PATH);
const manifest = JSON.parse(readFileSync(join(DIR, 'knight.json'), 'utf8'));
const overlay = process.env.KNIGHT_OVERLAY === '1';
const frames = Number(process.env.KNIGHT_FRAMES ?? 0);
const at = process.env.KNIGHT_TIME;
const showJoints = process.env.KNIGHT_JOINTS === '1';
const poseName = process.env.KNIGHT_POSE ?? 'stand'; // KNIGHT_POSE=ready: his fighter's stance
const strength = Number(process.env.KNIGHT_STRENGTH ?? 1);
if (strength !== 1) {
  const grow = (o) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'object') grow(v); else if (['bob', 'turn', 'skew'].includes(k)) o[k] = v * strength; };
  grow(KNIGHT_IDLE);
}

const CELL = { w: 820, h: 900 }, FEET = { x: 480, y: 860 }; // room on the left for a reaching arm

// One picture of the knight at a moment (or at rest): every part, turned and sized, about its middle.
async function drawKnight(t, background) {
  const pose = knightPose(t, poseName);
  const layers = [];
  for (const p of pose.parts) {
    const file = join(DIR, `${p.part}.png`);
    // Turned, sized and bent by its transform (an affine map keeps the picture's middle in the middle
    // of what it makes).
    const [a, b, c, d] = p.m;
    let img = await sharp(file).affine([[a, c], [b, d]], { background: { r: 0, g: 0, b: 0, alpha: 0 }, interpolator: 'bicubic' }).png().toBuffer();
    if (p.shade < 1) img = await sharp(img).modulate({ brightness: p.shade }).png().toBuffer();
    const meta = await sharp(img).metadata();
    layers.push(clip(img, meta, Math.round(FEET.x + p.x - meta.width / 2), Math.round(FEET.y + p.y - meta.height / 2)));
  }
  if (showJoints) for (const j of pose.joints) {
    const svg = `<svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="#ff3b3b" stroke="#fff" stroke-width="2"/></svg>`;
    layers.push({ input: Buffer.from(svg), left: Math.round(FEET.x + j.x - 7), top: Math.round(FEET.y + j.y - 7) });
  }
  const base = background ?? { create: { width: CELL.w, height: CELL.h, channels: 4, background: '#8d8d8d' } };
  return sharp(base).composite((await Promise.all(layers)).filter(Boolean)).png().toBuffer();
}

// A piece cut to fit the cell (sharp needs every piece inside the canvas).
async function clip(img, meta, left, top) {
  const x0 = Math.max(0, -left), y0 = Math.max(0, -top);
  const w = Math.min(meta.width - x0, CELL.w - left - x0), h = Math.min(meta.height - y0, CELL.h - top - y0);
  if (w <= 0 || h <= 0) return null;
  const input = x0 || y0 || w < meta.width || h < meta.height ? await sharp(img).extract({ left: x0, top: y0, width: w, height: h }).toBuffer() : img;
  return { input, left: left + x0, top: top + y0 };
}

// The sheet's assembled knight, in a cell, his feet on FEET.
async function assembled(opacity = 1) {
  const sheet = join(ROOT, manifest.sheet);
  const { x0, y0, w, h, feetX } = manifest.assembled;
  let img = await sharp(sheet).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
  if (opacity < 1) img = await sharp(img).ensureAlpha(opacity).composite([{ input: Buffer.from([255, 255, 255, Math.round(255 * opacity)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();
  return sharp({ create: { width: CELL.w, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite([{ input: img, left: Math.round(FEET.x - (feetX - x0)), top: FEET.y - h }]).png().toBuffer();
}

let result;
if (frames) {
  const cells = await Promise.all(Array.from({ length: frames }, (_, i) => drawKnight((i / frames) * KNIGHT_IDLE.seconds)));
  result = sharp({ create: { width: CELL.w * frames, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite(cells.map((input, i) => ({ input, left: i * CELL.w, top: 0 })));
} else if (overlay) {
  const knight = await drawKnight(at === undefined ? null : Number(at));
  const faded = await sharp(knight).ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, 140]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();
  result = sharp(await assembled()).composite([{ input: faded }]);
} else {
  const [knight, sheet] = await Promise.all([drawKnight(at === undefined ? null : Number(at)), assembled()]);
  result = sharp({ create: { width: CELL.w * 2, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite([{ input: knight, left: 0, top: 0 }, { input: sheet, left: CELL.w, top: 0 }]);
}
await result.png().toFile(out);
console.log(out);
