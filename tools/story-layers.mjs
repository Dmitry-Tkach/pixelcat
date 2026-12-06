// Cuts the story's paintings into parallax layers, by how far away each part is. A small AI model
// (Depth Anything V2, run on the CPU through onnxruntime-web) guesses the distance of every pixel.
// The painting is then split into bands of distance, from the sky to the front flowers. Each layer is
// filled in behind the nearer layers, so when the camera moves and the layers slide apart, no hole
// shows. The layers come from the one painting, so they always match each other.
// Characters painted into a picture (STORY_PAINTINGS' cutOut) are cut out whole by a second model
// (isnet-anime, made for cartoon characters) and get a layer each, moving with the band their feet
// stand in: by depth alone their feet would go with the ground and their bodies with the next band,
// and tear. Behind them goes the same place painted without them (`behind`), when there is one; in
// front, the owner's drawings of the characters alone (`drawn`, a pose each), fitted over them.
// Objects that must slide on their own (`objects`: houses in front of hills) come from a second
// picture: the painting is the place without them, and an object is where the two pictures differ.
// Pictures of things alone (`props`: a bridge ChatGPT drew on its own) are placed into the painting.
//
// Run: node tools/story-layers.mjs [name ...] (every painting in data/adventure/storyPaintings.js if
// none). Writes into public/assets/adventure/story/opening/<name>: layer-0.webp (farthest) ..
// layer-N.webp (nearest), each cut to what it holds, a cut-out-<who>.webp for each character, and
// layers.json: each layer's place and nearness (0 far, 1 near, which sets how fast it slides), in
// drawing order, and a small depth map. The whole depth map goes beside the models, to look at.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { STORY_PAINTINGS, STORY_SPLITS } from '../src/data/adventure/storyPaintings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/assets/adventure/story/opening');
const CACHE = join(ROOT, 'node_modules/.cache/story-layers');

// The models, downloaded once into node_modules' cache (git ignores it). The depth model (Apache
// 2.0, about 100 MB) and the cut-out model (isnet-anime, Apache 2.0, about 170 MB).
const DEPTH_MODEL = {
  url: 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx',
  path: join(CACHE, 'depth-anything-v2-small.onnx'),
};
const CUT_MODEL = {
  url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-anime.onnx',
  path: join(CACHE, 'isnet-anime.onnx'),
};
// The size the cut-out model looks at (square, as it was trained).
const CUT_SIDE = 1024;
// The size the model looks at: the picture's short side, in pixels (a multiple of 14). Bigger finds
// finer edges but is slower; 518 is what the model was trained on.
const MODEL_SIDE = 938;

// Where the layers split, unless a painting sets its own: STORY_SPLITS (storyPaintings.js).
const SPLITS = STORY_SPLITS;
// How soft each layer's edge is, in depth levels either side of its split: hides the cut's jaggies.
const FEATHER = 3;
// The layers are saved as WebP: painted art keeps its look at this quality, at a fifth of a PNG's
// size, so a shot loads fast. Their edges' see-through stays exact.
const WEBP = { quality: 90, alphaQuality: 100, effort: 6 };
// How far inside a layer, in pixels, the colours it's filled with behind nearer layers are taken
// from: away from its edge, where a cut picks up a little of what's in front.
const FILL_INSET = 4;
// A layer's surface "goes on" under a nearer layer while the depth changes by at most SURFACE_STEP
// levels from one pixel to the next (ground slopes gently; a stone's or a flower's edge jumps), for
// up to SURFACE_REACH pixels: more than the layers ever slide apart.
const SURFACE_STEP = 1.5;
const SURFACE_REACH = 90;
// How far out from a cut-out character, in pixels, its soft edge is kept.
const CUT_EDGE = 3;
// Where a cut-out character's ground is: this many pixels under its feet, this wide.
const FEET_GAP = 6;
const FEET_WIDTH = 40;
// A character's feet: the lowest share of its height, for lining a drawing of it up over it.
const FEET_ROWS = 0.04;
// A cut-out character's pixels must be at least this much as near as the ground under its feet.
const CUT_NEARER = 0.6;
// How far past a character's edge, in pixels, the band behind it covers.
const BEHIND_REACH = 3;
// The painting without the characters is matched to the painting's light over this many pixels
// round each spot: enough to see past the brush strokes, little enough to keep a shadow's edge.
const MATCH_RADIUS = 6;
// A drawing of the characters alone: pixels fainter than this (out of 255) are cleared, and each
// character is kept at this many times its size in the painting, to stay sharp when the camera
// moves in close.
const DRAWN_FAINT = 16;
const DRAWN_SHARPNESS = 2;
// How far past a character's cut-out edge, in pixels, its outline may still tint the painting.
const OUTLINE_REACH = 4;
// How far round a character, in pixels, the painting without it (STORY_PAINTINGS' `behind`) is used
// behind it: more than the layers ever slide apart.
const BEHIND_PLATE = 60;
// An object (STORY_PAINTINGS' `objects`) is where its picture differs from the painting by more
// than OBJECT_DIFF: half the change in the colour round each spot (over OBJECT_AREA pixels) plus half
// the change in its fine detail, the three colours added up. So a gentle change of light over the
// whole picture (ChatGPT's edits shift it a little) isn't taken for an object. Both pictures are
// softened over OBJECT_SOFTEN pixels first, to hide brush strokes a re-saved picture changes. Gaps narrower than
// OBJECT_CLOSE pixels inside it are closed (a window the same colour as the sky behind), and pieces
// smaller than OBJECT_SPECK pixels are dropped (a flower ChatGPT redrew by chance). Its edge fades
// over OBJECT_EDGE pixels.
const OBJECT_DIFF = 45;
const OBJECT_AREA = 12;
const OBJECT_SOFTEN = 1.5;
const OBJECT_CLOSE = 4;
const OBJECT_SPECK = 1500;
const OBJECT_EDGE = 1.2;
// A picture placed into the painting (STORY_PAINTINGS' `props`): ChatGPT's see-through pictures come
// a little see-through all over, with a faint haze round them. Its pixels fainter than PROP_FAINT
// (out of 255) are cleared, and those from PROP_SOLID up made solid.
const PROP_FAINT = 32;
const PROP_SOLID = 200;
// A placed picture's soft shadow (its `shadow`: how dark, 0-1): its own shape, dropped this many of
// its pixels down, blurred over PROP_SHADOW_BLUR, so it sits on the ground instead of floating.
const PROP_SHADOW_DROP = 6;
const PROP_SHADOW_BLUR = 5;
// The water (STORY_PAINTINGS' `water`), found by its colour: blue-green between WATER_HUE degrees,
// at least WATER_SATURATION and WATER_VALUE (0-1) strong, or white foam (less than FOAM_SATURATION,
// over FOAM_VALUE), never in the farthest band (sky and haze are blue too). Only pieces at least
// WATER_PIECE of the biggest one are kept: a blue awning or a bottle is not water. Its edge is
// softened over WATER_EDGE pixels. The game makes it ripple (AdventureStoryWater.js).
const WATER_HUE = [175, 215];
const WATER_SATURATION = 0.3;
const WATER_VALUE = 0.35;
const FOAM_SATURATION = 0.12;
const FOAM_VALUE = 0.88;
const WATER_PIECE = 0.05;
const WATER_EDGE = 1;
// A band with less water than this many pixels gets no water layer (a few glints on a flower).
const WATER_LEAST = 2000;
// The small depth map saved with the layers: this many cells across.
const DEPTH_GRID_COLUMNS = 48;

