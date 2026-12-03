// Cuts Rocco the Rat King's drawn heads (images/sprites/rocco/emotions.png, the owner's ChatGPT sheet:
// 21 heads, hat on, in 4 rows: talking, laughing, angry, surprised) into ROCCO_HEADS_PATH, for his
// feelings: his puppet body stays, and his puppet head is swapped for these, frame by frame (the
// owner's choice, 2026-12-03; his puppet head, which blinks, stays while he's quiet).
//
// - the sheet's painted dark background is cleared by a flood from its border over smooth colour,
//   stopped by his dark outline;
// - each head's place on him is found by matching it to the assembled Rocco on simple-parts.png (slid
//   over his head, turned and sized), so every frame sits where his head is, and the frames don't jump;
// - writes rocco-heads.json: each head's size and its place on him (from his feet's middle, up
//   negative), copied into src/data/adventure/roccoHeads.js (a test keeps them in step).
// Run: node tools/cut-rocco-heads.mjs (about a minute).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { readSheet, savePiece } from './puppetSheet.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = 'images/sprites/rocco';
const OUT = join(ROOT, 'public/assets/adventure/story/rocco-heads');

// The rows, top to bottom, and how many heads each has (left to right).
const ROWS = [['talk', 6], ['laugh', 5], ['angry', 5], ['surprised', 5]];
// The background flood: a step to a pixel this different (summed over r, g, b) or this dark (r+g+b)
// is his outline, not background.
const BG = { near: 24, dark: 60 };
// Where his head is on the simple sheet's assembled Rocco (simple-parts.png), the same as
// cut-rocco-rig.mjs; and where a head's middle is looked for there (shares of his box), and the turns
// (degrees) and sizes tried (these heads are drawn smaller: about 0.6 of his size).
const ASSEMBLED = [1234, 513], FEET_X = 1280;
const ZONE = [0.25, 0.05, 0.85, 0.4];
const TURNS = [-8, -4, 0, 4, 8];
const SIZES = [1.45, 1.55, 1.65, 1.75, 1.85];

const main = await readSheet(join(ROOT, SHEETS, 'simple-parts.png'));
const { whole, feet } = main.assembled(...ASSEMBLED, FEET_X);
const heads = await readSheet(await withoutBackground(join(ROOT, SHEETS, 'emotions.png')));

// The heads in reading order: rows by their middles' height, each left to right.
const found = [...heads.found].sort((a, b) => a.cy - b.cy);
const want = ROWS.reduce((n, [, k]) => n + k, 0);
if (found.length !== want) throw new Error(`emotions.png: ${found.length} heads found, ${want} expected`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const manifest = { sheet: `${SHEETS}/emotions.png`, rows: Object.fromEntries(ROWS), heads: {} };
let at = 0;
for (const [row, count] of ROWS) {
  const inRow = found.slice(at, at + count).sort((a, b) => a.cx - b.cx);
  at += count;
  for (const [i, blob] of inRow.entries()) {
    const name = `head-${row}-${i}`;
    const piece = heads.cut(heads.take(blob.cx, blob.cy, name));
    await savePiece(piece, join(OUT, `${name}.png`));
    const place = main.match(piece, whole, ZONE, { turns: TURNS, sizes: SIZES });
    manifest.heads[name] = {
      w: piece.w, h: piece.h,
      x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
      turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
    };
    console.log(name.padEnd(18), JSON.stringify(manifest.heads[name]));
  }
}
writeFileSync(join(OUT, 'rocco-heads.json'), JSON.stringify(manifest, null, 2));

// The sheet with its painted background made see-through (a PNG in memory).
async function withoutBackground(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, bg = new Uint8Array(W * H), todo = [];
  for (let x = 0; x < W; x++) todo.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) todo.push(y * W, y * W + W - 1);
  for (const k of todo) bg[k] = 1;
  while (todo.length) {
    const k = todo.pop(), x = k % W, y = (k - x) / W, i = k * 4;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (bg[j]) continue;
      const d = Math.abs(data[j * 4] - data[i]) + Math.abs(data[j * 4 + 1] - data[i + 1]) + Math.abs(data[j * 4 + 2] - data[i + 2]);
      if (d > BG.near || data[j * 4] + data[j * 4 + 1] + data[j * 4 + 2] < BG.dark) continue;
      bg[j] = 1;
      todo.push(j);
    }
  }
  for (let k = 0; k < W * H; k++) if (bg[k]) data[k * 4 + 3] = 0;
  return sharp(data, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
}
