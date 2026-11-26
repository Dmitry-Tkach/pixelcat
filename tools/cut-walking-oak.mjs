// Cuts the Walking Oak's animation strips (the owner's ChatGPT pictures in its approved look, boss-v2.png;
// prompts in prompts/autumn-level/hollow-oak/sprites-v2) into frames for the game, in
// public/assets/adventure/autumn/walking-oak/v2. Each move is cut as soon as it's drawn, so it can be
// tried on the preview page (oak-preview.html) one by one.
// A move is either:
// - one picture, images/sprites/walking-oak/v2/<move>.png (or in images/levels/autumn/boss-design, where
//   the owner draws, under its name or another the owner uses, NAMES; the one saved last): a grid of cells (3 x 2, one
//   frame in each, left to right, top row first); or
// - a folder, images/sprites/walking-oak/v2/<move>/, of one picture per frame, in name order.
// For every frame:
// - ChatGPT's faint haze is cleared (as tools/sheetPieces.mjs does), and only the oak is kept: the
//   pixels joined to its biggest piece, and their soft edge, not a loose leaf or a mark;
// - the move is scaled so the oak stands OAK.height px tall (about 7 tiles in the game): its frames'
//   middle height is MOVES[move].height of that (a crouching move is shorter); never bigger than drawn
//   (it says so if it would be);
// - the frames are lined up on one shared canvas by their feet (the ground line) and their legs' middle:
//   a move played on the spot (MOVES[move].spot) has EVERY frame lined up so, so it can't drift or
//   jitter; a move that travels in its cell (a lunge reaches, a leap rises) is lined up as a whole, so
//   its frames keep their places.
// Writes walking-oak.json: each move's frames, whether it loops, its speed, the canvas size and where
// its feet are.
// Run: node tools/cut-walking-oak.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blobs } from './sheetPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.OAK_SRC ?? join(ROOT, 'images', 'sprites', 'walking-oak', 'v2'); // OAK_SRC: try another folder
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'autumn', 'walking-oak', 'v2');
// The moves, as the prompts name them: loop (it repeats) or played once; fps, its speed; spot: played
// on the spot (every frame lined up by its feet and legs); height: its frames' middle height against
// the oak standing (OAK.height); use: which drawn frames it plays, in order (1 is the first drawn), when
// some of them change too much from the others (it's played the calm ones, back and forth).
const MOVES = {
  run: { loop: true, fps: 10, spot: true, height: 0.95 },
  asleep: { loop: true, fps: 5, spot: true, height: 1 },
  // Its frames 1-3 are drawn a little differently from 4-6 (30% changes from 3 to 4): only 4-6 play.
  awake: { loop: true, fps: 4, spot: true, height: 1, use: [4, 5, 6, 5] },
  waking: { loop: false, fps: 7, spot: false, height: 1 },
  smash: { loop: false, fps: 10, spot: false, height: 0.95 },
  leap: { loop: false, fps: 9, spot: false, height: 0.85 },
  lunge: { loop: false, fps: 10, spot: false, height: 0.9 },
  'stop-turn': { loop: false, fps: 9, spot: false, height: 0.95 },
  throw: { loop: false, fps: 10, spot: false, height: 1 },
  'fight-idle': { loop: true, fps: 6, spot: true, height: 0.95 },
  swipe: { loop: false, fps: 10, spot: false, height: 0.95 },
  slam: { loop: false, fps: 10, spot: false, height: 0.95 },
  stuck: { loop: true, fps: 8, spot: true, height: 0.75 },
  'charge-crash': { loop: false, fps: 9, spot: false, height: 0.9 },
  fall: { loop: false, fps: 8, spot: false, height: 0.75 },
  'acorn-shake': { loop: false, fps: 10, spot: true, height: 1 },
  roar: { loop: false, fps: 8, spot: false, height: 0.95 },
  hurt: { loop: false, fps: 10, spot: false, height: 0.95 },
  defeated: { loop: false, fps: 6, spot: false, height: 0.8 },
};
// Other names the owner saves a move under, and the other folder it may be in.
const NAMES = { asleep: ['sleep'], waking: ['wake'], 'stop-turn': ['stop'], 'fight-idle': ['idle'] };
const DESIGN = join(ROOT, 'images', 'levels', 'autumn', 'boss-design');
const GRID = { cols: 3, rows: 2 }; // a move's picture: its cells
// height: px the oak stands (7 tiles of 64 is 448). foot: px of canvas under its feet.
const OAK = { height: 448, foot: 6 };
// HAZE, SOLID: alpha below HAZE is haze, above SOLID the oak, between a soft edge. EDGE: px of soft
// edge kept round the oak's own shape. LEGS: the share of its height, from its feet, whose middle is
// where it's lined up. PAD: clear px round the canvas.
const HAZE = 64, SOLID = 192, EDGE = 3, LEGS = 0.25, PAD = 8;
// How much of the oak changes from each frame to the next, printed for each move, to spot a frame
// ChatGPT redrew differently (it flickers): a pixel has changed when it's the oak in one frame and not
// the other, or its colour differs by more than CHANGED (red + green + blue). A quiet move (asleep)
// should change little; a quick one (the run) a lot.
const CHANGED = 90;
// A picture whose background was cleared by hand (by colour) can keep two flaws, both fixed here:
// - the old white background left in closed-in gaps (between an arm and the body): near-white patches
//   (every channel over WHITE, the channels within GREY of each other) bigger than WHITE_HOLE px are
//   cleared, and near-white pixels on its edge (DEFRINGE passes); the eggs in the nest are smaller;
// - hard edges (no soft pixels at all): its edge pixels are softened, each to the share of solid pixels
//   round it (3 x 3), so it isn't jagged in the game.
const WHITE = 215, GREY = 30, WHITE_HOLE = 300, DEFRINGE = 2;