/** An AI model's session, downloading the model first if it isn't here yet. */
async function session({ url, path }) {
  if (!existsSync(path)) {
    console.log(`Downloading ${url}...`);
    mkdirSync(dirname(path), { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Model download failed: ${res.status}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  const ort = await import(createRequire(import.meta.url).resolve('onnxruntime-web'));
  ort.env.wasm.numThreads = 4;
  return { ort, model: await ort.InferenceSession.create(path) };
}

/** Scales a model's output to 0-255 bytes, its lowest value 0 and its highest 255. */
function toBytes(values) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const out = Buffer.alloc(values.length);
  for (let i = 0; i < values.length; i++) out[i] = Math.round(((values[i] - lo) / (hi - lo)) * 255);
  return out;
}

/** The painting's depth map: one byte a pixel, 255 nearest, at the painting's own size. */
async function depthMap(src, width, height) {
  const { ort, model } = await session(DEPTH_MODEL);
  // The model's input: both sides a multiple of 14, colours normalised as it was trained.
  const k = MODEL_SIDE / Math.min(width, height);
  const W = Math.round((width * k) / 14) * 14;
  const H = Math.round((height * k) / 14) * 14;
  const rgb = await sharp(src).removeAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer();
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * W * H);
  for (let i = 0; i < W * H; i++) {
    for (let c = 0; c < 3; c++) input[c * W * H + i] = (rgb[i * 3 + c] / 255 - mean[c]) / std[c];
  }
  const out = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, H, W]) });
  const grey = toBytes(out[model.outputNames[0]].data);
  return sharp(grey, { raw: { width: W, height: H, channels: 1 } })
    .resize(width, height, { fit: 'fill', kernel: 'cubic' })
    .extractChannel(0)
    .raw()
    .toBuffer();
}

/**
 * A character cut out of the painting: its see-through mask (one byte a pixel, at the painting's
 * size, 0 outside it), from the cut-out model looking at the box round it. Only the biggest piece the
 * model finds is kept, so a bit of stone or flower at the box's edge isn't taken with it.
 */
async function cutOut(src, [left, top, width, height], paintingWidth, paintingHeight) {
  const { ort, model } = await session(CUT_MODEL);
  const N = CUT_SIDE;
  const rgb = await sharp(src).removeAlpha().extract({ left, top, width, height })
    .resize(N, N, { fit: 'fill' }).raw().toBuffer();
  const mean = [0.485, 0.456, 0.406];
  const input = new Float32Array(3 * N * N);
  for (let i = 0; i < N * N; i++) {
    for (let c = 0; c < 3; c++) input[c * N * N + i] = rgb[i * 3 + c] / 255 - mean[c];
  }
  const out = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, N, N]) });
  const small = await sharp(toBytes(out[model.outputNames[0]].data), { raw: { width: N, height: N, channels: 1 } })
    .resize(width, height, { fit: 'fill' }).extractChannel(0).raw().toBuffer();
  // The biggest piece: pixels at least half solid, joined side to side.
  const piece = new Int32Array(width * height).fill(-1);
  const sizes = [];
  for (let start = 0; start < piece.length; start++) {
    if (piece[start] >= 0 || small[start] < 128) continue;
    const id = sizes.length;
    let size = 0;
    const stack = [start];
    piece[start] = id;
    while (stack.length) {
      const p = stack.pop();
      size++;
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < piece.length && piece[q] < 0 && small[q] >= 128) {
          piece[q] = id;
          stack.push(q);
        }
      }
    }
    sizes.push(size);
  }
  const biggest = sizes.indexOf(Math.max(...sizes));
  // Its soft edge: the fainter pixels within CUT_EDGE pixels of the piece.
  const near = shrinkMask(Uint8Array.from(piece, (id) => (id === biggest ? 0 : 1)), width, height, CUT_EDGE);
  const mask = new Uint8Array(paintingWidth * paintingHeight);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (piece[i] === biggest || !near[i]) mask[(top + y) * paintingWidth + left + x] = small[i];
    }
  }
  return mask;
}

