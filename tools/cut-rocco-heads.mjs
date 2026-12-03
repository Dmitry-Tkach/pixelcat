// Cuts Rocco the Rat King's drawn heads (images/sprites/rocco/, the owner's ChatGPT sheet SHEET: his
// head, hat on, in 4 rows: talking, laughing, angry, surprised) into ROCCO_HEADS_PATH, for his
// feelings: his puppet body stays, and his puppet head is swapped for these, frame by frame (the
// owner's choice, 2026-12-03; his puppet head, which blinks, stays while he's quiet).
//
// - the sheet's painted dark background is cleared by a flood from its border over smooth colour,
//   stopped by his dark outline;
// - each head's place on him is found by matching it to the assembled Rocco on simple-parts.png (slid
//   over his head, turned and sized), so every frame sits where his head is, and the frames don't jump;
// - its colours are made his design's (colourMatch);
// - each head's short neck's rounded bottom fades out, so his design's neck fur, behind it, carries it
//   on into his collar with no outline across it (fadeNeck);
// - writes rocco-heads.json: each head's size and its place on him (from his feet's middle, up
//   negative), copied into src/data/adventure/roccoHeads.js (a test keeps them in step).
// Run: node tools/cut-rocco-heads.mjs (matching takes about 5 minutes; the last run's places are kept
// unless a head's size changed, or ROCCO_MATCH=1).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { readSheet, savePiece } from './puppetSheet.mjs';
import { ROCCO_PARTS } from '../src/data/adventure/rocco.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = 'images/sprites/rocco';
const OUT = join(ROOT, 'public/assets/adventure/story/rocco-heads');

// The sheet, and its rows, top to bottom, and how many heads each has (left to right). (The owner's
// second sheet, emotions-2.png, 2026-12-03: his colours closer to his design, his scar on every head.)
const SHEET = 'emotions-2.png';
const ROWS = [['talk', 6], ['laugh', 6], ['angry', 5], ['surprised', 5]];
// The background flood: a step to a pixel this different (summed over r, g, b) or this dark (r+g+b)
// is his outline, not background.
const BG = { near: 24, dark: 60 };
// Where his head is on the simple sheet's assembled Rocco (simple-parts.png), the same as
// cut-rocco-rig.mjs; and where a head's middle is looked for there (shares of his box), and the turns
// (degrees) tried.
const ASSEMBLED = [1234, 513], FEET_X = 1280;
const ZONE = [0.25, 0.05, 0.85, 0.4];
const TURNS = [-8, -4, 0, 4, 8];
// Each head's size: its hat as wide on him as his puppet head's hat (the owner, 2026-12-03: "the talk
// head is a bit smaller than the other animations"). The sheet draws its rows at slightly different
// sizes (the talking row's hat 240 px wide, the surprised row's 262), so each row is sized by its
// hats, and only each head's place is matched. Hat: his brown (not his gold buckle), in the top half.
const isHat = (r, g, b) => r > 80 && r < 170 && g > 40 && g < 100 && b < 70 && r - g > 30;
const PUPPET_HAT = ROCCO_PARTS.find((p) => p.part === 'hat');
// Where a head's earring is looked for (shares of its picture: right, top, bottom): every head is
// placed by it (his skull's landmark: his hat lifts, his jaw drops, it stays).
const EARRING = { right: 0.3, top: 0.35, bottom: 0.8 };
// The neck's bottom faded (fadeNeck): which columns are its bottom (within `bottom` px of the picture's
// bottom), how thick its outline is and how many px above it the fade takes, and where across the
// picture its lowest point is looked for (shares of its width).
const NECK = { bottom: 18, outline: 6, soft: 14, from: 0.2, to: 0.58 };
const MATCH = process.env.ROCCO_MATCH === '1';
// His colours: the sheet's are made his design's, by matching the mean and spread of each colour of its
// fur to his puppet head's (cut from his design by cut-rocco-rig.mjs), the same for every head so
// none differs from the next. Fur: light, not saturated, its green and blue alike (not his pink ears,
// his brown hat or his gold).
const DESIGN_HEAD = join(ROOT, 'public/assets/adventure/story/rocco-rig/head.png');
const isFur = (r, g, b) => r + g + b > 330 && r + g + b < 700 && Math.abs(g - b) < 22 && r - g < 75 && r - g > 5;

