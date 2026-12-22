// Cuts the owner's biting traps' sheets (data/adventure/traps.js: the flower, the angry mushroom;
// each kind's `art.sheet`) into their 8 frames for the game. Each sheet is 2 rows of 4 frames.
// Every frame is saved on one canvas size for its kind, its ground (its lowest drawn row) on the
// canvas's bottom and its middle (its ground's, or its body's: `art.alignBy`) in the canvas's
// middle, so the frames swap without the trap moving. All at one scale: the first frame's height is the kind's `budHeight` (as shown).
// A kind can be recoloured (`art.recolor`): its red cap, and the pale spots on it, take new hues.
// The owner's sheet stays as it is.
// It prints each frame's top (px above its feet, as shown), to copy into traps.js `tops`, and, for a
// kind with a cap to bounce off, its dome's shape (`cap.half`, `cap.drop`), measured on its calm frame.
// Run: node tools/adventure-biters-art.mjs [folder for review pictures] (part of npm run assets).
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BITER_KINDS, TRAPS } from '../src/data/adventure/traps.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'wood');
const REVIEW = process.argv[2];
const ROWS = 2, COLS = 4;
// ChatGPT's "solid" pixels are a little see-through (alpha about 250): at SOLID or more, they're
// made fully solid. Below HAZE, a faint haze round the drawing, cleared.
const SOLID = 240, HAZE = 16;
const INK = 128; // alpha that counts as drawn, when measuring
// Measuring a cap's dome: its columns whose top is within this share of the frame's height of its
// peak (lower is the stalk or the grass).
const DOME_SHARE = 0.55;
const GROUND_ROWS = 12; // the bottom rows that find the ground's middle (the grass and stones)
const PAD = 4; // clear px round the canvas, in the sheet's pixels
// The cap, when recolouring: red (hue within CAP_HUE degrees of pure red), strong (saturation at
// least CAP_SAT) and not dark (value at least CAP_VALUE), joined to the red at the drawing's top
// (its first CAP_TOP rows). Its spots: pale (saturation under SPOT_SAT, value over SPOT_VALUE).
const CAP_HUE = 24, CAP_SAT = 0.42, CAP_VALUE = 0.42, CAP_TOP = 30;
const SPOT_SAT = 0.5, SPOT_VALUE = 0.55, SPOT_ON_CAP = 0.3;

// ----- Colours -----

function toHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

function toRgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

// Gives a frame's cap (and its spots) new colours, in place. pixels: RGBA, w x h.
function recolor(pixels, w, h, { capHue, spotHue, spotSat }) {
  const at = (i) => toHsv(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]);
  const solid = (i) => pixels[i * 4 + 3] >= INK;
  const red = (i) => {
    if (!solid(i)) return false;
    const { h: hue, s, v } = at(i);
    return (hue <= CAP_HUE || hue >= 360 - CAP_HUE) && s >= CAP_SAT && v >= CAP_VALUE;
  };
  const neighbours = (i) => {
    const x = i % w, y = (i / w) | 0;
    return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
  };
  // The cap: the red joined to the red at the top of the drawing.
  let top = 0;
  while (top < h && ![...Array(w).keys()].some((x) => solid(top * w + x))) top++;
  const cap = new Uint8Array(w * h);
  const todo = [];
  for (let y = top; y < Math.min(h, top + CAP_TOP); y++) for (let x = 0; x < w; x++) if (red(y * w + x)) { cap[y * w + x] = 1; todo.push(y * w + x); }
  while (todo.length) for (const n of neighbours(todo.pop())) if (n >= 0 && !cap[n] && red(n)) { cap[n] = 1; todo.push(n); }
  // The spots, and the cap's shine: drawn places that aren't cap red but are closed in by the cap
  // all round (the face, the teeth and the stem reach the outside, past the outline).
  const seen = new Uint8Array(w * h);
  const inside = [];
  for (let i = 0; i < w * h; i++) {
    if (cap[i] || seen[i] || !solid(i)) continue;
    const group = [i];
    let closed = true;
    seen[i] = 1;
    for (let k = 0; k < group.length; k++) {
      for (const n of neighbours(group[k])) {
        if (n < 0 || !solid(n)) { closed = false; continue; }
        if (!cap[n] && !seen[n]) { seen[n] = 1; group.push(n); }
      }
    }
    if (closed) inside.push(...group);
  }
  // The spots on the cap's rim touch its outline, so they aren't closed in: a pale patch counts as
  // a spot when at least SPOT_ON_CAP of what's round it is cap (the stem and teeth are mostly
  // round other things).
  const pale = (i) => {
    if (!solid(i) || cap[i]) return false;
    const { s, v } = at(i);
    return s < SPOT_SAT && v > SPOT_VALUE;
  };
  const paleSeen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (paleSeen[i] || !pale(i)) continue;
    const group = [i];
    let onCap = 0, round = 0;
    paleSeen[i] = 1;
    for (let k = 0; k < group.length; k++) {
      for (const n of neighbours(group[k])) {
        if (n >= 0 && pale(n)) {
          if (!paleSeen[n]) { paleSeen[n] = 1; group.push(n); }
          continue;
        }
        round++;
        if (n >= 0 && cap[n]) onCap++;
      }
    }
    if (onCap >= round * SPOT_ON_CAP) inside.push(...group);
  }
  const shift = (i, hue, satAtLeast = 0) => {
    const { s, v } = at(i);
    const [r, g, b] = toRgb(hue, Math.max(s, satAtLeast), v);
    pixels[i * 4] = r; pixels[i * 4 + 1] = g; pixels[i * 4 + 2] = b;
  };
  for (const i of new Set(inside)) {
    const { s, v } = at(i);
    if (s < SPOT_SAT && v > SPOT_VALUE) shift(i, spotHue, spotSat);
    else shift(i, capHue);
  }
  // The cap keeps each pixel's own shade: its hue moves by as much as red moves to capHue.
  for (let i = 0; i < w * h; i++) {
    if (!cap[i]) continue;
    const { h: hue } = at(i);
    const offset = hue > 180 ? hue - 360 : hue;
    shift(i, (capHue + offset + 360) % 360);
  }
}