/**
 * `plate` with its light and colour shifted to match `painting`: the difference between the two,
 * softened over MATCH_RADIUS pixels where `known` (outside the characters), then spread under the
 * characters from round them, and added on. So the plate keeps its own detail (its grass), but takes
 * the painting's light, and the shadow a character casts carries on into the space behind it.
 */
function matchColours(plate, painting, known, width, height) {
  const n = width * height;
  // Sums over a square, from running totals: the known difference and how many known pixels.
  const W = width + 1;
  const totals = new Float64Array(W * (height + 1) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const i = ((y + 1) * W + x + 1) * 4;
      const up = (y * W + x + 1) * 4;
      const left = ((y + 1) * W + x) * 4;
      const both = (y * W + x) * 4;
      for (let k = 0; k < 4; k++) {
        const v = known[p] ? (k < 3 ? painting[p * 3 + k] - plate[p * 3 + k] : 1) : 0;
        totals[i + k] = v + totals[up + k] + totals[left + k] - totals[both + k];
      }
    }
  }
  const r = MATCH_RADIUS;
  const diff = new Float32Array(n * 3);
  const has = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(height, y + r + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(width, x + r + 1);
      const sum = (k) => totals[(y1 * W + x1) * 4 + k] - totals[(y0 * W + x1) * 4 + k]
        - totals[(y1 * W + x0) * 4 + k] + totals[(y0 * W + x0) * 4 + k];
      const count = sum(3);
      const p = y * width + x;
      if (count < 1 || !known[p]) continue;
      for (let k = 0; k < 3; k++) diff[p * 3 + k] = sum(k) / count;
      has[p] = 1;
    }
  }
  const spread = fillUnknown(diff, 3, has, width, height);
  const out = Buffer.alloc(plate.length);
  for (let i = 0; i < plate.length; i++) out[i] = Math.min(255, Math.max(0, Math.round(plate[i] + spread[i])));
  return out;
}

/**
 * The middle, side to side, of a character's feet: of its solid pixels (`solid(x, y)`) between
 * columns `left` and `right` in the lowest FEET_ROWS share of its `height`, up from row `bottom`.
 */
function feetMiddle(solid, left, right, bottom, height) {
  let lo = Infinity;
  let hi = -Infinity;
  const rows = Math.max(2, Math.round(height * FEET_ROWS));
  for (let y = bottom; y > bottom - rows; y--) {
    for (let x = left; x <= right; x++) {
      if (solid(x, y)) {
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
  }
  return (lo + hi + 1) / 2;
}

/**
 * The characters in a drawing of them alone (on a see-through background), left to right: each
 * one's picture (PNG), cut to it, its size, and its feet's middle in it (feetX). Its `count`
 * biggest pieces are the characters.
 */
async function drawnCharacters(file, count) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  for (let i = 3; i < data.length; i += 4) if (data[i] < DRAWN_FAINT) data[i] = 0;
  const seen = new Uint8Array(W * H);
  const pieces = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || data[start * 4 + 3] < 128) continue;
    const box = { left: W, right: 0, top: H, bottom: 0, size: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = Math.floor(p / W);
      box.size++;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q >= 0 && q < W * H && !seen[q] && data[q * 4 + 3] >= 128) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    pieces.push(box);
  }
  const characters = pieces.sort((a, b) => b.size - a.size).slice(0, count).sort((a, b) => a.left - b.left);
  return Promise.all(characters.map(async ({ left, right, top, bottom }) => {
    // Its box, with its faint edge a couple of pixels round it.
    const l = Math.max(0, left - 2);
    const t = Math.max(0, top - 2);
    const width = Math.min(W, right + 3) - l;
    const height = Math.min(H, bottom + 3) - t;
    const png = await sharp(data, { raw: info }).extract({ left: l, top: t, width, height }).png().toBuffer();
    const feetX = feetMiddle((x, y) => data[(y * W + x) * 4 + 3] >= 128, left, right, bottom, bottom + 1 - top) - l;
    return { png, width, height, feetX };
  }));
}

/** 0 below edge - FEATHER, 1 above edge + FEATHER, smooth between. */
function ramp(v, edge) {
  const t = Math.min(1, Math.max(0, (v - (edge - FEATHER)) / (2 * FEATHER)));
  return t * t * (3 - 2 * t);
}

/**
 * The mask with every set pixel within `r` pixels of an unset one cleared (a square reach): along
 * each row, then each column. Past the picture's edge counts as set, so its border isn't eaten.
 */
function shrinkMask(mask, width, height, r) {
  const along = (src, count, length, index) => {
    const out = new Uint8Array(src.length);
    for (let line = 0; line < count; line++) {
      let lastUnset = -Infinity; // the nearest unset pixel before this one
      const fromLeft = new Float32Array(length);
      for (let i = 0; i < length; i++) {
        if (!src[index(line, i)]) lastUnset = i;
        fromLeft[i] = i - lastUnset;
      }
      let nextUnset = Infinity; // the nearest unset pixel after this one
      for (let i = length - 1; i >= 0; i--) {
        if (!src[index(line, i)]) nextUnset = i;
        out[index(line, i)] = Math.min(fromLeft[i], nextUnset - i) > r ? 1 : 0;
      }
    }
    return out;
  };
  const rows = along(mask, height, width, (y, x) => y * width + x);
  return along(rows, width, height, (x, y) => y * width + x);
}

