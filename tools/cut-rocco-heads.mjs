// Cuts Rocco the Rat King's drawn heads (images/sprites/rocco/emotions.png, the owner's ChatGPT sheet:
// 21 heads, hat on, in 4 rows: talking, laughing, angry, surprised) into ROCCO_HEADS_PATH, for his
// feelings: his puppet body stays, and his puppet head is swapped for these, frame by frame (the
// owner's choice, 2026-12-03; his puppet head, which blinks, stays while he's quiet).
//
// - the sheet's painted dark background is cleared by a flood from its border over smooth colour,
//   stopped by his dark outline;
// - each head's place on him is found by matching it to the assembled Rocco on simple-parts.png (slid
//   over his head, turned and sized), so every frame sits where his head is, and the frames don't jump;
// - each head's short neck is made long, so it goes on down inside his collar and its bottom outline
//   never shows (the owner, 2026-12-03: "I can see the neck outline when Rocco is speaking");
// - writes rocco-heads.json: each head's size and its place on him (from his feet's middle, up
//   negative), copied into src/data/adventure/roccoHeads.js (a test keeps them in step).
// Run: node tools/cut-rocco-heads.mjs (matching takes about 5 minutes; the last run's places are kept
// unless a head's size changed, or ROCCO_MATCH=1).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
// The neck made long (extendNeck): which columns are its bottom (within `bottom` px of the picture's
// bottom), how thick its outline is, how far above that its fur is taken from, how far it grows (px,
// as drawn), and where across the picture its lowest point is looked for (shares of its width); for its
// front outline (taken away): how far out a row's end may jump before it's his jaw (px), and how dark
// an outline pixel is (r+g+b).
const NECK = { bottom: 18, outline: 6, above: 3, grow: 70, from: 0.2, to: 0.58, jaw: 12, darkLine: 240 };
const MATCH = process.env.ROCCO_MATCH === '1';

const main = await readSheet(join(ROOT, SHEETS, 'simple-parts.png'));
const { whole, feet } = main.assembled(...ASSEMBLED, FEET_X);
const heads = await readSheet(await withoutBackground(join(ROOT, SHEETS, 'emotions.png')));

// The heads in reading order: rows by their middles' height, each left to right.
const found = [...heads.found].sort((a, b) => a.cy - b.cy);
const want = ROWS.reduce((n, [, k]) => n + k, 0);
if (found.length !== want) throw new Error(`emotions.png: ${found.length} heads found, ${want} expected`);

const MANIFEST = join(OUT, 'rocco-heads.json');
const keep = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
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
    const old = keep?.heads?.[name];
    if (!MATCH && old && old.w === piece.w && old.h === piece.h) manifest.heads[name] = old;
    else {
      const place = main.match(piece, whole, ZONE, { turns: TURNS, sizes: SIZES });
      manifest.heads[name] = {
        w: piece.w, h: piece.h,
        x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
        turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
      };
    }
    await savePiece(extendNeck(piece), join(OUT, `${name}.png`));
    console.log(name.padEnd(18), JSON.stringify(manifest.heads[name]));
  }
}
writeFileSync(join(OUT, 'rocco-heads.json'), JSON.stringify(manifest, null, 2));

// A head with its short neck made long: the neck's rounded bottom (the run of columns round its lowest
// point that come within NECK.bottom px of the picture's bottom) carried on down NECK.grow px, each column with its own
// fur from just above the bottom's outline (its sides' outline carries on too, as a neck's sides), so
// it goes on down inside his collar and its bottom outline never shows. As much empty room is added on
// top, so the picture's middle, where it was matched to him, stays where it was.
function extendNeck(piece) {
  const { px, w, h } = piece, grow = NECK.grow, H = h + 2 * grow;
  const out = Buffer.alloc(w * H * 4);
  for (let y = 0; y < h; y++) px.copy(out, ((y + grow) * w) * 4, y * w * 4, (y + 1) * w * 4);
  // Each column's lowest solid pixel; the neck is the run of columns, round the lowest of all, that
  // all come that near the bottom (an open jaw beside it, near the bottom too, is not the neck).
  const bottoms = Array.from({ length: w }, (_, x) => {
    for (let y = h - 1; y >= 0; y--) if (px[(y * w + x) * 4 + 3] >= 128) return y;
    return -1;
  });
  // (Looked for under the back of his head: his neck is left of the middle, an open jaw right of it and
  // sometimes lower.)
  const [a, b] = [Math.round(w * NECK.from), Math.round(w * NECK.to)];
  const deepest = bottoms.indexOf(Math.max(...bottoms.slice(a, b)), a);
  // (Going out from there, a neck's bottom only rises: where it dips again, that's his jaw. And it ends
  // at its side's outline, kept, going on down: beyond it, an open jaw hangs over his neck.)
  const gap = (x) => (bottoms[x] < 0 ? Infinity : h - 1 - bottoms[x]);
  const from = (x) => ((bottoms[x] - NECK.outline - NECK.above) * w + x) * 4;
  const dark = (x) => px[from(x)] + px[from(x) + 1] + px[from(x) + 2] < 120;
  const goes = (x, prev) => gap(x) <= NECK.bottom && gap(x) >= gap(prev) - 1 && !dark(prev);
  let x0 = deepest, x1 = deepest;
  while (x0 > 1 && goes(x0 - 1, x0)) x0--;
  while (x1 < w - 2 && goes(x1 + 1, x1)) x1++;
  for (let x = x0; x <= x1; x++) {
    const bottom = bottoms[x];
    for (let y = bottom - NECK.outline + grow; y < H; y++) px.copy(out, (y * w + x) * 4, from(x), from(x) + 4);
  }
  // The neck's front outline, under his jaw, taken away (its fur carried over it): his neck's fur from
  // the drawing, behind, carries it on to his collar. Row by row up from the bottom, while the neck's
  // front is near where it ends (above that, his jaw juts out).
  let edge = null;
  for (let y = H - 1; y >= grow; y--) {
    const row = y * w;
    let r = x0;
    while (r + 1 < w && out[(row + r + 1) * 4 + 3] >= 128) r++;
    if (edge !== null && r > edge + NECK.jaw) break;
    edge = r;
    const lum = (x) => out[(row + x) * 4] + out[(row + x) * 4 + 1] + out[(row + x) * 4 + 2];
    let l = r;
    while (l > x0 && lum(l) < NECK.darkLine) l--;
    if (l === r) continue;
    for (let x = l + 1; x <= r; x++) out.copy(out, (row + x) * 4, (row + l) * 4, (row + l) * 4 + 4);
  }
  return { px: out, w, h: H };
}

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
