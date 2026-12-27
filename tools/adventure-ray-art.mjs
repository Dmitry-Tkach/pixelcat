// Cuts the crystal ray puzzle's pictures from the owner's two sheets, as data/adventure/rays.js (RAY_ART)
// lists them, each at the size it's shown in the game: public/assets/adventure/caves/ray/<name>.png.
// Only the drawing itself is kept: its biggest joined piece and the soft pixels at its edge, without the
// faint haze and stray specks round it. The owner's sheets are only read.
// Run: node tools/adventure-ray-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAY_ART } from '../src/data/adventure/rays.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', RAY_ART.path);
const SOLID = 128; // a pixel at least this solid (alpha) is part of the drawing; fainter, only beside one

// Clears every pixel but the biggest joined run of solid ones and those touching it.
function onlyDrawing(data, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  let best = { id: -1, count: 0 };
  for (let i = 0, id = 0; i < w * h; i++) {
    if (label[i] >= 0 || data[i * 4 + 3] < SOLID) continue;
    const stack = [i];
    label[i] = id;
    let count = 0;
    while (stack.length) {
      const p = stack.pop(), x = p % w;
      count += 1;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q >= 0 && q < w * h && label[q] < 0 && data[q * 4 + 3] >= SOLID) { label[q] = id; stack.push(q); }
      }
    }
    if (count > best.count) best = { id, count };
    id += 1;
  }
  const mine = (x, y) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === best.id;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mine(x, y) && !mine(x - 1, y) && !mine(x + 1, y) && !mine(x, y - 1) && !mine(x, y + 1)) data[(y * w + x) * 4 + 3] = 0;
    }
  }
}

mkdirSync(OUT, { recursive: true });
for (const [name, { sheet, box: [left, top, width, height], scale }] of Object.entries(RAY_ART.parts)) {
  const { data } = await sharp(join(ROOT, RAY_ART.sheets, `${sheet}.png`)).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  onlyDrawing(data, width, height);
  await sharp(data, { raw: { width, height, channels: 4 } }).resize(Math.round(width * scale), Math.round(height * scale), { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
}
console.log(`The ray puzzle: ${Object.keys(RAY_ART.parts).length} pictures`);