/** The mask with every unset pixel within `r` pixels of a set one set too (the opposite of shrinking). */
function growMask(mask, width, height, r) {
  return Uint8Array.from(shrinkMask(Uint8Array.from(mask, (v) => 1 - v), width, height, r), (v) => 1 - v);
}

/**
 * An object in the painting, from a picture of the same place with the object in it (the painting is
 * the place without it, painted by brushing the object out in ChatGPT): its see-through mask, one byte
 * a pixel, 0 where the two pictures are the same.
 */
async function objectMask(file, base, width, height) {
  const soft = (input, raw) => sharp(input, raw).removeAlpha().resize(width, height, { fit: 'fill' })
    .blur(OBJECT_SOFTEN).raw().toBuffer();
  const a = await soft(file);
  const b = await soft(base, { raw: { width, height, channels: 3 } });
  const area = (pixels) => sharp(pixels, { raw: { width, height, channels: 3 } }).blur(OBJECT_AREA).raw().toBuffer();
  const aRound = await area(a);
  const bRound = await area(b);
  const n = width * height;
  let mask = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    let d = 0;
    for (let k = p * 3; k < p * 3 + 3; k++) {
      d += Math.abs(aRound[k] - bRound[k]) / 2 + Math.abs((a[k] - aRound[k]) - (b[k] - bRound[k])) / 2;
    }
    mask[p] = d > OBJECT_DIFF ? 1 : 0;
  }
  mask = shrinkMask(growMask(mask, width, height, OBJECT_CLOSE), width, height, OBJECT_CLOSE);
  // Only the pieces big enough to be things.
  const seen = new Uint8Array(n);
  for (let start = 0; start < n; start++) {
    if (seen[start] || !mask[start]) continue;
    const piece = [start];
    seen[start] = 1;
    for (let k = 0; k < piece.length; k++) {
      const p = piece[k];
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < n && !seen[q] && mask[q]) {
          seen[q] = 1;
          piece.push(q);
        }
      }
    }
    if (piece.length < OBJECT_SPECK) for (const p of piece) mask[p] = 0;
  }
  return sharp(Buffer.from(mask.map((v) => v * 255)), { raw: { width, height, channels: 1 } })
    .blur(OBJECT_EDGE).extractChannel(0).raw().toBuffer();
}

/** Whether a colour (0-255 each) is water by WATER_HUE and the rest, or foam. */
function isWater(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const saturation = max ? (max - min) / max : 0;
  if (saturation < FOAM_SATURATION) return max > FOAM_VALUE && b >= r;
  let hue = 0;
  const range = max - min;
  if (max === r / 255) hue = 60 * ((((g - b) / 255) / range) % 6);
  else if (max === g / 255) hue = 60 * (((b - r) / 255) / range + 2);
  else hue = 60 * (((r - g) / 255) / range + 4);
  if (hue < 0) hue += 360;
  return hue >= WATER_HUE[0] && hue <= WATER_HUE[1] && saturation >= WATER_SATURATION && max >= WATER_VALUE;
}

/**
 * The painting's water: one byte a pixel, 255 water, 0 not: water-coloured pixels nearer than the
 * first split, in pieces at least WATER_PIECE of the biggest.
 */
function waterMask(rgb, depth, nearest, width, height) {
  const n = width * height;
  const found = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    found[p] = depth[p] >= nearest && isWater(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2]) ? 1 : 0;
  }
  const piece = new Int32Array(n).fill(-1);
  const sizes = [];
  for (let start = 0; start < n; start++) {
    if (!found[start] || piece[start] >= 0) continue;
    const id = sizes.length;
    const stack = [start];
    piece[start] = id;
    let size = 0;
    while (stack.length) {
      const p = stack.pop();
      size++;
      const x = p % width;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (q >= 0 && q < n && found[q] && piece[q] < 0) {
          piece[q] = id;
          stack.push(q);
        }
      }
    }
    sizes.push(size);
  }
  const least = Math.max(...sizes, 0) * WATER_PIECE;
  return Uint8Array.from(piece, (id) => (id >= 0 && sizes[id] >= least ? 255 : 0));
}

/**
 * The pixels outside `keep` reached from it by steps between neighbours whose depth differs by at
 * most SURFACE_STEP, within SURFACE_REACH steps: the kept surface going on past the layer's edge.
 * It never goes into `blocked` pixels (cut-out characters, which are never part of the ground).
 */
function continuedSurface(keep, depth, width, height, blocked) {
  const reached = new Uint8Array(keep.length);
  let front = [];
  for (let p = 0; p < keep.length; p++) if (keep[p]) front.push(p);
  for (let step = 0; step < SURFACE_REACH && front.length; step++) {
    const next = [];
    for (const p of front) {
      const x = p % width;
      const around = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (const q of around) {
        if (q < 0 || q >= keep.length || keep[q] || reached[q] || blocked[q]) continue;
        if (Math.abs(depth[q] - depth[p]) > SURFACE_STEP) continue;
        reached[q] = 1;
        next.push(q);
      }
    }
    front = next;
  }
  return reached;
}

/**
 * Fills the values (`channels` to a pixel) of the pixels not marked known with colours spread from the known ones ("push-pull"): the
 * picture is halved again and again, averaging only known pixels, then the gaps are filled from the
 * smaller copies on the way back up. Smooth, and never leaves a hole.
 */