// A frame's picture, its haze cleared and only the oak kept: { px, w, h, x0, x1, y0, y1, legs }.
function keepOak(data, W, x0c, y0c, cw, ch) {
  const px = Buffer.alloc(cw * ch * 4), alpha = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const from = ((y0c + y) * W + x0c + x) * 4, to = (y * cw + x) * 4;
    data.copy(px, to, from, from + 4);
    const a = Math.max(0, Math.min(255, Math.round(((data[from + 3] - HAZE) * 255) / (SOLID - HAZE))));
    px[to + 3] = a; alpha[y * cw + x] = a;
  }
  cleanHandCut(px, alpha, cw, ch);
  // Only the oak: the solid pixels joined to its biggest piece (a flood fill from it).
  const main = blobs(alpha, cw, ch)[0];
  const oak = new Uint8Array(cw * ch);
  let seed = -1;
  for (let y = main.y0; y <= main.y1 && seed < 0; y++) for (let x = main.x0; x <= main.x1; x++) if (alpha[y * cw + x] >= 128) { seed = y * cw + x; break; }
  // The seed may be a small piece inside the box: flood from it, and if that isn't the main piece's
  // size, try the next solid pixel.
  const flood = (s) => {
    oak.fill(0);
    const stack = [s]; oak[s] = 1; let n = 0;
    while (stack.length) {
      const p = stack.pop(), x = p % cw, y = (p / cw) | 0; n++;
      for (const q of [x > 0 ? p - 1 : -1, x < cw - 1 ? p + 1 : -1, y > 0 ? p - cw : -1, y < ch - 1 ? p + cw : -1]) if (q >= 0 && !oak[q] && alpha[q] >= 128) { oak[q] = 1; stack.push(q); }
    }
    return n;
  };
  for (let s = seed; s < cw * ch; s++) if (alpha[s] >= 128 && flood(s) === main.n) break;
  // Its soft edge: EDGE px round it.
  const kept = oak.slice();
  for (let pass = 0; pass < EDGE; pass++) {
    const grown = kept.slice();
    for (let i = 0; i < cw * ch; i++) {
      if (kept[i]) continue;
      const x = i % cw;
      if ((x > 0 && kept[i - 1]) || (x < cw - 1 && kept[i + 1]) || (i >= cw && kept[i - cw]) || (i + cw < cw * ch && kept[i + cw])) grown[i] = 1;
    }
    kept.set(grown);
  }
  let x0 = cw, x1 = 0, y0 = ch, y1 = 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x;
    if (!kept[i]) { px[i * 4 + 3] = 0; continue; }
    if (oak[i]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  // Its legs' middle: the solid pixels in its lowest quarter.
  const legsTop = y1 - Math.round((y1 - y0) * LEGS);
  let sum = 0, n = 0;
  for (let y = legsTop; y <= y1; y++) for (let x = x0; x <= x1; x++) if (px[(y * cw + x) * 4 + 3] >= 128) { sum += x; n++; }
  return { px, w: cw, h: ch, x0, x1, y0, y1, legs: n ? sum / n : (x0 + x1) / 2 };
}

