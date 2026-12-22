// Cuts the owner's angry flower sheet (images/sprites/angry-flower/angry-flower-sprite.png) into its
// 8 frames for the game (data/adventure/traps.js, flower). The sheet is 2 rows of 4: the top row is
// the closed bud breathing, the bottom row the bud opening into a mouth, biting and closing.
// Every frame is saved on one canvas size, its ground (the stones' bottom) on the canvas's bottom
// and its stem in the middle, so the frames swap without the plant moving. All at one scale: the
// first frame's height is the flower's `budHeight` (as shown in the game).
// It prints each frame's top (px above its feet, as shown), to copy into traps.js `tops`.
// Run: node tools/adventure-flower-art.mjs [folder for a review picture] (part of npm run assets).
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRAPS } from '../src/data/adventure/traps.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = join(ROOT, 'images', 'sprites', 'angry-flower', 'angry-flower-sprite.png');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'wood');
const REVIEW = process.argv[2];
const ROWS = 2, COLS = 4;
// ChatGPT's "solid" pixels are a little see-through (alpha about 250): at SOLID or more, they're
// made fully solid. Below HAZE, a faint haze round the drawing, cleared.
const SOLID = 240, HAZE = 16;
const INK = 128; // alpha that counts as drawn, when measuring
const GROUND_ROWS = 12; // the bottom rows that find the stem's middle (the grass and stones under it)
const PAD = 4; // clear px round the canvas, in the sheet's pixels

if (!existsSync(SHEET)) {
  console.log('No angry flower sheet (images/sprites/angry-flower/angry-flower-sprite.png): the flower has no pictures yet');
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
const { frames, budHeight } = TRAPS.wood.flower;
const { data, info } = await sharp(SHEET).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
for (let i = 3; i < data.length; i += 4) {
  if (data[i] >= SOLID) data[i] = 255;
  else if (data[i] < HAZE) data[i] = 0;
}
const alpha = (x, y) => data[(y * W + x) * 4 + 3];

// The drawn runs along one direction: the frames' columns, or rows, split by the clear gaps.
function runs(length, drawn) {
  const found = [];
  let start = -1;
  for (let i = 0; i <= length; i++) {
    const on = i < length && drawn(i);
    if (on && start < 0) start = i;
    if (!on && start >= 0) { found.push([start, i - 1]); start = -1; }
  }
  return found;
}
const rowRuns = runs(H, (y) => { for (let x = 0; x < W; x++) if (alpha(x, y) >= INK) return true; return false; });
const colRuns = runs(W, (x) => { for (let y = 0; y < H; y++) if (alpha(x, y) >= INK) return true; return false; });
if (rowRuns.length !== ROWS || colRuns.length !== COLS) {
  throw new Error(`The flower sheet should be ${ROWS} rows of ${COLS}: found ${rowRuns.length} rows and ${colRuns.length} columns`);
}

// Each frame: its drawing's box, its ground (lowest drawn row) and its stem's middle (the middle of
// what's drawn in its bottom rows).
const cells = [];
for (const [y0, y1] of rowRuns) {
  for (const [x0, x1] of colRuns) {
    let top = H, bottom = 0, left = W, right = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (alpha(x, y) < INK) continue;
      top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x);
    }
    let sum = 0, n = 0;
    for (let y = bottom - GROUND_ROWS; y <= bottom; y++) for (let x = left; x <= right; x++) if (alpha(x, y) >= INK) { sum += x; n++; }
    cells.push({ top, bottom, left, right, middle: Math.round(sum / n) });
  }
}

// One canvas for all: as wide each side of the stem as the widest frame, as tall as the tallest.
const half = Math.max(...cells.map((c) => Math.max(c.middle - c.left, c.right - c.middle))) + PAD;
const tall = Math.max(...cells.map((c) => c.bottom - c.top)) + PAD + 1;
const scale = budHeight / (cells[0].bottom - cells[0].top + 1);
const shownW = Math.round(half * 2 * scale), shownH = Math.round(tall * scale);
const tops = [];
for (const [i, c] of cells.entries()) {
  const canvas = Buffer.alloc(half * 2 * tall * 4);
  for (let y = 0; y < tall; y++) {
    const sy = c.bottom - (tall - 1) + y;
    for (let x = 0; x < half * 2; x++) {
      const sx = c.middle - half + x;
      if (sx < 0 || sx >= W || sy < 0 || sy >= H || sx < c.left - PAD || sx > c.right + PAD || sy < c.top - PAD) continue;
      data.copy(canvas, (y * half * 2 + x) * 4, (sy * W + sx) * 4, (sy * W + sx) * 4 + 4);
    }
  }
  // Scaled only once, from the sheet's own pixels, to the size it's shown at.
  await sharp(canvas, { raw: { width: half * 2, height: tall, channels: 4 } })
    .resize(shownW, shownH, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(join(OUT, `${frames[i]}.png`));
  tops.push(Math.round((c.bottom - c.top + 1) * scale));
}
console.log(`Angry flower: ${frames.length} frames, ${shownW} x ${shownH} px`);
console.log(`  traps.js flower: size: { w: ${shownW}, h: ${shownH} }, tops: [${tops.join(', ')}]`);

if (REVIEW) {
  mkdirSync(REVIEW, { recursive: true });
  const gap = 10;
  const comps = await Promise.all(frames.map(async (name, i) => ({
    input: await sharp(join(OUT, `${name}.png`)).toBuffer(), left: gap + (i % COLS) * (shownW + gap), top: gap + Math.floor(i / COLS) * (shownH + gap),
  })));
  await sharp({ create: { width: gap + COLS * (shownW + gap), height: gap + ROWS * (shownH + gap), channels: 4, background: '#7fb8d8' } })
    .composite(comps).png().toFile(join(REVIEW, 'flower.png'));
  console.log(`Review picture: ${join(REVIEW, 'flower.png')}`);
}