function fillUnknown(values, channels, known, width, height) {
  const C = channels;
  const levels = [{ w: width, h: height, c: Float32Array.from(values), a: Float32Array.from(known) }];
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) {
    const { w, h, c, a } = levels.at(-1);
    const nw = Math.max(1, Math.ceil(w / 2));
    const nh = Math.max(1, Math.ceil(h / 2));
    const nc = new Float32Array(nw * nh * C);
    const na = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        let sa = 0;
        const s = new Array(C).fill(0);
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const sx = Math.min(w - 1, x * 2 + dx);
            const sy = Math.min(h - 1, y * 2 + dy);
            const i = sy * w + sx;
            sa += a[i];
            for (let k = 0; k < C; k++) s[k] += c[i * C + k] * a[i];
          }
        }
        const j = y * nw + x;
        na[j] = Math.min(1, sa);
        for (let k = 0; k < C; k++) nc[j * C + k] = sa > 0 ? s[k] / sa : 0;
      }
    }
    levels.push({ w: nw, h: nh, c: nc, a: na });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { w, h, c, a } = levels[l];
    const up = levels[l + 1];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (a[i] >= 1) continue;
        // Bilinear from the smaller copy, blended under what this level knows.
        const fx = Math.min(up.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
        const fy = Math.min(up.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const x1 = Math.min(up.w - 1, x0 + 1);
        const y1 = Math.min(up.h - 1, y0 + 1);
        const tx = fx - x0;
        const ty = fy - y0;
        for (let k = 0; k < C; k++) {
          const v =
            (up.c[(y0 * up.w + x0) * C + k] * (1 - tx) + up.c[(y0 * up.w + x1) * C + k] * tx) *
              (1 - ty) +
            (up.c[(y1 * up.w + x0) * C + k] * (1 - tx) + up.c[(y1 * up.w + x1) * C + k] * tx) * ty;
          c[i * C + k] = c[i * C + k] * a[i] + v * (1 - a[i]);
        }
        a[i] = 1;
      }
    }
  }
  return levels[0].c;
}

