// Cuts the Crystal Cavern's bat-dragon, one of the flying enemies, from the owner's sheet (data/adventure/birds.js, BAT_SHEET):
// public/assets/adventure/caves/bat-<frame>.png, at the size it's shown. A wing may reach past its place on the sheet, so each
// drawing is taken whole, by its shape, and laid with the bat's own middle in the middle of the picture. The sheet is only read.
// Run: node tools/adventure-bat-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BAT_SHEET, PTERO_FRAMES } from '../src/data/adventure/birds.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'caves');
const { file, prefix, cell, scale, middles } = BAT_SHEET;
const SOLID = 40; // alpha: at least this opaque is part of a drawing
const SMALL = 1000; // px: a shape smaller than this is a speck
const EDGE = 2; // px of a drawing's own soft edge, kept round it
mkdirSync(OUT, { recursive: true });

const { data, info: { width: W, height: H } } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const seen = new Uint8Array(W * H);
const shapes = [];
for (let i = 0; i < W * H; i++) {
  if (seen[i] || data[i * 4 + 3] < SOLID) continue;
  const shape = [i];
  seen[i] = 1;
  for (let k = 0; k < shape.length; k++) { // it grows as its neighbours are found
    const p = shape[k], x = p % W;
    for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
      if (n >= 0 && n < W * H && !seen[n] && data[n * 4 + 3] >= SOLID) { seen[n] = 1; shape.push(n); }
    }
  }
  if (shape.length >= SMALL) shapes.push(new Set(shape));
}

const size = Math.round(cell / scale);
for (const name of Object.keys(PTERO_FRAMES)) {
  const [mx, my] = middles[name];
  const shape = shapes.find((s) => s.has(my * W + mx));
  if (!shape) throw new Error(`No drawing at ${name}'s middle`);
  const [left, top] = [mx - size / 2, my - size / 2].map(Math.round);
  const picture = Buffer.alloc(size * size * 4);
  for (const p of shape) {
    for (let dy = -EDGE; dy <= EDGE; dy++) {
      for (let dx = -EDGE; dx <= EDGE; dx++) {
        const x = (p % W) + dx, y = Math.floor(p / W) + dy, q = y * W + x;
        if (x < 0 || y < 0 || x >= W || y >= H || (!shape.has(q) && data[q * 4 + 3] >= SOLID)) continue; // another drawing's
        if (x < left || y < top || x >= left + size || y >= top + size) throw new Error(`${name} doesn't fit its picture`);
        data.copy(picture, ((y - top) * size + x - left) * 4, q * 4, q * 4 + 4);
      }
    }
  }
  await sharp(picture, { raw: { width: size, height: size, channels: 4 } }).resize(cell, cell).png({ compressionLevel: 9 }).toFile(join(OUT, `${prefix}-${name}.png`));
}
console.log(`The bat-dragon: ${Object.keys(PTERO_FRAMES).length} frames, ${cell} px square`);
