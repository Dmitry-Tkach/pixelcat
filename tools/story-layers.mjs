// Cuts one painting of the story's opening into parallax layers, by how far away each part is.
// A small AI model (Depth Anything V2, run on the CPU through onnxruntime-web) guesses the distance of
// every pixel. The painting is then split into bands of distance, from the sky to the front flowers.
// Each layer is filled in behind the nearer layers, so when the camera moves and the layers slide
// apart, no hole shows. The layers come from the one painting, so they always match each other.
//
// Run: node tools/story-layers.mjs <painting.png> <out-folder>
// For the opening: node tools/story-layers.mjs images/story/opening/willage-day.png
//   public/assets/adventure/story/opening/village-day
// Writes layer-0.webp (farthest) .. layer-N.webp (nearest), each cut to what it holds, and layers.json:
// each layer's place and nearness (0 far, 1 near, which sets how fast it slides), and a small depth
// map. The whole depth map goes beside the model, to look at.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// The depth model: downloaded once into node_modules' cache (git ignores it), about 100 MB.
const MODEL_URL =
  'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx';
const MODEL_PATH = join(ROOT, 'node_modules/.cache/story-layers/depth-anything-v2-small.onnx');
// The size the model looks at: the picture's short side, in pixels (a multiple of 14). Bigger finds
// finer edges but is slower; 518 is what the model was trained on.
const MODEL_SIDE = 938;

// Where the layers split, on the depth map's scale (0 = farthest, 255 = nearest). The scale is
// "nearness", so the far half of the world is squeezed into small numbers: hills and sky are 0-4.
// Each number starts a new, nearer layer.
const SPLITS = [5, 18, 40, 80, 190];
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
// The small depth map saved with the layers: this many cells across.
const DEPTH_GRID_COLUMNS = 48;

/** The painting's depth map: one byte a pixel, 255 nearest, at the painting's own size. */
async function depthMap(src, width, height) {
  if (!existsSync(MODEL_PATH)) {
    console.log('Downloading the depth model (about 100 MB)...');
    mkdirSync(dirname(MODEL_PATH), { recursive: true });
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`Model download failed: ${res.status}`);
    writeFileSync(MODEL_PATH, Buffer.from(await res.arrayBuffer()));
  }
  const ort = await import(createRequire(import.meta.url).resolve('onnxruntime-web'));
  ort.env.wasm.numThreads = 4;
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
  const session = await ort.InferenceSession.create(MODEL_PATH);
  const out = await session.run({
    [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, H, W]),
  });
  const d = out[session.outputNames[0]].data;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of d) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const grey = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) grey[i] = Math.round(((d[i] - lo) / (hi - lo)) * 255);
  return sharp(grey, { raw: { width: W, height: H, channels: 1 } })
    .resize(width, height, { fit: 'fill', kernel: 'cubic' })
    .extractChannel(0)
    .raw()
    .toBuffer();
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

/**
 * The pixels outside `keep` reached from it by steps between neighbours whose depth differs by at
 * most SURFACE_STEP, within SURFACE_REACH steps: the kept surface going on past the layer's edge.
 */
function continuedSurface(keep, depth, width, height) {
  const reached = new Uint8Array(keep.length);
  let front = [];
  for (let p = 0; p < keep.length; p++) if (keep[p]) front.push(p);
  for (let step = 0; step < SURFACE_REACH && front.length; step++) {
    const next = [];
    for (const p of front) {
      const x = p % width;
      const around = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width];
      for (const q of around) {
        if (q < 0 || q >= keep.length || keep[q] || reached[q]) continue;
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

async function main() {
  const [src, outDir] = process.argv.slice(2);
  if (!src || !outDir) throw new Error('Run: node tools/story-layers.mjs <painting.png> <out-folder>');
  mkdirSync(outDir, { recursive: true });
  const { data: rgb, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const n = width * height;
  console.log(`Finding depth in ${src} (${width} x ${height})...`);
  const depth = await depthMap(src, width, height);
  // The whole depth map, to look at, beside the model (not shipped with the game).
  await sharp(depth, { raw: { width, height, channels: 1 } })
    .png()
    .toFile(join(dirname(MODEL_PATH), `${basename(outDir)}-depth.png`));

  const edges = [0, ...SPLITS, 256];
  const layers = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = edges[i];
    const hi = edges[i + 1];
    const last = i === edges.length - 2;
    // This layer's own pixels keep their colours (`keep`); nearer layers' pixels are filled with
    // colours spread from well inside it (`source`), never from its soft edge, which mixes in the
    // colours of what's in front.
    const keep = new Uint8Array(n);
    const solid = new Uint8Array(n);
    const alpha = Buffer.alloc(n);
    let sum = 0;
    let count = 0;
    for (let p = 0; p < n; p++) {
      const d = depth[p];
      const own = i === 0 ? 1 : ramp(d, lo);
      const covered = last ? 0 : ramp(d, hi);
      keep[p] = own > 0 && covered < 0.5 ? 1 : 0;
      solid[p] = own >= 1 && covered <= 0 ? 1 : 0;
      alpha[p] = Math.round(own * 255);
      if (d >= lo && d < hi) {
        sum += d;
        count++;
      }
    }
    const source = Float32Array.from(shrinkMask(solid, width, height, FILL_INSET));
    // Behind nearer layers, the painting's own pixels stay where the surface just goes on (the same
    // grass running into the next layer), so no seam shows when the layers part; only what stood in
    // front (a stone, a flower) is filled with spread colours.
    const goesOn = continuedSurface(keep, depth, width, height);
    const filled = fillUnknown(rgb, 3, source, width, height);
    const out = Buffer.alloc(n * 4);
    for (let p = 0; p < n; p++) {
      const same = keep[p] || goesOn[p];
      for (let k = 0; k < 3; k++) out[p * 4 + k] = same ? rgb[p * 3 + k] : Math.round(filled[p * 3 + k]);
      out[p * 4 + 3] = alpha[p];
    }
    // Only the part of the layer with anything in it is kept, with its place in the painting.
    const file = `layer-${i}.webp`;
    const { data: png, info: box } = await sharp(out, { raw: { width, height, channels: 4 } })
      .trim({ threshold: 0, lineArt: false })
      .webp(WEBP)
      .toBuffer({ resolveWithObject: true });
    writeFileSync(join(outDir, file), png);
    const x = -(box.trimOffsetLeft ?? 0);
    const y = -(box.trimOffsetTop ?? 0);
    const near = count ? sum / count / 255 : lo / 255;
    layers.push({ file, x, y, width: box.width, height: box.height, from: Number((lo / 255).toFixed(3)), near: Number(near.toFixed(3)) });
    console.log(`  ${file}: depth ${lo}-${hi}, nearness ${near.toFixed(3)}, at ${x},${y} ${box.width}x${box.height}`);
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
      row.push(Number((s / c / 255).toFixed(3)));
    }
    grid.push(row);
  }
  const manifest = { width, height, layers, depth: { cell, grid } };
  writeFileSync(join(outDir, 'layers.json'), `${JSON.stringify(manifest)}\n`);
}

await main();