/** Cuts one painting into its layers. */
// Colours in Lab (lightness, green-red, blue-yellow): the way people see them, so moving a
// painting's colours there changes its mood (paler, cooler) without strange hues.
const toLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toByte = (c) => {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(v * 255)));
};
const labF = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const labFi = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
function rgbToLab(r, g, b) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const x = labF((0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047);
  const y = labF(0.2126 * lr + 0.7152 * lg + 0.0722 * lb);
  const z = labF((0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function labToRgb(l, a, b) {
  const fy = (l + 16) / 116;
  const x = labFi(fy + a / 500) * 0.95047;
  const y = labFi(fy);
  const z = labFi(fy - b / 200) * 1.08883;
  return [
    toByte(3.2406 * x - 1.5372 * y - 0.4986 * z),
    toByte(-0.9689 * x + 1.8758 * y + 0.0415 * z),
    toByte(0.0557 * x - 0.204 * y + 1.057 * z),
  ];
}
/** Each of Lab's three parts' average and spread over an RGB picture. */
function labStats(rgb) {
  const sum = [0, 0, 0];
  const squares = [0, 0, 0];
  const n = rgb.length / 3;
  for (let p = 0; p < rgb.length; p += 3) {
    const lab = rgbToLab(rgb[p], rgb[p + 1], rgb[p + 2]);
    for (let c = 0; c < 3; c++) {
      sum[c] += lab[c];
      squares[c] += lab[c] * lab[c];
    }
  }
  return sum.map((s, c) => ({ mean: s / n, spread: Math.sqrt(squares[c] / n - (s / n) ** 2) }));
}
/**
 * Moves `rgb`'s colours (in place) `strength` of the way to `like`'s: each Lab part's average and
 * spread made the other's (a colour transfer), so a bright painting takes on a paler one's mood.
 */
function matchLook(rgb, like, strength) {
  const from = labStats(rgb);
  const to = labStats(like);
  for (let p = 0; p < rgb.length; p += 3) {
    const lab = rgbToLab(rgb[p], rgb[p + 1], rgb[p + 2]);
    const moved = lab.map((v, c) => {
      const matched = ((v - from[c].mean) / from[c].spread) * to[c].spread + to[c].mean;
      return v + (matched - v) * strength;
    });
    const out = labToRgb(...moved);
    rgb[p] = out[0];
    rgb[p + 1] = out[1];
    rgb[p + 2] = out[2];
  }
}

async function cutPainting(name, {
  from, cutOut: characters = {}, behind, drawn, sizes = {}, splits = SPLITS, objects = {}, props = {},
  water = false, soften = 0, look,
}) {
  const src = join(ROOT, from);
  const outDir = join(OUT, name);
  mkdirSync(outDir, { recursive: true });
  for (const file of readdirSync(outDir)) rmSync(join(outDir, file)); // no layers left from before
  const { data: rgb, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const n = width * height;
  // Its colours moved toward another painting's (`look`), so the shots match. The models still
  // read the painting as it was drawn.
  if (look) {
    const like = await sharp(join(ROOT, look.like)).removeAlpha().raw().toBuffer();
    matchLook(rgb, like, look.strength ?? 1);
    console.log(`${name}: colours moved ${Math.round((look.strength ?? 1) * 100)}% toward ${look.like}`);
  }
  console.log(`${name}: finding depth in ${from} (${width} x ${height})...`);
  const depth = await depthMap(src, width, height);
  // The whole depth map, to look at, beside the models (not shipped with the game).
  await sharp(depth, { raw: { width, height, channels: 1 } }).png().toFile(join(CACHE, `${name}-depth.png`));

  // The characters, cut out first: the bands leave them out and fill in behind them.
  const cast = [];
  const taken = new Uint8Array(n); // how solid the cut-out characters are at each pixel
  for (const [who, box] of Object.entries(characters)) {
    const mask = await cutOut(src, box, width, height);
    // Its feet: the middle of its lowest solid row. Its nearness: the ground's, just under them.
    let feetY = 0;
    for (let p = 0; p < n; p++) if (mask[p] >= 128) feetY = Math.floor(p / width);
    let left = width;
    let right = 0;
    for (let x = 0; x < width; x++) {
      if (mask[feetY * width + x] >= 128) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    const feetX = Math.round((left + right) / 2);
    // Its whole size in the painting, for fitting a drawing of it there.
    const bounds = { left: width, right: 0, top: height };
    for (let p = 0; p < n; p++) {
      if (mask[p] < 128) continue;
      const x = p % width;
      bounds.left = Math.min(bounds.left, x);
      bounds.right = Math.max(bounds.right, x);
      bounds.top = Math.min(bounds.top, Math.floor(p / width));
    }
    const groundY = Math.min(height - 1, feetY + FEET_GAP);
    let sum = 0;
    let count = 0;
    for (let x = feetX - FEET_WIDTH / 2; x <= feetX + FEET_WIDTH / 2; x++) {
      sum += depth[groundY * width + Math.min(width - 1, Math.max(0, x))];
      count++;
    }
    // Nothing much further away than its feet belongs to it (a far roof the model joined to an ear).
    const ground = sum / count;
    for (let p = 0; p < n; p++) if (mask[p] && depth[p] < ground * CUT_NEARER) mask[p] = 0;
    for (let p = 0; p < n; p++) taken[p] = Math.max(taken[p], mask[p]);
    // The band its feet stand in: it moves with that band, which covers the whole space behind it,
    // so nothing behind it ever peeks out round its edge as the layers slide.
    const band = splits.filter((split) => split <= ground).length;
    cast.push({ who, mask, feet: [feetX, feetY], band, bounds });
  }

  // Behind the characters: the same place painted without them, if there is one, so what shows as
  // the layers part round a character is real painting, not a guess.
  // Its colours are matched to the painting's round each character: the two are painted a little
  // differently (lighter, yellower), which would show as a ring as the layers part.
  const plate = behind
    ? matchColours(
      await sharp(join(ROOT, behind)).removeAlpha().resize(width, height, { fit: 'fill' }).raw().toBuffer(),
      rgb, Uint8Array.from(taken, (a) => (a ? 0 : 1)), width, height,
    )
    : null;
  const nearCast = plate
    ? Uint8Array.from(shrinkMask(Uint8Array.from(taken, (a) => (a ? 0 : 1)), width, height, BEHIND_PLATE), (v) => 1 - v)
    : new Uint8Array(n);

  const layers = [];
  const save = async (file, out) => {
    const { data, info: box } = await sharp(out, { raw: { width, height, channels: 4 } })
      .trim({ threshold: 0, lineArt: false })
      .webp(WEBP)
      .toBuffer({ resolveWithObject: true });
    writeFileSync(join(outDir, file), data);
    return { file, x: -(box.trimOffsetLeft ?? 0), y: -(box.trimOffsetTop ?? 0), width: box.width, height: box.height };
  };

  const edges = [0, ...splits, 256];
  // Round each character, a few pixels out: its outline's last faint pixels, never kept in a band.
  const blocked = Uint8Array.from(
    shrinkMask(Uint8Array.from(taken, (a) => (a ? 0 : 1)), width, height, OUTLINE_REACH),
    (v) => 1 - v,
  );
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i];
    const hi = edges[i + 1];
    const last = i === edges.length - 2;
    // This layer's own pixels keep their colours (`keep`); nearer layers' pixels, and the cut-out
    // characters', are filled with colours spread from well inside it (`source`), never from its
    // soft edge, which mixes in the colours of what's in front.
    const keep = new Uint8Array(n);
    const solid = new Uint8Array(n);
    const alpha = Buffer.alloc(n);
    let sum = 0;
    let count = 0;
    for (let p = 0; p < n; p++) {
      const d = depth[p];
      const own = i === 0 ? 1 : ramp(d, lo);
      const covered = last ? 0 : ramp(d, hi);
      keep[p] = own > 0 && covered < 0.5 && !blocked[p] ? 1 : 0;
      solid[p] = own >= 1 && covered <= 0 && taken[p] === 0 ? 1 : 0;
      alpha[p] = Math.round(own * 255);
      if (d >= lo && d < hi) {
        sum += d;
        count++;
      }
    }
    // The band a character stands in is solid behind all of it, a little past its edge. Nearer bands
    // leave it out: the model may find parts of it nearer than its feet, and those bands would cover
    // it with a fill, though it is drawn just in front of its own band.
    for (const { mask, band } of cast) {
      if (band === i) {
        const outside = shrinkMask(Uint8Array.from(mask, (a) => (a ? 0 : 1)), width, height, BEHIND_REACH);
        for (let p = 0; p < n; p++) if (!outside[p]) alpha[p] = 255;
      } else if (i > band) {
        for (let p = 0; p < n; p++) if (mask[p]) alpha[p] = Math.round(alpha[p] * (1 - mask[p] / 255));
      }
    }
    const source = Float32Array.from(shrinkMask(solid, width, height, FILL_INSET));
    // Behind nearer layers, the painting's own pixels stay where the surface just goes on (the same
    // grass running into the next layer), so no seam shows when the layers part; only what stood in
    // front (a stone, a flower, a character) is filled with spread colours.
    const goesOn = continuedSurface(keep, depth, width, height, blocked);
    const filled = fillUnknown(rgb, 3, source, width, height);
    const out = Buffer.alloc(n * 4);
    for (let p = 0; p < n; p++) {
      const same = keep[p] || goesOn[p];
      for (let k = 0; k < 3; k++) {
        out[p * 4 + k] = same ? rgb[p * 3 + k] : nearCast[p] ? plate[p * 3 + k] : Math.round(filled[p * 3 + k]);
      }
      out[p * 4 + 3] = alpha[p];
    }
    const near = count ? sum / count / 255 : lo / 255;
    // The nearest band, softened like a camera's focus (`soften`: the blur's size, in pixels): the
    // eye reads the front as near and the rest as far.
    const layer = await save(`layer-${i}.webp`, last && soften ? await sharp(out, { raw: { width, height, channels: 4 } })
      .blur(soften).raw().toBuffer() : out);
    layers.push({ ...layer, from: round(lo / 255), near: round(near) });
    console.log(`  ${layer.file}: depth ${lo}-${hi}, nearness ${near.toFixed(3)}`);
  }

  // Each object (`objects`): its pixels from its own picture, in a layer of its own, drawn just in
  // front of the band its ground is in (as a character is). The painting itself is the place without
  // it, so what shows round it as it slides is painted, not filled in.
  for (const [what, file] of Object.entries(objects)) {
    const picture = join(ROOT, file);
    const mask = await objectMask(picture, rgb, width, height);
    const pixels = await sharp(picture).removeAlpha().resize(width, height, { fit: 'fill' }).raw().toBuffer();
    let solidPixels = 0;
    const out = Buffer.alloc(n * 4);
    for (let p = 0; p < n; p++) {
      for (let k = 0; k < 3; k++) out[p * 4 + k] = pixels[p * 3 + k];
      out[p * 4 + 3] = mask[p];
      if (mask[p] >= 128) solidPixels++;
    }
    // It stands on the ground just under its lowest pixels, column by column, and moves with the
    // band that ground is in, so it never drifts on its own ground as the camera moves.
    const under = [];
    for (let x = 0; x < width; x++) {
      let bottom = -1;
      for (let y = height - 1; y >= 0 && bottom < 0; y--) if (mask[y * width + x] >= 128) bottom = y;
      if (bottom >= 0) under.push(depth[Math.min(height - 1, bottom + FEET_GAP) * width + x]);
    }
    under.sort((x, y) => x - y);
    const ground = under[Math.floor(under.length / 2)];
    const band = splits.filter((split) => split <= ground).length;
    const layer = await save(`object-${what}.webp`, out);
    const bandAt = layers.findIndex((l) => l.file === `layer-${band}.webp`);
    const { from, near } = layers[bandAt];
    layers.splice(bandAt + 1, 0, { ...layer, from, near, object: what });
    console.log(`  ${layer.file}: ${solidPixels} pixels, stands on depth ${ground}, in layer-${band}.webp`);
  }

  // Each placed picture (`props`): cut to what it holds, made solid, sized to `width` with its corner
  // at `left`, `top` in the painting, and drawn in front of the band its ground is in (`ground`: a
  // spot in the painting it stands on; it moves with that ground). The painting under it is whole,
  // so what shows round it as it slides is painted.
  for (const [what, {
    from: file, left, top, width: wide, ground: [gx, gy], saturation = 1, brightness = 1, shadow = 0,
  }] of Object.entries(props)) {
    const { data, info } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < data.length; i += 4) {
      data[i] = Math.round(Math.min(1, Math.max(0, (data[i] - PROP_FAINT) / (PROP_SOLID - PROP_FAINT))) * 255);
    }
    // Cut to what it holds once the haze is gone (composited to a buffer first: sharp trims before
    // anything else in one chain).
    const { data: cut, info: box } = await sharp(await sharp(data, { raw: info }).png().toBuffer())
      .trim({ threshold: 0 }).raw().toBuffer({ resolveWithObject: true });
    const tall = Math.round((box.height * wide) / box.width);
    // Its colours brought to the painting's (`saturation`, `brightness`: 1 keeps them).
    const picture = await sharp(await sharp(cut, { raw: box }).resize(wide, tall).png().toBuffer())
      .modulate({ saturation, brightness }).png().toBuffer();
    const pieces = [{ input: picture, left, top }];
    if (shadow) {
      const pad = PROP_SHADOW_BLUR * 3;
      const shape = await sharp(picture).extractChannel(3).raw().toBuffer();
      const dark = Buffer.alloc((wide + pad * 2) * (tall + pad * 2) * 4);
      for (let y = 0; y < tall; y++) {
        for (let x = 0; x < wide; x++) dark[((y + pad) * (wide + pad * 2) + x + pad) * 4 + 3] = Math.round(shape[y * wide + x] * shadow);
      }
      const soft = await sharp(dark, { raw: { width: wide + pad * 2, height: tall + pad * 2, channels: 4 } })
        .blur(PROP_SHADOW_BLUR).png().toBuffer();
      pieces.unshift({ input: soft, left: left - pad, top: top - pad + PROP_SHADOW_DROP });
    }
    const out = await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(pieces).raw().toBuffer();
    const groundDepth = depth[gy * width + gx];
    const band = splits.filter((split) => split <= groundDepth).length;
    const layer = await save(`prop-${what}.webp`, out);
    // After its band and anything already standing in it (an object further back).
    let at = layers.findIndex((l) => l.file === `layer-${band}.webp`);
    const { from: bandFrom, near } = layers[at];
    while (layers[at + 1]?.object || layers[at + 1]?.prop) at++;
    layers.splice(at + 1, 0, { ...layer, from: bandFrom, near, prop: what });
    console.log(`  ${layer.file}: ${wide} x ${tall}, stands on depth ${groundDepth}, in layer-${band}.webp`);
  }

  // The water (`water`), a layer for each band it is in, just in front of that band and behind
  // anything standing in it (a bridge over it, a water wheel): the painting's own water, which the
  // game makes ripple.
  if (water) {
    const found = waterMask(rgb, depth, splits[0], width, height);
    const soft = await sharp(Buffer.from(found), { raw: { width, height, channels: 1 } })
      .blur(WATER_EDGE).extractChannel(0).raw().toBuffer();
    for (let i = 1; i < edges.length - 1; i++) {
      const out = Buffer.alloc(n * 4);
      let count = 0;
      for (let p = 0; p < n; p++) {
        if (!soft[p] || depth[p] < edges[i] || depth[p] >= edges[i + 1]) continue;
        for (let k = 0; k < 3; k++) out[p * 4 + k] = rgb[p * 3 + k];
        out[p * 4 + 3] = soft[p];
        count++;
      }
      if (count < WATER_LEAST) continue;
      const at = layers.findIndex((l) => l.file === `layer-${i}.webp`);
      const { from: bandFrom, near } = layers[at];
      const layer = await save(`water-${i}.webp`, out);
      layers.splice(at + 1, 0, { ...layer, from: bandFrom, near, water: true });
      console.log(`  ${layer.file}: ${count} pixels of water`);
    }
  }

  // Each character's layer, drawn just in front of the band its feet stand in: the owner's own
  // drawings of it if there are any (`drawn`, one for each pose), fitted over it, else its pixels
  // cut from the painting. The first pose is the one it starts in.
  const poseFiles = typeof drawn === 'string' ? { drawn } : drawn ?? {};
  const poseNames = Object.keys(poseFiles);
  const drawingsByPose = {};
  for (const pose of poseNames) drawingsByPose[pose] = await drawnCharacters(join(ROOT, poseFiles[pose]), cast.length);
  const leftToRight = [...cast].sort((a, b) => a.bounds.left - b.bounds.left);
  for (const { who, mask, feet, band, bounds } of cast) {
    let layer;
    const order = leftToRight.findIndex((c) => c.who === who);
    // Where its feet are, side to side, in the painting: the middle of its lowest rows.
    const paintedFeetX = feetMiddle((x, y) => mask[y * width + x] >= 128, bounds.left, bounds.right, feet[1], feet[1] + 1 - bounds.top);
    const poses = {};
    for (const pose of poseNames) {
      const drawing = drawingsByPose[pose][order];
      // As tall as it's painted (times its `sizes`), standing on the same row, its feet over the
      // painted feet.
      const scale = ((feet[1] + 1 - bounds.top) / drawing.height) * (sizes[who] ?? 1);
      const w = Math.round(drawing.width * scale * DRAWN_SHARPNESS);
      const h = Math.round(drawing.height * scale * DRAWN_SHARPNESS);
      const file = pose === poseNames[0] ? `cut-out-${who}.webp` : `cut-out-${who}-${pose}.webp`;
      writeFileSync(join(outDir, file), await sharp(drawing.png).resize(w, h).webp(WEBP).toBuffer());
      const pw = round(drawing.width * scale);
      const ph = round(drawing.height * scale);
      poses[pose] = { file, x: round(paintedFeetX - drawing.feetX * scale), y: round(feet[1] + 1 - ph), width: pw, height: ph };
    }
    if (poseNames.length) {
      layer = { ...poses[poseNames[0]], ...(poseNames.length > 1 ? { pose: poseNames[0], poses } : {}) };
    } else {
      const out = Buffer.alloc(n * 4);
      for (let p = 0; p < n; p++) {
        for (let k = 0; k < 3; k++) out[p * 4 + k] = rgb[p * 3 + k];
        out[p * 4 + 3] = mask[p];
      }
      layer = await save(`cut-out-${who}.webp`, out);
    }
    // In front of its band, and of any character standing further back in it (higher feet).
    const { from, near } = layers.find((l) => l.file === `layer-${band}.webp`);
    let at = layers.indexOf(layers.find((l) => l.file === `layer-${band}.webp`)) + 1;
    while (layers[at]?.who && layers[at].feet[1] < feet[1]) at++;
    layers.splice(at, 0, { ...layer, from, near, who, feet });
    const drawnNote = poseNames.length ? `, drawn: ${poseNames.join(', ')}` : '';
    console.log(`  ${layer.file}: feet at ${feet}, in layer-${band}.webp${drawnNote}`);
  }

  // A small copy of the depth map, nearness 0-1 by cells, so the story can tell how near any spot
  // is (where a character stands, for example) without loading the whole map.
  const grid = [];
  const cell = Math.ceil(width / DEPTH_GRID_COLUMNS);
  for (let gy = 0; gy < height; gy += cell) {
    const row = [];
    for (let gx = 0; gx < width; gx += cell) {
      let s = 0;
      let c = 0;
      for (let y = gy; y < Math.min(height, gy + cell); y++) {
        for (let x = gx; x < Math.min(width, gx + cell); x++) {
          s += depth[y * width + x];
          c++;
        }
      }
      row.push(round(s / c / 255));
    }
    grid.push(row);
  }
  const manifest = { width, height, layers, depth: { cell, grid } };
  writeFileSync(join(outDir, 'layers.json'), `${JSON.stringify(manifest)}\n`);
}

const round = (v) => Number(v.toFixed(3));

const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(STORY_PAINTINGS)) {
  if (!STORY_PAINTINGS[name]) throw new Error(`No painting named ${name} in data/adventure/storyPaintings.js`);
  await cutPainting(name, STORY_PAINTINGS[name]);
}
