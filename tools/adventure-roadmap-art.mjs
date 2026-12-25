// Prepares the adventure's road map (Level Select) from the owner's designs, into
// public/assets/ui/adventure-roadmap, from the owner's atlas of separate pieces in
// images/Adventure_Wide_Worlds_Separate_Titles (never changed): the eight worlds' islands (with no
// words on them), their title plates, the world badges, the level buttons and their states, and two
// clouds; and the cat, from the hero's own idle animation. Its own crops are rough, so each piece is cut here from the atlas, which has real
// transparency: the drawings whose middle is inside the piece's box, so nothing of a neighbour
// comes along. ui/adventureRoadmap.js puts them together (the layout is in data/adventure/roadmap.js);
// the sky behind them is CSS.
//
// Run: node tools/adventure-roadmap-art.mjs [--sheet out.png]
import sharp from 'sharp';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ADVENTURE_WORLDS, ROADMAP_PIECES, worldArt } from '../src/data/adventure/roadmap.js';

const CAT_IDLE = ROADMAP_PIECES.catIdle;

const ATLAS = 'images/Adventure_Wide_Worlds_Separate_Titles/00_atlas_reference/full_asset_atlas_reference.png';
const OUT = 'public/assets/ui/adventure-roadmap';

// Each piece's box on the atlas: left, top, right, bottom. The worlds' pieces are numbered as in the
// atlas (ROADMAP_WORLD_ART: its third, the Graveyard's, isn't on the map).
const ATLAS_PIECES = {
  'island-1': [13, 41, 393, 259], 'island-2': [404, 27, 773, 259], 'island-3': [786, 12, 1153, 256],
  'island-4': [1165, 25, 1527, 251], 'island-5': [12, 267, 380, 448], 'island-6': [396, 257, 758, 458],
  'island-7': [770, 267, 1144, 453], 'island-8': [1147, 254, 1527, 457],
  'title-1': [23, 491, 217, 540], 'title-2': [222, 491, 407, 540], 'title-3': [411, 491, 590, 540],
  'title-4': [595, 491, 784, 541], 'title-5': [789, 491, 969, 540], 'title-6': [974, 491, 1156, 541],
  'title-7': [1160, 491, 1341, 541], 'title-8': [1345, 491, 1528, 541],
  'badge-1': [38, 589, 100, 657], 'badge-2': [113, 589, 174, 657], 'badge-3': [187, 589, 249, 657],
  'badge-4': [262, 589, 324, 657], 'badge-5': [336, 589, 399, 657], 'badge-6': [412, 589, 472, 657],
  'badge-7': [485, 589, 547, 657], 'badge-8': [560, 589, 623, 657],
  'level-1': [733, 592, 795, 658], 'level-2': [818, 591, 880, 658], 'level-3': [904, 592, 966, 658],
  'level-done': [1214, 590, 1278, 658], 'level-locked': [1310, 590, 1374, 658],
  cat: [22, 817, 195, 1011],
  'cloud-1': [1385, 939, 1515, 996], 'cloud-2': [1254, 943, 1373, 992],
};
// What's cut: the map's worlds' islands and titles (by their atlas numbers), and a badge for each
// place on the map, 1 up: the atlas's badge of that number, recoloured to the badge of its world's
// drawings (RECOLOUR), so each world keeps its colour, though the count skips the Graveyard.
const PIECES = Object.fromEntries(Object.entries(ATLAS_PIECES).filter(([name]) => {
  const [, kind, n] = name.match(/^(island|title|badge)-(\d)$/) ?? [];
  if (!kind) return true;
  return kind === 'badge' ? Number(n) <= ADVENTURE_WORLDS.length : ADVENTURE_WORLDS.some((_, i) => worldArt(i) === Number(n));
}));
const RECOLOUR = Object.fromEntries(ADVENTURE_WORLDS.map((_, i) => [`badge-${i + 1}`, `badge-${worldArt(i)}`]));
const PAD = 4; // room kept round each piece, for its soft edge
const SOLID = 40; // more opaque than this, a pixel belongs to a drawing
const QUALITY = 88;

// Each drawing in the atlas: a number for every solid pixel, and each drawing's middle.
function drawings(data, W, H) {
  const label = new Int32Array(W * H).fill(-1);
  const middles = [];
  for (let start = 0; start < W * H; start++) {
    if (label[start] >= 0 || data[start * 4 + 3] <= SOLID) continue;
    const id = middles.length;
    const stack = [start];
    label[start] = id;
    let sx = 0, sy = 0, n = 0;
    while (stack.length) {
      const p = stack.pop();
      const x = p % W, y = (p - x) / W;
      sx += x; sy += y; n += 1;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q >= 0 && q < W * H && label[q] < 0 && data[q * 4 + 3] > SOLID) { label[q] = id; stack.push(q); }
      }
    }
    middles.push({ x: sx / n, y: sy / n });
  }
  return { label, middles };
}

mkdirSync(OUT, { recursive: true });
for (const file of readdirSync(OUT)) rmSync(join(OUT, file));

const { data, info } = await sharp(ATLAS).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const { label, middles } = drawings(data, W, H);

// Colour, as hue (degrees), saturation and lightness (0 to 1).
function hsl(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
function rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}
const COLOURED = 0.35; // more saturated than this, a pixel is the badge's colour (not its white number or dark outline)

