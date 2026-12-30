// Cuts the monster chest from the owner's two sheets (data/adventure/mimic.js, MIMIC_ART) into an enemy atlas,
// public/assets/adventure/enemies/mimic.png and .json. Each drawing is taken whole, by its shape, brought to one size, and laid
// with the chest's middle in the middle and its feet on the enemy's feet line. The sheets are only read.
// Run: node tools/adventure-mimic-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENEMIES, enemyLayout, enemyPath } from '../src/data/adventure/enemies.js';
import { MIMIC_ART } from '../src/data/adventure/mimic.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', enemyPath('mimic'));
const SOLID = 40; // alpha: at least this opaque is part of a drawing
const EDGE = 2; // px of a drawing's own soft edge, kept round it
const ABOVE_FEET = 60; // px over its feet, where the chest itself surely is
const COLUMNS = 6;
const { crop, feet, scale } = ENEMIES.mimic;
const { frameW: w, frameH: h } = enemyLayout('mimic');
mkdirSync(dirname(OUT), { recursive: true });

const sheets = await Promise.all(MIMIC_ART.sheets.map(async ({ file, scale: size }) => {
  const { data, info } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, W: info.width, H: info.height, size };
}));

// The drawing that has this pixel, as a set of pixels.
function shapeAt({ data, W, H }, start) {
  if (data[start * 4 + 3] < SOLID) throw new Error(`Nothing drawn at ${start % W}, ${Math.floor(start / W)}`);
  const shape = new Set([start]);
  for (const p of shape) { // it grows as its neighbours are found
    const x = p % W;
    for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < W * H && data[n * 4 + 3] >= SOLID) shape.add(n);
  }
  return shape;
}

async function cut(name, { sheet, x, feet: foot }) {
  const from = sheets[sheet], { data, W, H, size } = from;
  const cw = Math.round(crop.w / size), ch = Math.round(crop.h / size);
  const left = Math.round(x - cw / 2), top = Math.round(foot - feet / size);
  const shape = shapeAt(from, (foot - ABOVE_FEET) * W + x);
  const picture = Buffer.alloc(cw * ch * 4);
  for (const p of shape) {
    for (let dy = -EDGE; dy <= EDGE; dy++) {
      for (let dx = -EDGE; dx <= EDGE; dx++) {
        const px = (p % W) + dx, py = Math.floor(p / W) + dy, q = py * W + px;
        if (px < 0 || py < 0 || px >= W || py >= H || (!shape.has(q) && data[q * 4 + 3] >= SOLID)) continue; // another drawing's
        if (px < left || py < top || px >= left + cw || py >= top + ch) throw new Error(`${name} doesn't fit its picture`);
        data.copy(picture, ((py - top) * cw + px - left) * 4, q * 4, q * 4 + 4);
      }
    }
  }
  return sharp(picture, { raw: { width: cw, height: ch, channels: 4 } }).resize(w, h, { fit: 'fill' }).png().toBuffer();
}

const frames = Object.entries(MIMIC_ART.frames).flatMap(([anim, list]) => list.map((from, i) => ({ name: `${anim}-${i}`, from })));
const size = { w: w * COLUMNS, h: h * Math.ceil(frames.length / COLUMNS) };
const atlas = { frames: {}, meta: { image: 'mimic.png', size, scale: '1' } };
const placed = [];
for (const [i, { name, from }] of frames.entries()) {
  const x = (i % COLUMNS) * w, y = Math.floor(i / COLUMNS) * h;
  atlas.frames[name] = { frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } };
  placed.push({ input: await cut(name, from), left: x, top: y });
}
await sharp({ create: { width: size.w, height: size.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(placed).png({ compressionLevel: 9 }).toFile(`${OUT}.png`);
writeFileSync(`${OUT}.json`, JSON.stringify(atlas));
console.log(`The monster chest: ${frames.length} frames of ${w} x ${h} px, scale ${scale}`);