// Fixes a frame whose background was cleared by hand (see WHITE): its leftover white patches and
// fringe cleared, and, if it has no soft edge pixels at all, its edge softened. px and alpha are changed.
function cleanHandCut(px, alpha, w, h) {
  const n = w * h;
  const whiteish = (i) => alpha[i] > 0 && px[i * 4] > WHITE && px[i * 4 + 1] > WHITE && px[i * 4 + 2] > WHITE
    && Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < GREY;
  const clear = (i) => { alpha[i] = 0; px[i * 4 + 3] = 0; };
  // Big near-white patches.
  const seen = new Uint8Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (seen[s0] || !whiteish(s0)) continue;
    const patch = [s0], stack = [s0]; seen[s0] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && whiteish(j)) { seen[j] = 1; stack.push(j); patch.push(j); }
    }
    if (patch.length > WHITE_HOLE) patch.forEach(clear);
  }
  // Near-white fringe: pixels next to the clear background.
  const edge = (i) => { const x = i % w; return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].some((j) => j < 0 || j >= n || alpha[j] === 0); };
  for (let pass = 0; pass < DEFRINGE; pass++) {
    const fringe = [];
    for (let i = 0; i < n; i++) if (whiteish(i) && edge(i)) fringe.push(i);
    fringe.forEach(clear);
  }
  // Hard edges softened, if it has no soft pixels.
  let soft = 0;
  for (let i = 0; i < n && !soft; i++) if (alpha[i] > 0 && alpha[i] < 255) soft = 1;
  if (soft) return;
  const was = alpha.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!was[i]) continue;
    let solid = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && was[yy * w + xx]) solid++;
    }
    if (solid < 9) { alpha[i] = Math.round((255 * solid) / 9); px[i * 4 + 3] = alpha[i]; }
  }
}

// A move's picture: under its name or the owner's (NAMES), in v2 or boss-design, with or without a
// version (sleep.png, sleep-v1.png...): the one the owner saved last.
function newest(move) {
  const names = [move, ...(NAMES[move] ?? [])];
  for (const dir of [SRC, DESIGN]) {
    if (!existsSync(dir)) continue;
    const found = readdirSync(dir)
      .filter((f) => names.some((n) => new RegExp(`^${n}(?:-v\\d+)?\\.png$`).test(f)))
      .map((f) => join(dir, f))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (found.length) return found[0];
  }
  return null;
}