const main = await readSheet(join(ROOT, SHEETS, 'simple-parts.png'));
const { whole, feet } = main.assembled(...ASSEMBLED, FEET_X);
const heads = await readSheet(await withoutBackground(join(ROOT, SHEETS, SHEET)));

const recolour = await colourMatch(heads, await readFur(DESIGN_HEAD));
const hatOnHim = hatWidth(await readPng(join(ROOT, 'public/assets/adventure/story/rocco-rig/hat.png')), 1) * PUPPET_HAT.size;

// The heads in reading order: rows by their middles' height, each left to right.
const found = [...heads.found].sort((a, b) => a.cy - b.cy);
const want = ROWS.reduce((n, [, k]) => n + k, 0);
if (found.length !== want) throw new Error(`${SHEET}: ${found.length} heads found, ${want} expected`);

const MANIFEST = join(OUT, 'rocco-heads.json');
const keep = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : null;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const manifest = { sheet: `${SHEETS}/${SHEET}`, rows: Object.fromEntries(ROWS), heads: {} };
let at = 0;
const rings = {};
for (const [row, count] of ROWS) {
  const inRow = found.slice(at, at + count).sort((a, b) => a.cx - b.cx);
  at += count;
  const pieces = inRow.map((blob, i) => heads.cut(heads.take(blob.cx, blob.cy, `head-${row}-${i}`)));
  // (One size for the row, by its middle hat: a tilted hat measures narrower, and a feeling's head
  // mustn't grow and shrink as it plays.)
  const hats = pieces.map((piece) => hatWidth(recolour(piece))).sort((a, b) => a - b);
  const size = Number((hatOnHim / hats[Math.floor(hats.length / 2)]).toFixed(3));
  for (const [i, piece] of pieces.entries()) {
    const name = `head-${row}-${i}`;
    const old = keep?.heads?.[name];
    if (!MATCH && old && old.w === piece.w && old.h === piece.h && old.size === size) manifest.heads[name] = old;
    else {
      const place = main.match(piece, whole, ZONE, { turns: TURNS, sizes: [size], fixedSize: true });
      manifest.heads[name] = {
        w: piece.w, h: piece.h,
        x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
        turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
      };
    }
    rings[name] = earring(recolour(piece));
    await savePiece(fadeNeck(recolour(piece)), join(OUT, `${name}.png`));
  }
}
// Every head moved so its earring is where it is on most of them (the middle of all), so his skull
// stays still from frame to frame and only his face moves (the owner, 2026-12-03: "the talk animation
// moves the head back and forward": matching had put most of his talking heads 20 px further back).
// His hat still lifts on its own: it isn't what's aligned.
const onHim = (name) => {
  const h = manifest.heads[name], [u, v] = rings[name], t = (h.turn * Math.PI) / 180;
  const dx = (u - h.w / 2) * h.size, dy = (v - h.h / 2) * h.size;
  return [dx * Math.cos(t) - dy * Math.sin(t), dx * Math.sin(t) + dy * Math.cos(t)];
};
const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const names = Object.keys(manifest.heads);
const ring = [0, 1].map((k) => middle(names.map((n) => (k ? manifest.heads[n].y : manifest.heads[n].x) + onHim(n)[k])));
for (const name of names) {
  const [dx, dy] = onHim(name);
  Object.assign(manifest.heads[name], { x: Math.round(ring[0] - dx), y: Math.round(ring[1] - dy) });
  console.log(name.padEnd(18), JSON.stringify(manifest.heads[name]));
}
writeFileSync(join(OUT, 'rocco-heads.json'), JSON.stringify(manifest, null, 2));

// How wide a picture's hat is (px, as drawn): its brown's widest reach, in its top `share` (a head's
// top half; all of the puppet's hat picture).
function hatWidth({ px, w, h }, share = 0.5) {
  let x0 = Infinity, x1 = -Infinity;
  for (let y = 0; y < h * share; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] >= 200 && isHat(px[i], px[i + 1], px[i + 2])) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  }
  return x1 - x0;
}