// A body pixel (at byte `i` of RGBA `pixels`): the cap's red, or the stem's cream. Not the grass's
// green, the stones' grey or the dark outline.
function isBody(pixels, i) {
  const { h, s, v } = toHsv(pixels[i], pixels[i + 1], pixels[i + 2]);
  const red = (h <= CAP_HUE || h >= 360 - CAP_HUE) && s >= CAP_SAT && v >= CAP_VALUE;
  const cream = h >= 15 && h <= 50 && s >= 0.12 && s < SPOT_SAT && v > SPOT_VALUE;
  return red || cream;
}

// ----- Cutting -----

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

async function cutKind(kind, rules) {
  const sheet = join(ROOT, rules.art.sheet);
  if (!existsSync(sheet)) {
    console.log(`No ${kind} sheet (${rules.art.sheet}): it has no pictures yet`);
    return null;
  }
  const { data, info } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] >= SOLID) data[i] = 255;
    else if (data[i] < HAZE) data[i] = 0;
  }
  const alpha = (x, y) => data[(y * W + x) * 4 + 3];
  const rowRuns = runs(H, (y) => { for (let x = 0; x < W; x++) if (alpha(x, y) >= INK) return true; return false; });
  const colRuns = runs(W, (x) => { for (let y = 0; y < H; y++) if (alpha(x, y) >= INK) return true; return false; });
  if (rowRuns.length !== ROWS || colRuns.length !== COLS) {
    throw new Error(`The ${kind} sheet should be ${ROWS} rows of ${COLS}: found ${rowRuns.length} rows and ${colRuns.length} columns`);
  }
  // Each frame: its drawing's box, its ground (lowest drawn row) and its ground's middle.
  const cells = [];
  for (const [y0, y1] of rowRuns) {
    for (const [x0, x1] of colRuns) {
      let top = H, bottom = 0, left = W, right = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (alpha(x, y) < INK) continue;
        top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x);
      }
      // Its middle: by its ground (the grass and stones in its bottom rows), or, with `alignBy:
      // 'body'`, by its body (the middle of its red and its cream: cap and stem), for a sheet whose
      // grass is drawn differently in each frame.
      let sum = 0, n = 0;
      if (rules.art.alignBy === 'body') {
        for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) if (alpha(x, y) >= INK && isBody(data, (y * W + x) * 4)) { sum += x; n++; }
      } else {
        for (let y = bottom - GROUND_ROWS; y <= bottom; y++) for (let x = left; x <= right; x++) if (alpha(x, y) >= INK) { sum += x; n++; }
      }
      cells.push({ top, bottom, left, right, middle: Math.round(sum / n) });
    }
  }
  // One canvas for all: as wide each side of the middle as the widest frame, as tall as the tallest.
  const half = Math.max(...cells.map((c) => Math.max(c.middle - c.left, c.right - c.middle))) + PAD;
  const tall = Math.max(...cells.map((c) => c.bottom - c.top)) + PAD + 1;
  const scale = rules.budHeight / (cells[0].bottom - cells[0].top + 1);
  const shownW = Math.round(half * 2 * scale), shownH = Math.round(tall * scale);
  const tops = [];
  for (const [i, c] of cells.entries()) {
    const canvas = Buffer.alloc(half * 2 * tall * 4);
    for (let y = 0; y < tall; y++) {
      const sy = c.bottom - (tall - 1) + y;
      for (let x = 0; x < half * 2; x++) {
        const sx = c.middle - half + x;
        if (sx < c.left - PAD || sx > c.right + PAD || sy < c.top - PAD || sx < 0 || sx >= W || sy < 0 || sy >= H) continue;
        data.copy(canvas, (y * half * 2 + x) * 4, (sy * W + sx) * 4, (sy * W + sx) * 4 + 4);
      }
    }
    if (rules.art.recolor) recolor(canvas, half * 2, tall, rules.art.recolor);
    // Scaled only once, from the sheet's own pixels, to the size it's shown at.
    await sharp(canvas, { raw: { width: half * 2, height: tall, channels: 4 } })
      .resize(shownW, shownH, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(join(OUT, `${rules.frames[i]}.png`));
    tops.push(Math.round((c.bottom - c.top + 1) * scale));
  }
  console.log(`${kind}: ${rules.frames.length} frames, ${shownW} x ${shownH} px`);
  console.log(`  traps.js ${kind}: size: { w: ${shownW}, h: ${shownH} }, tops: [${tops.join(', ')}]`);
  if (rules.cap) {
    const { half: capHalf, drop } = await measureDome(join(OUT, `${rules.frames[rules.order.calm[0]]}.png`));
    console.log(`  traps.js ${kind}: cap: { half: ${capHalf}, drop: ${drop} }`);
  }
  return { kind, w: shownW, h: shownH };
}

