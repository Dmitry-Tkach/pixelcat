// Cuts the practice knight's puppet parts (the owner's sheet images/sprites/rocco/knights-parts.png,
// 2026-12-02: a practice puppet, to learn the puppet rules before Rocco) into
// public/assets/adventure/practice/knight, and measures where each part sits on the assembled knight
// drawn on the sheet's right.
//
// The sheet follows the puppet rules (prompts/story/puppet/README.md): every part drawn once, apart,
// at one scale, and the whole knight assembled from them beside them. So each part's place in his rest
// pose isn't guessed: it's found by sliding the part over the assembled knight, turned and sized a
// little, until its colours match best. The assembled knight was drawn again, not pasted from the
// parts, and parts cover each other there, so the match counts each pixel's difference only up to a
// cap (a covered pixel costs the cap, not more).
//
// Writes knight.json: each part's size, and its place on the assembled knight: its middle (px, from the
// middle between his feet on the ground, up negative), its turn (degrees, clockwise) and size, and how
// well it matched (0 perfect, 1 nothing alike).
// The owner's file is only read. Run: node tools/cut-knight.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blobs } from './sheetPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = join(ROOT, 'images/sprites/rocco/knights-parts.png');
const OUT = join(ROOT, 'public/assets/adventure/practice/knight');
const MIN_PIXELS = 150; // smaller blobs are specks
const NEAR = 50; // px: how far a piece's middle may be from where PIECES says
const PAD = 2; // px kept round each piece
const EDGE = 3; // px of soft edge kept round a piece's solid shape

// The sheet's pieces by their middles (px). "-l" and "-r" are the pieces on the left and the right as
// we see him (he faces us three-quarters, turned to our left). His legs are two pieces each: the thigh,
// and the shin with its knee guard and boot. His face: brows, eyes, a mouth, his moustache and beard.
// cape-top is his cape with its hood, as seen from behind; cape-back his cape hanging open behind him.
const PIECES = {
  head: [162, 140], hair: [392, 107],
  'brow-l': [547, 67], 'brow-r': [627, 64],
  'eye-l': [552, 109], 'eye-r': [626, 106],
  mouth: [595, 154], beard: [595, 212],
  shield: [843, 165], chest: [354, 415], hips: [348, 658],
  'cape-top': [826, 497], 'cape-back': [778, 835],
  'arm-l': [95, 358], 'forearm-l': [85, 510], 'hand-l': [104, 644],
  'arm-r': [609, 358], 'forearm-r': [609, 508], 'hand-r': [581, 645],
  'thigh-l': [211, 750], 'shin-l': [183, 909],
  'thigh-r': [473, 750], 'shin-r': [494, 910],
};
const ASSEMBLED = [1267, 511]; // the assembled knight's middle (px)

// Pieces the sheet didn't draw apart, cut from the assembled knight instead, with a faded edge so they
// blend into the part under them (the same style, size and place, as the sheet draws them). Each: its
// middle (px from his feet's middle, as the parts' places), how far it reaches round that (rx, ry, px),
// and how wide its faded edge is (px).
// - nose: the head piece has none (its face is blank, as the rules ask, but the nose wasn't drawn as
//   a piece); the assembled face's nose, on skin the same colour as the head piece's.
const FROM_ASSEMBLED = { nose: { x: -59, y: -636, rx: 24, ry: 20, fade: 8 } };
// KNIGHT_MATCH=0: don't match the parts again (it takes minutes); keep the places the last run found.
const MATCH = process.env.KNIGHT_MATCH !== '0';

// The match: the search is first coarse (the pictures COARSE times smaller), then fine round the best
// coarse place. Turns and sizes tried (degrees, shares); a pixel's colour difference counts up to CAP
// (out of 255 a channel), a part pixel over an empty one counts CAP.
const COARSE = 4;
const TURNS = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
const SIZES = [0.92, 1, 1.08];
const FINE = { reach: 6, turns: [-3, -2, -1, 0, 1, 2, 3], sizes: [-0.03, 0, 0.03] };
const CAP = 90;
// Where each part may be looked for on the assembled knight: a box (px from the assembled knight's
// box's top left, as shares of its width and height), so a hand isn't matched to a boot.
const ZONES = {
  head: [0.1, 0, 0.75, 0.35], hair: [0.1, 0, 0.75, 0.25],
  'brow-l': [0.2, 0.05, 0.7, 0.3], 'brow-r': [0.2, 0.05, 0.7, 0.3],
  'eye-l': [0.2, 0.05, 0.7, 0.3], 'eye-r': [0.2, 0.05, 0.7, 0.3],
  mouth: [0.2, 0.1, 0.7, 0.35], beard: [0.2, 0.1, 0.7, 0.4],
  shield: [0.3, 0, 1, 0.6], chest: [0, 0.15, 1, 0.75], hips: [0, 0.45, 1, 0.8],
  'cape-top': [0, 0.15, 1, 1], 'cape-back': [0, 0.35, 1, 1],
  'arm-l': [0, 0.2, 0.5, 0.65], 'forearm-l': [0, 0.35, 0.5, 0.8], 'hand-l': [0, 0.45, 0.5, 0.95],
  'arm-r': [0.5, 0.2, 1, 0.65], 'forearm-r': [0.5, 0.35, 1, 0.8], 'hand-r': [0.5, 0.45, 1, 0.95],
  'thigh-l': [0, 0.55, 0.55, 1], 'shin-l': [0, 0.6, 0.55, 1],
  'thigh-r': [0.45, 0.55, 1, 1], 'shin-r': [0.45, 0.6, 1, 1],
};