// Where a head's earring is (px in its picture): the middle of the gold on the left of his head, in its
// lower middle (EARRING: shares of the picture's width and height).
function earring({ px, w, h }) {
  let sx = 0, sy = 0, n = 0;
  for (let y = Math.round(h * EARRING.top); y < h * EARRING.bottom; y++) for (let x = 0; x < w * EARRING.right; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] >= 200 && px[i] > 200 && px[i + 1] > 140 && px[i + 2] < 90) { sx += x; sy += y; n++; }
  }
  if (!n) throw new Error('no earring found');
  return [sx / n, sy / n];
}

// A PNG's pixels, as a piece ({ px, w, h }).
async function readPng(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, w: info.width, h: info.height };
}

// A head with its short neck's rounded bottom faded out, outline and all (the owner, 2026-12-03: "I
// can see the neck outline when Rocco is speaking"): his neck's fur from his design shows through from
// behind (rocco.js neck-solid), so the two furs blend and no outline crosses his neck.
function fadeNeck(piece) {
  const { px, w, h } = piece;
  const out = Buffer.from(px);
  // Each column's lowest solid pixel; the neck's bottom is the run of columns, round its lowest, that
  // all come that near the picture's bottom.
  const bottoms = Array.from({ length: w }, (_, x) => {
    for (let y = h - 1; y >= 0; y--) if (px[(y * w + x) * 4 + 3] >= 128) return y;
    return -1;
  });
  // (Looked for under the back of his head: his neck is left of the middle, an open jaw right of it and
  // sometimes lower.)
  const [a, b] = [Math.round(w * NECK.from), Math.round(w * NECK.to)];
  const deepest = bottoms.indexOf(Math.max(...bottoms.slice(a, b)), a);
  // (Going out from there, a neck's bottom only rises: where it dips again, that's his jaw. And it ends
  // at its side's outline: beyond it, an open jaw hangs over his neck.)
  const gap = (x) => (bottoms[x] < 0 ? Infinity : h - 1 - bottoms[x]);
  const above = (x) => ((bottoms[x] - NECK.outline - 3) * w + x) * 4;
  const dark = (x) => px[above(x)] + px[above(x) + 1] + px[above(x) + 2] < 120;
  const goes = (x, prev) => gap(x) <= NECK.bottom && gap(x) >= gap(prev) - 1 && !dark(prev);
  let x0 = deepest, x1 = deepest;
  while (x0 > 1 && goes(x0 - 1, x0)) x0--;
  while (x1 < w - 2 && goes(x1 + 1, x1)) x1++;
  for (let x = x0; x <= x1; x++) {
    const from = bottoms[x] - NECK.outline;
    for (let y = Math.max(0, from - NECK.soft); y < h; y++) {
      const k = Math.max(0, Math.min(1, (from - y) / NECK.soft)), i = (y * w + x) * 4;
      out[i + 3] = Math.round(out[i + 3] * k * k * (3 - 2 * k));
    }
  }
  return { px: out, w, h };
}

// The mean and spread of each colour of a picture's fur (or of the sheet's solid pixels that are fur).
function furStats(data, n, solid) {
  const sum = [0, 0, 0], sq = [0, 0, 0];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const j = i * 4, r = data[j], g = data[j + 1], b = data[j + 2];
    if (!solid(j) || !isFur(r, g, b)) continue;
    for (const [c, v] of [r, g, b].entries()) { sum[c] += v; sq[c] += v * v; }
    k++;
  }
  if (!k) throw new Error('no fur found');
  return sum.map((s, c) => ({ mean: s / k, spread: Math.sqrt(Math.max(1, sq[c] / k - (s / k) ** 2)) }));
}
async function readFur(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return furStats(data, info.width * info.height, (j) => data[j + 3] >= 200);
}
// A recolouring of pieces: the sheet's fur's colours made `design`'s; each colour moved and scaled the
// same way everywhere (outline, hat and gold with it).
async function colourMatch(sheet, design) {
  const from = furStats(sheet.data, sheet.W * sheet.H, (j) => sheet.data[j + 3] >= 200);
  console.log('fur: sheet', from.map((c) => c.mean.toFixed(0)).join(','), '-> design', design.map((c) => c.mean.toFixed(0)).join(','));
  return (piece) => {
    const px = Buffer.from(piece.px);
    for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) {
      const v = design[c].mean + ((px[i + c] - from[c].mean) * design[c].spread) / from[c].spread;
      px[i + c] = Math.max(0, Math.min(255, Math.round(v)));
    }
    return { ...piece, px };
  };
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