/**
 * A cap's dome, as shown, from a frame: { half (px from its middle to its rim), drop (px its top
 * falls from its peak to its rim) }. Its top in each column (the first drawn pixel that isn't the
 * grass's green), and the curve drop * (dx / half)^2 that fits them best.
 */
async function measureDome(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const tops = [];
  for (let x = 0; x < W; x++) {
    let top = -1;
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4;
      if (data[i + 3] < INK) continue;
      if (!(data[i + 1] > data[i] && data[i + 1] > data[i + 2])) top = y; // not green
      break;
    }
    tops.push(top);
  }
  const peak = Math.min(...tops.filter((t) => t >= 0));
  const drawn = H - peak;
  const dome = tops.map((top, x) => ({ x, top })).filter(({ top }) => top >= 0 && top - peak <= drawn * DOME_SHARE);
  const middle = (dome[0].x + dome.at(-1).x) / 2;
  const half = Math.round((dome.at(-1).x - dome[0].x + 1) / 2);
  // Least squares for k in drop = k * dx^2.
  let up = 0, down = 0;
  for (const { x, top } of dome) { const dx2 = (x - middle) ** 2; up += dx2 * (top - peak); down += dx2 * dx2; }
  return { half, drop: Math.round((up / down) * half * half) };
}

mkdirSync(OUT, { recursive: true });
for (const kind of BITER_KINDS) {
  const rules = TRAPS.wood[kind];
  const cut = await cutKind(kind, rules);
  if (!cut || !REVIEW) continue;
  mkdirSync(REVIEW, { recursive: true });
  const gap = 10;
  const comps = await Promise.all(rules.frames.map(async (name, i) => ({
    input: await sharp(join(OUT, `${name}.png`)).toBuffer(), left: gap + (i % COLS) * (cut.w + gap), top: gap + Math.floor(i / COLS) * (cut.h + gap),
  })));
  const file = join(REVIEW, `${kind}.png`);
  await sharp({ create: { width: gap + COLS * (cut.w + gap), height: gap + ROWS * (cut.h + gap), channels: 4, background: '#7fb8d8' } })
    .composite(comps).png().toFile(file);
  console.log(`Review picture: ${file}`);
}