const { data, info } = await sharp(SHEET).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const alpha = Uint8Array.from({ length: W * H }, (_, i) => data[i * 4 + 3]);
const found = blobs(alpha, W, H).filter((b) => b.n >= MIN_PIXELS).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));
const nearest = (x, y, taken) => {
  let best = null, bestD = NEAR;
  for (const b of found) {
    const d = Math.hypot(b.cx - x, b.cy - y);
    if (d < bestD && !taken.has(b)) { best = b; bestD = d; }
  }
  return best;
};

// The assembled knight: his box, and the middle of his feet on the ground (the bottom of his boots,
// halfway between their outer edges).
const taken = new Set();
const whole = nearest(...ASSEMBLED, taken);
if (!whole) throw new Error('no assembled knight found');
taken.add(whole);
const feet = (() => {
  let xs = [];
  for (let y = whole.y1; y > whole.y1 - 6; y--) for (let x = whole.x0; x <= whole.x1; x++) if (alpha[y * W + x] >= 128) xs.push(x);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: whole.y1 + 1 };
})();

const before = existsSync(join(OUT, 'knight.json')) ? JSON.parse(readFileSync(join(OUT, 'knight.json'), 'utf8')) : null;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const manifest = {
  sheet: 'images/sprites/rocco/knights-parts.png', height: whole.y1 - whole.y0 + 1,
  // The assembled knight's box on the sheet, and where his feet's middle is (px), for tools/knight-render.mjs.
  assembled: { x0: whole.x0, y0: whole.y0, w: whole.x1 - whole.x0 + 1, h: whole.y1 - whole.y0 + 1, feetX: feet.x },
  parts: {},
};
for (const [name, [x, y]] of Object.entries(PIECES)) {
  const box = nearest(x, y, taken);
  if (!box) throw new Error(`no piece near ${name} (${x}, ${y})`);
  taken.add(box);
  const piece = cut(box);
  await sharp(piece.px, { raw: { width: piece.w, height: piece.h, channels: 4 } }).png().toFile(join(OUT, `${name}.png`));
  const old = before?.parts?.[name];
  const place = MATCH || !old ? match(piece, ZONES[name])
    : { x: old.x + feet.x, y: old.y + feet.y, turn: old.turn, size: old.size, err: old.fit };
  manifest.parts[name] = {
    w: piece.w, h: piece.h,
    x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
    turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
  };
  console.log(name.padEnd(14), JSON.stringify(manifest.parts[name]));
}
const left = found.filter((b) => !taken.has(b));
if (left.length) console.log(`Not named (${left.length}):`, left.map((b) => `${Math.round(b.cx)},${Math.round(b.cy)}`).join(' '));
for (const [name, cut] of Object.entries(FROM_ASSEMBLED)) {
  const piece = fromAssembled(cut);
  await sharp(piece.px, { raw: { width: piece.w, height: piece.h, channels: 4 } }).png().toFile(join(OUT, `${name}.png`));
  manifest.parts[name] = { w: piece.w, h: piece.h, x: cut.x, y: cut.y, turn: 0, size: 1, fit: 0 };
  console.log(name.padEnd(14), 'from the assembled knight', JSON.stringify(manifest.parts[name]));
}
writeFileSync(join(OUT, 'knight.json'), JSON.stringify(manifest, null, 2));
console.log(`Knight: ${Object.keys(manifest.parts).length} parts, ${manifest.height}px tall assembled`);

