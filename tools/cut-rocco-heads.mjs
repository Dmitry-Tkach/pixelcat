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
// Lining up a row's heads (lineUp): how much of each picture, from its top, is looked at, and how far
// (px, as drawn) and in what steps it's moved. Only his hat is compared (its brown, buckle and outline
// near it: HAT_NEAR px): his eyes and brows change with each face.
const LINE_UP = { top: 0.5, reach: 36, step: 3 };
const HAT_NEAR = 4;
// The rows whose heads all wear their key head's hat, copied onto them (the owner, 2026-12-03: "I can
// still see the gap on the hat in the talk animation": the sheet draws his hat's top a little
// differently in each talking head). His hat lifts as he laughs or is surprised: those keep their own.
const STEADY_HAT = ['talk'];
// How far round the key's hat (px, as drawn) the head's own hat (its brown and outline) is taken away,
// where the key's has none.
const HAT_CLEAR = 16;
// His hat's outline: how dark (r+g+b) and how far from its brown (px, as drawn) it reaches; and how
// far down the picture his hat is looked for (a share of its height: its brim's front tip hangs low).
const HAT_LINE = { dark: 260, reach: 10, rows: 0.7 };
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
const rowFrames = [];
for (const [row, count] of ROWS) {
  const inRow = found.slice(at, at + count).sort((a, b) => a.cx - b.cx);
  at += count;
  const pieces = inRow.map((blob, i) => recolour(heads.cut(heads.take(blob.cx, blob.cy, `head-${row}-${i}`))));
  // (One size for the row, by its middle hat: a tilted hat measures narrower, and a feeling's head
  // mustn't grow and shrink as it plays.)
  const hats = pieces.map((piece) => hatWidth(piece)).sort((a, b) => a - b);
  const size = Number((hatOnHim / hats[Math.floor(hats.length / 2)]).toFixed(3));
  const names = pieces.map((_, i) => `head-${row}-${i}`);
  for (const [i, piece] of pieces.entries()) {
    const name = names[i], old = keep?.heads?.[name];
    if (!MATCH && old && old.w === piece.w && old.h === piece.h && old.size === size && old.matched) manifest.heads[name] = old;
    else {
      const place = main.match(piece, whole, ZONE, { turns: TURNS, sizes: [size], fixedSize: true });
      manifest.heads[name] = {
        w: piece.w, h: piece.h, x: 0, y: 0, turn: place.turn, size,
        fit: Number(place.err.toFixed(3)),
        matched: { x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y), turn: place.turn },
      };
    }
  }
  // Each head of the row placed by the row's key head (the one matched nearest the row's middle place:
  // matching alone put some 20 px off the others), lined up with it by its hat, eyes and ear (the owner,
  // 2026-12-03: "the talk animation moves the head back and forward", then "a gap on the hat between
  // frames"), so his hat stays still and only his face moves.
  const middleOf = (k) => median(names.map((n) => manifest.heads[n].matched[k]));
  const [mx, my] = [middleOf('x'), middleOf('y')];
  const key = names.reduce((a, n) => {
    const d = (m) => Math.hypot(m.x - mx, m.y - my);
    return d(manifest.heads[n].matched) < d(manifest.heads[a].matched) ? n : a;
  });
  const k = manifest.heads[key], kp = pieces[names.indexOf(key)], t = (k.matched.turn * Math.PI) / 180;
  const steady = STEADY_HAT.includes(row);
  for (const [i, name] of names.entries()) {
    let [dx, dy] = name === key ? [0, 0] : lineUp(kp, pieces[i]);
    // (A steady hat is copied pixel for pixel, so the head is moved by whole pixels of the key's.)
    if (steady && name !== key) [dx, dy] = wholeShift(kp, pieces[i], dx, dy);
    if (steady && name !== key) {
      pieces[i] = withHat(kp, pieces[i], dx, dy);
      Object.assign(manifest.heads[name], { w: pieces[i].w, h: pieces[i].h });
    }
    await savePiece(fadeNeck(pieces[i]), join(OUT, `${name}.png`));
    // (Its middle is at (-dx, -dy) from the key head's, in the key head's picture.)
    const ox = -dx * size, oy = -dy * size;
    Object.assign(manifest.heads[name], {
      x: k.matched.x + ox * Math.cos(t) - oy * Math.sin(t), y: k.matched.y + ox * Math.sin(t) + oy * Math.cos(t),
      turn: k.matched.turn,
    });
  }
  rowFrames.push({ key, names, brim: brimTip(kp, k) });
}
// The rows lined up with each other across him by their hat brim's tip (the middle of all), so a change
// of feeling doesn't jump him back or forward. (Up and down, each row keeps its matched place: a
// surprised hat lifts.)
const brim = median(rowFrames.map((r) => r.brim));
for (const r of rowFrames) for (const name of r.names) manifest.heads[name].x += brim - r.brim;
for (const [name, h] of Object.entries(manifest.heads)) {
  Object.assign(h, { x: Number(h.x.toFixed(1)), y: Number(h.y.toFixed(1)) });
  console.log(name.padEnd(18), JSON.stringify({ x: h.x, y: h.y, turn: h.turn, size: h.size }));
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

// The middle value of a list.
function median(list) {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// How far (px, in its picture) head `b` is moved against head `a` of the same row (drawn at one
// size): the shift that best lays its hat over a's, by colour. A point (u, v) of a, from a's middle, is (u + dx, v + dy) from b's middle.
function lineUp(a, b) {
  // (Its colour read between pixels, so it can be moved by a part of a pixel: a drawn pixel is 1.5 of
  // his, and a whole one off shows as a jump.)
  const at = (x, y, c) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const p = (xx, yy) => b.px[(yy * b.w + xx) * 4 + c];
    return (p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy;
  };
  const cost = (dx, dy) => {
    let sum = 0, n = 0;
    for (let v = 0; v < a.h * LINE_UP.top; v += 2) for (let u = 0; u < a.w; u += 2) {
      const i = (v * a.w + u) * 4;
      if (a.px[i + 3] < 200 || !onHat(a, u, v)) continue;
      const ub = u - a.w / 2 + b.w / 2 + dx, vb = v - a.h / 2 + b.h / 2 + dy;
      n++;
      if (ub < 0 || vb < 0 || ub >= b.w - 1 || vb >= b.h - 1 || at(ub, vb, 3) < 200) { sum += 255; continue; }
      sum += Math.min(255, Math.abs(a.px[i] - at(ub, vb, 0)) + Math.abs(a.px[i + 1] - at(ub, vb, 1)) + Math.abs(a.px[i + 2] - at(ub, vb, 2)));
    }
    return sum / n;
  };
  let best = [0, 0], bestCost = Infinity;
  const search = ([cx, cy], reach, step) => {
    for (let dy = cy - reach; dy <= cy + reach + 1e-9; dy += step) for (let dx = cx - reach; dx <= cx + reach + 1e-9; dx += step) {
      const c = cost(dx, dy);
      if (c < bestCost) [best, bestCost] = [[dx, dy], c];
    }
  };
  // (Every LINE_UP.step px out to LINE_UP.reach, then each px round the best, then each quarter px.)
  search([0, 0], LINE_UP.reach, LINE_UP.step);
  search(best, LINE_UP.step, 1);
  search(best, 1, 0.25);
  return best;
}

// lineUp's shift made whole: so a pixel of head a lands on a pixel of head b (with a and b of unlike
// widths or heights, the shift is a whole number and a half).
function wholeShift(a, b, dx, dy) {
  const ox = Math.round(dx + (b.w - a.w) / 2), oy = Math.round(dy + (b.h - a.h) / 2);
  return [ox - (b.w - a.w) / 2, oy - (b.h - a.h) / 2];
}

// Head b with head a's hat on it (a and b of one row; b lined up with a by the whole shift dx, dy): every
// pixel on a's hat copied onto b, and b's own hat taken away where it reaches past a's (within
// HAT_CLEAR px of it, off a's head).
function withHat(a, bare, dx, dy) {
  const hat = new Uint8Array(a.w * a.h), near = new Uint8Array(a.w * a.h);
  // (His hat: its brown, and its dark outline round it, its soft outer edge too: else where b's hat is
  // lower, a's outline would leave a see-through gap.)
  for (let v = 0; v < a.h * HAT_LINE.rows; v++) for (let u = 0; u < a.w; u++) {
    const i = (v * a.w + u) * 4, dark = a.px[i] + a.px[i + 1] + a.px[i + 2] < HAT_LINE.dark;
    if ((a.px[i + 3] >= 128 && onHat(a, u, v)) || (a.px[i + 3] > 0 && dark && nearHat(a, u, v, HAT_LINE.reach))) hat[v * a.w + u] = 1;
  }
  for (let v = 0; v < a.h; v++) for (let u = 0; u < a.w; u++) {
    if (!hat[v * a.w + u]) continue;
    for (let y = Math.max(0, v - HAT_CLEAR); y <= Math.min(a.h - 1, v + HAT_CLEAR); y++) for (let x = Math.max(0, u - HAT_CLEAR); x <= Math.min(a.w - 1, u + HAT_CLEAR); x++) near[y * a.w + x] = 1;
  }
  // (b made bigger, the same on both sides so its middle stays, where a's hat reaches past it: a
  // narrower head would cut its brim's tip off.)
  let reach = [0, 0];
  const ox0 = dx + (bare.w - a.w) / 2, oy0 = dy + (bare.h - a.h) / 2;
  for (let v = 0; v < a.h; v++) for (let u = 0; u < a.w; u++) {
    if (!hat[v * a.w + u]) continue;
    const ub = u + ox0, vb = v + oy0;
    reach = [Math.max(reach[0], -ub, ub - (bare.w - 1)), Math.max(reach[1], -vb, vb - (bare.h - 1))];
  }
  const [padX, padY] = reach.map((r) => Math.ceil(r));
  const b = { ...bare, w: bare.w + 2 * padX, h: bare.h + 2 * padY, px: Buffer.alloc((bare.w + 2 * padX) * (bare.h + 2 * padY) * 4) };
  for (let y = 0; y < bare.h; y++) bare.px.copy(b.px, ((y + padY) * b.w + padX) * 4, y * bare.w * 4, (y + 1) * bare.w * 4);
  const ox = ox0 + padX, oy = oy0 + padY;
  const px = b.px;
  for (let vb = 0; vb < b.h; vb++) for (let ub = 0; ub < b.w; ub++) {
    const u = ub - ox, v = vb - oy, j = (vb * b.w + ub) * 4;
    if (u < 0 || v < 0 || u >= a.w || v >= a.h) continue;
    const k = v * a.w + u, i = k * 4;
    if (hat[k]) a.px.copy(px, j, i, i + 4);
    else if (near[k] && a.px[i + 3] < 128 && v < a.h * HAT_LINE.rows) {
      // (Only what's his own hat or its outline: his fur and whiskers stay.)
      const sum = px[j] + px[j + 1] + px[j + 2];
      if (sum < HAT_LINE.dark || isHat(px[j], px[j + 1], px[j + 2]) || px[j + 3] < 200) px[j + 3] = 0;
    }
  }
  return { ...b, px };
}

// Whether a pixel of a picture is on his hat: hat brown within HAT_NEAR px (so its outline and buckle
// count too).
function onHat({ px, w, h }, u, v) {
  for (let y = Math.max(0, v - HAT_NEAR); y <= Math.min(h - 1, v + HAT_NEAR); y += 2) for (let x = Math.max(0, u - HAT_NEAR); x <= Math.min(w - 1, u + HAT_NEAR); x += 2) {
    const i = (y * w + x) * 4;
    if (px[i + 3] >= 200 && isHat(px[i], px[i + 1], px[i + 2])) return true;
  }
  return false;
}

// Whether a pixel is within `reach` px of his hat's brown.
function nearHat({ px, w, h }, u, v, reach) {
  for (let y = Math.max(0, v - reach); y <= Math.min(h - 1, v + reach); y++) for (let x = Math.max(0, u - reach); x <= Math.min(w - 1, u + reach); x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] >= 200 && isHat(px[i], px[i + 1], px[i + 2])) return true;
  }
  return false;
}

// Where a head's hat brim's left tip is across him (px from his feet's middle), at its place.
function brimTip(piece, place) {
  const { px, w, h } = piece;
  let tip = Infinity;
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] >= 200 && isHat(px[i], px[i + 1], px[i + 2])) { tip = Math.min(tip, x); break; }
  }
  return place.matched.x + (tip - w / 2) * place.size;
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