// A move's frames, from its picture (a grid) or its folder (one picture a frame), or null.
async function framesOf(move) {
  const folder = join(SRC, move);
  const sheet = newest(move);
  const frames = [];
  if (existsSync(folder) && statSync(folder).isDirectory()) {
    for (const f of readdirSync(folder).filter((n) => n.endsWith('.png')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
      const { data, info } = await sharp(join(folder, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      frames.push(keepOak(data, info.width, 0, 0, info.width, info.height));
    }
  } else if (sheet) {
    const { data, info } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const cw = Math.floor(info.width / GRID.cols), ch = Math.floor(info.height / GRID.rows);
    console.log(`${move}: from ${sheet.slice(ROOT.length + 1)}`);
    for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) frames.push(keepOak(data, info.width, c * cw, r * ch, cw, ch));
  }
  return frames.length ? frames : null;
}

const median = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const cut = [];
for (const [name, move] of Object.entries(MOVES)) {
  const drawn = await framesOf(name);
  if (!drawn) continue;
  const frames = move.use ? move.use.map((n) => ({ ...drawn[n - 1] })) : drawn;
  if (move.use) console.log(`${name}: plays its drawn frames ${move.use.join(', ')}`);
  const tall = median(frames.map((f) => f.y1 - f.y0 + 1));
  const scale = (OAK.height * move.height) / tall;
  // Each frame's feet and legs' middle, where it's lined up: its own (a move on the spot), or the
  // move's lowest feet and average legs (a move that travels in its cell).
  const ground = Math.max(...frames.map((f) => f.y1)), middle = frames.reduce((s, f) => s + f.legs, 0) / frames.length;
  for (const f of frames) { f.ground = move.spot ? f.y1 : ground; f.middle = move.spot ? f.legs : middle; }
  console.log(`${name}: ${frames.length} frames, ${frames[0].w} x ${frames[0].h} px each, the oak ${tall} px tall, scaled ${scale.toFixed(2)}${scale > 1.02 ? ' (BIGGER than drawn: ask for it drawn bigger)' : ''}`);
  cut.push({ name, move, frames, scale });
}
if (!cut.length) { console.log(`No moves drawn yet in ${SRC}`); process.exit(0); }

// One canvas for every frame of every move: wide and tall enough for all, its feet OAK.foot px over
// its bottom, its legs in its middle.
let side = 0, up = 0;
for (const { frames, scale } of cut) for (const f of frames) {
  side = Math.max(side, (f.middle - f.x0) * scale, (f.x1 - f.middle) * scale);
  up = Math.max(up, (f.ground - f.y0) * scale);
}
const half = Math.ceil(side) + PAD;
const canvasW = half * 2, canvasH = Math.ceil(up) + OAK.foot + PAD;
const manifest = { frameW: canvasW, frameH: canvasH, footY: canvasH - OAK.foot, anims: {} };
for (const { name, move, frames, scale } of cut) {
  manifest.anims[name] = { frames: frames.length, loop: move.loop, fps: move.fps };
  for (const [i, f] of frames.entries()) {
    const w = Math.round(f.w * scale), h = Math.round(f.h * scale);
    const scaled = await sharp(f.px, { raw: { width: f.w, height: f.h, channels: 4 } }).resize(w, h, { kernel: 'lanczos3' }).png().toBuffer();
    // Where the frame goes: its legs' middle at the canvas's middle, its feet on the feet line.
    const left0 = Math.round(half - f.middle * scale), top0 = Math.round(canvasH - OAK.foot - (f.ground + 1) * scale);
    // Clipped to the canvas (sharp needs every piece inside).
    const cx0 = Math.max(0, -left0), cy0 = Math.max(0, -top0);
    const cwid = Math.min(w - cx0, canvasW - Math.max(0, left0)), chei = Math.min(h - cy0, canvasH - Math.max(0, top0));
    const piece = await sharp(scaled).extract({ left: cx0, top: cy0, width: cwid, height: chei }).png().toBuffer();
    await sharp({ create: { width: canvasW, height: canvasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: piece, left: Math.max(0, left0), top: Math.max(0, top0) }])
      .png({ compressionLevel: 9 }).toFile(join(OUT, `${name}-${i}.png`));
  }
}
// How much each frame changes from the one before (the first from the last, for a loop).
for (const { name, move, frames } of cut) {
  const pics = await Promise.all(frames.map((_, i) => sharp(join(OUT, `${name}-${i}.png`)).raw().toBuffer()));
  const change = (a, b) => {
    let oak = 0, changed = 0;
    for (let k = 0; k < a.length; k += 4) {
      const sa = a[k + 3] > 128, sb = b[k + 3] > 128;
      if (!sa && !sb) continue;
      oak++;
      if (sa !== sb || Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]) > CHANGED) changed++;
    }
    return Math.round((100 * changed) / oak);
  };
  const steps = pics.map((p, i) => (i || move.loop ? `${i ? i : pics.length}>${i + 1}: ${change(pics[(i + pics.length - 1) % pics.length], p)}%` : null)).filter(Boolean);
  console.log(`${name}, how much changes from frame to frame: ${steps.join(', ')}`);
}
writeFileSync(join(OUT, 'walking-oak.json'), JSON.stringify(manifest, null, 2));
console.log(`Walking Oak: ${cut.map((c) => c.name).join(', ')}; ${canvasW} x ${canvasH} frames, feet at ${manifest.footY}, in ${OUT}`);