// A piece cut from the sheet: its box with PAD round it, only its own pixels (not a neighbour's).
function cut(box) {
  const x0 = Math.max(0, box.x0 - PAD), y0 = Math.max(0, box.y0 - PAD);
  const w = Math.min(W, box.x1 + PAD + 1) - x0, h = Math.min(H, box.y1 + PAD + 1) - y0;
  const px = Buffer.alloc(w * h * 4);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const from = ((y0 + yy) * W + x0 + xx) * 4;
    data.copy(px, (yy * w + xx) * 4, from, from + 4);
  }
  // Only this piece: its biggest solid shape (a neighbour's solid bits can reach into the box), and
  // its soft edge, EDGE px round that shape. (Kept by joined see-through pixels instead, ChatGPT's
  // faint haze joined neighbours' bits to it: they showed as stray lines.)
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = px[i * 4 + 3] >= 128 ? 1 : 0;
  const seen = new Uint8Array(w * h);
  let main = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !solid[s]) continue;
    const region = [s]; seen[s] = 1; const q = [s];
    while (q.length) {
      const i = q.pop(), xx = i % w;
      for (const j of [xx > 0 ? i - 1 : -1, xx < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && solid[j]) { seen[j] = 1; q.push(j); region.push(j); }
    }
    if (region.length > main.length) main = region;
  }
  const own = new Int16Array(w * h).fill(-1);
  let ring = main;
  for (const i of main) own[i] = 0;
  for (let step = 1; step <= EDGE; step++) {
    const next = [];
    for (const i of ring) {
      const xx = i % w, yy = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x2 = xx + dx, y2 = yy + dy;
        if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
        const j = y2 * w + x2;
        if (own[j] < 0 && !solid[j] && px[j * 4 + 3] > 0) { own[j] = step; next.push(j); }
      }
    }
    ring = next;
  }
  for (let i = 0; i < w * h; i++) if (own[i] < 0) px[i * 4 + 3] = 0;
  return { px, w, h };
}

// A piece cut from the assembled knight: an oval round its middle, solid inside, fading out over its
// last `fade` px.
function fromAssembled({ x, y, rx, ry, fade }) {
  const cx = feet.x + x, cy = feet.y + y;
  const x0 = Math.round(cx - rx), y0 = Math.round(cy - ry), w = 2 * rx + 1, h = 2 * ry + 1;
  const px = Buffer.alloc(w * h * 4);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const from = ((y0 + yy) * W + x0 + xx) * 4, to = (yy * w + xx) * 4;
    data.copy(px, to, from, from + 4);
    // How far in from the oval's edge (px, about): 0 on it, more inside.
    const d = (1 - Math.hypot((x0 + xx - cx) / rx, (y0 + yy - cy) / ry)) * Math.min(rx, ry);
    const k = Math.max(0, Math.min(1, d / fade));
    px[to + 3] = Math.round(data[from + 3] * k * k * (3 - 2 * k));
  }
  return { px, w, h };
}

// Where a piece best matches the assembled knight: { x, y } (its middle, px on the sheet), turn, size,
// err (the mean colour difference, as a share of CAP).
function match(piece, zone) {
  const zx0 = whole.x0 + zone[0] * (whole.x1 - whole.x0), zx1 = whole.x0 + zone[2] * (whole.x1 - whole.x0);
  const zy0 = whole.y0 + zone[1] * (whole.y1 - whole.y0), zy1 = whole.y0 + zone[3] * (whole.y1 - whole.y0);
  // The piece's solid pixels: their offsets from its middle and their colours.
  const pts = [];
  for (let yy = 0; yy < piece.h; yy++) for (let xx = 0; xx < piece.w; xx++) {
    const i = (yy * piece.w + xx) * 4;
    if (piece.px[i + 3] >= 200) pts.push([xx - piece.w / 2, yy - piece.h / 2, piece.px[i], piece.px[i + 1], piece.px[i + 2]]);
  }
  const score = (cx, cy, turn, size, step) => {
    const c = Math.cos((turn * Math.PI) / 180) * size, s = Math.sin((turn * Math.PI) / 180) * size;
    let sum = 0, n = 0;
    for (let k = 0; k < pts.length; k += step) {
      const [dx, dy, r, g, b] = pts[k];
      const x = Math.round(cx + dx * c - dy * s), y = Math.round(cy + dx * s + dy * c);
      n++;
      if (x < whole.x0 || x > whole.x1 || y < whole.y0 || y > whole.y1) { sum += CAP; continue; }
      const i = (y * W + x) * 4;
      if (data[i + 3] < 128) { sum += CAP; continue; }
      sum += Math.min(CAP, (Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b)) / 3);
    }
    return sum / n / CAP;
  };
  // Coarse: every COARSE px, every turn and size, a sample of the piece's pixels.
  const step = Math.max(1, Math.floor(pts.length / 600));
  let best = { err: Infinity };
  for (const turn of TURNS) for (const size of SIZES) {
    for (let cy = zy0; cy <= zy1; cy += COARSE) for (let cx = zx0; cx <= zx1; cx += COARSE) {
      const err = score(cx, cy, turn, size, step);
      if (err < best.err) best = { x: cx, y: cy, turn, size, err };
    }
  }
  // Fine: round the coarse best, every px, finer turns and sizes, every pixel.
  const coarse = best;
  best = { err: Infinity };
  for (const dt of FINE.turns) for (const ds of FINE.sizes) {
    for (let dy = -FINE.reach; dy <= FINE.reach; dy++) for (let dx = -FINE.reach; dx <= FINE.reach; dx++) {
      const turn = coarse.turn + dt, size = coarse.size + ds;
      const err = score(coarse.x + dx, coarse.y + dy, turn, size, 1);
      if (err < best.err) best = { x: coarse.x + dx, y: coarse.y + dy, turn, size, err };
    }
  }
  return best;
}
