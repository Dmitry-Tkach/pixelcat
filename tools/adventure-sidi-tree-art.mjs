// Prepares the owner's drawing of the dead tree Sidi fells (data/adventure/sidi.js SIDI_TREE_ART)
// into the Wood world's art: the haze round it cleared, its almost-solid pixels made solid, trimmed,
// and centred on its trunk (not on its branch stubs, which stick out more on one side), so the
// game turns it about the trunk's middle. Saved at the height it's shown at.
// Run: node tools/adventure-sidi-tree-art.mjs [folder for a review picture] (part of npm run assets).
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIDI_TREE_ART } from '../src/data/adventure/sidi.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = join(ROOT, SIDI_TREE_ART.sheet);
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'wood');
const REVIEW = process.argv[2];
const SOLID = 240, HAZE = 16; // alpha: at SOLID or more made solid; below HAZE, cleared
const INK = 128; // alpha that counts as drawn, when measuring
const PAD = 2; // clear px kept round it, in the drawing's pixels

if (!existsSync(SHEET)) {
  console.log(`No falling tree drawing (${SIDI_TREE_ART.sheet}): the game draws its stand-in`);
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
const { data, info } = await sharp(SHEET).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
for (let i = 3; i < data.length; i += 4) {
  if (data[i] >= SOLID) data[i] = 255;
  else if (data[i] < HAZE) data[i] = 0;
}
const drawn = (x, y) => data[(y * W + x) * 4 + 3] >= INK;
let top = H, bottom = 0, left = W, right = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!drawn(x, y)) continue;
  top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x);
}
// The trunk's middle: the middle of each row's drawn run, the most common across its height (the
// rows with a stub or moss sticking out are few).
const middles = new Map();
for (let y = top; y <= bottom; y++) {
  let a = -1, z = -1;
  for (let x = left; x <= right; x++) if (drawn(x, y)) { if (a < 0) a = x; z = x; }
  if (a < 0) continue;
  const m = Math.round((a + z) / 2);
  middles.set(m, (middles.get(m) ?? 0) + 1);
}
// The most common middle, smoothed over its neighbours (a pixel either way).
let middle = left, best = -1;
for (const m of middles.keys()) {
  const score = (middles.get(m - 1) ?? 0) + middles.get(m) + (middles.get(m + 1) ?? 0);
  if (score > best) { best = score; middle = m; }
}
const half = Math.max(middle - left, right - middle) + PAD;
const tall = bottom - top + 1 + PAD;
const crop = Buffer.alloc(half * 2 * tall * 4);
for (let y = 0; y < tall; y++) {
  const sy = top - PAD + y;
  if (sy < 0 || sy > bottom) continue;
  for (let x = 0; x < half * 2; x++) {
    const sx = middle - half + x;
    if (sx < 0 || sx >= W) continue;
    data.copy(crop, (y * half * 2 + x) * 4, (sy * W + sx) * 4, (sy * W + sx) * 4 + 4);
  }
}
const scale = SIDI_TREE_ART.height / tall;
const w = Math.round(half * 2 * scale);
const file = join(OUT, `${SIDI_TREE_ART.name}.png`);
await sharp(crop, { raw: { width: half * 2, height: tall, channels: 4 } })
  .resize(w, SIDI_TREE_ART.height, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(file);
console.log(`Falling tree: ${w} x ${SIDI_TREE_ART.height} px, its trunk about ${Math.round(measureTrunk() * scale)} px thick`);

// The trunk's usual thickness (px, in the drawing): the most common run width.
function measureTrunk() {
  const widths = new Map();
  for (let y = top; y <= bottom; y++) {
    let a = -1, z = -1;
    for (let x = left; x <= right; x++) if (drawn(x, y)) { if (a < 0) a = x; z = x; }
    if (a >= 0) widths.set(z - a + 1, (widths.get(z - a + 1) ?? 0) + 1);
  }
  return [...widths.entries()].sort((p, q) => q[1] - p[1])[0][0];
}

if (REVIEW) {
  mkdirSync(REVIEW, { recursive: true });
  const pic = await sharp(file).toBuffer();
  await sharp({ create: { width: w + 40, height: SIDI_TREE_ART.height + 40, channels: 4, background: '#7fb8d8' } })
    .composite([{ input: pic, left: 20, top: 20 }]).png().toFile(join(REVIEW, 'sidi-tree.png'));
  console.log(`Review picture: ${join(REVIEW, 'sidi-tree.png')}`);
}