// A badge's colour: the mean hue, saturation and lightness of its coloured pixels (raw RGBA).
function colourOf(px) {
  let sx = 0, sy = 0, ss = 0, sl = 0, n = 0;
  for (let p = 0; p < px.length; p += 4) {
    if (px[p + 3] < 200) continue;
    const [h, sat, l] = hsl(px[p] / 255, px[p + 1] / 255, px[p + 2] / 255);
    if (sat < COLOURED || l < 0.15 || l > 0.9) continue;
    sx += Math.cos(h * Math.PI / 180); sy += Math.sin(h * Math.PI / 180); ss += sat; sl += l; n += 1;
  }
  return { h: Math.atan2(sy, sx) * 180 / Math.PI, s: ss / n, l: sl / n };
}

// A badge recoloured to another's colour: each coloured pixel's hue turned, and its saturation and
// lightness moved, by the difference between the two badges' colours; its number and outline kept.
function recolour(px, from, to) {
  for (let p = 0; p < px.length; p += 4) {
    if (px[p + 3] === 0) continue;
    const [h, sat, l] = hsl(px[p] / 255, px[p + 1] / 255, px[p + 2] / 255);
    if (sat < COLOURED * 0.6) continue;
    const [r, g, b] = rgb(((h + to.h - from.h) % 360 + 360) % 360, Math.min(1, sat * (to.s / from.s)), Math.min(1, Math.max(0, l + to.l - from.l)));
    px[p] = Math.round(r * 255); px[p + 1] = Math.round(g * 255); px[p + 2] = Math.round(b * 255);
  }
  return px;
}

// A piece cut from the atlas, as raw RGBA: the drawings whose middle is in its box, and their soft
// edges (not a neighbour's). Returns the pixels, with { w, h }.
function cutPiece(name) {
  const [x0, y0, x1, y1] = ATLAS_PIECES[name];
  const left = Math.max(0, x0 - PAD), top = Math.max(0, y0 - PAD);
  const w = Math.min(W, x1 + PAD + 1) - left, h = Math.min(H, y1 + PAD + 1) - top;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (top + y) * W + left + x;
      // A drawing whose middle is in the box, or the soft edge round it (not a neighbour's).
      const m = middles[label[p]];
      if (m && (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1)) continue;
      data.copy(out, (y * w + x) * 4, p * 4, p * 4 + 4);
    }
  }
  return Object.assign(out, { w, h });
}

for (const name of Object.keys(PIECES)) {
  const out = cutPiece(name), { w, h } = out;
  // A badge in its world's colour (RECOLOUR): that badge's, cut the same way, gives the colour.
  const from = RECOLOUR[name];
  if (from && from !== name) recolour(out, colourOf(out), colourOf(cutPiece(from)));
  await sharp(out, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 0 })
    .webp({ quality: QUALITY, alphaQuality: 95 }).toFile(join(OUT, `${name}.webp`));
}

// The cat on the map: the hero's own idle animation (public/assets/sprites/paws-cat, from
// tools/prepare-assets.mjs), its frames side by side in one strip, all cut to the box that holds
// every frame, so he stays still on the spot as he breathes. ui/adventureRoadmap.js plays it.
const CAT_FRAMES = Array.from({ length: CAT_IDLE.frames }, (_, i) => `public/assets/sprites/paws-cat/idle-${i + 1}.png`);
const frames = await Promise.all(CAT_FRAMES.map((file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
const box = { x0: Infinity, y0: Infinity, x1: -1, y1: -1 };
for (const { data: d, info: f } of frames) {
  for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
    if (d[(y * f.width + x) * 4 + 3] <= SOLID) continue;
    box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
  }
}
const fw = box.x1 - box.x0 + 1 + PAD * 2, fh = box.y1 - box.y0 + 1 + PAD * 2;
// (Room round it first, then the cut: in one sharp chain they'd run the other way round.)
const cut = await Promise.all(CAT_FRAMES.map(async (file) => {
  const roomy = await sharp(file).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp(roomy).extract({ left: box.x0, top: box.y0, width: fw, height: fh }).png().toBuffer();
}));
await sharp({ create: { width: fw * cut.length, height: fh, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(cut.map((input, i) => ({ input, left: i * fw, top: 0 })))
  .webp({ quality: QUALITY, alphaQuality: 95 }).toFile(join(OUT, 'cat-idle.webp'));

console.log(`The road map's ${Object.keys(PIECES).length} pieces, and the cat's ${cut.length} idle frames (each ${fw} x ${fh}: ROADMAP_PIECES.catIdle), in ${OUT}`);

// The contact sheet: every piece on white and on dark, to check the cut.
const sheetAt = process.argv.indexOf('--sheet');
if (sheetAt > 0) {
  const parts = [];
  let x = 0, y = 0, rowH = 0;
  const MAX_W = 1400;
  for (const name of Object.keys(PIECES)) {
    const file = join(OUT, `${name}.webp`);
    const { width, height } = await sharp(file).metadata();
    for (const bg of ['#ffffff', '#1b2b40']) {
      if (x + width > MAX_W) { x = 0; y += rowH + 8; rowH = 0; }
      parts.push({ input: await sharp({ create: { width, height, channels: 4, background: bg } }).composite([{ input: file }]).png().toBuffer(), left: x, top: y });
      x += width + 4;
      rowH = Math.max(rowH, height);
    }
    x += 12;
  }
  await sharp({ create: { width: MAX_W, height: y + rowH, channels: 4, background: '#888' } }).composite(parts).png().toFile(process.argv[sheetAt + 1]);
}
