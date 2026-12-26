// Finds Sidi's propeller in each of her frames (images/sprites/sidi/frames, cut by tools/cut-sidi.mjs),
// so the game can spin it (systems/adventure/AdventureSidiPropeller.js): the owner found it looked
// still, as each frame draws it as the same blur. In a frame where it spins, the drawing has a
// see-through brass blur over her pack; this finds it (the biggest patch of half-clear brass pixels),
// fits a line through it (the disc it spins in, seen from the side), and writes where its hub and
// tip are, and how thick the disc looks, into src/data/adventure/sidiPropellerFrames.js. Frames with
// no blur (on the ground, or her strike's crisp blades) get nothing: the game shows no spin there.
//
//   node tools/adventure-sidi-propeller.mjs [folder for a review picture]   (part of npm run assets)
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SIDI_MOVES, sidiFrameKey } from '../src/data/adventure/sidi.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FRAMES = join(ROOT, 'images', 'sprites', 'sidi', 'frames');
const OUT = join(ROOT, 'src', 'data', 'adventure', 'sidiPropellerFrames.js');
const REVIEW = process.argv[2];

// What counts as the blur: half-clear (not her solid outline, nor the faint haze round her) and brass
// coloured (red and green high, blue low).
const CLEAR = { min: 20, max: 235 };
const isBrass = (r, g, b) => r > 150 && g > 110 && b < 120 && r >= g && r - b > 80;
const MIN_PIXELS = 60; // a smaller patch is a glint on her pack, not the blur
// The mast is near the blur's inner end (the blade sweeps out from it, away from her head): the hub
// is this share of the way from its outer end to its inner end.
const HUB_SHARE = 0.8;

/** The propeller's blur in one frame: { hub, tip, thick } in the frame's px, or null. */
async function measure(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const brass = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const a = data[i * 4 + 3];
    if (a > CLEAR.min && a < CLEAR.max && isBrass(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) brass[i] = 1;
  }
  // Its biggest joined patch.
  const seen = new Uint8Array(W * H);
  let best = [];
  for (let i = 0; i < W * H; i++) {
    if (!brass[i] || seen[i]) continue;
    const patch = [], queue = [i];
    seen[i] = 1;
    while (queue.length) {
      const j = queue.pop();
      patch.push(j);
      const x = j % W, y = Math.floor(j / W);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy, k = ny * W + nx;
          if (nx >= 0 && nx < W && ny >= 0 && ny < H && brass[k] && !seen[k]) { seen[k] = 1; queue.push(k); }
        }
      }
    }
    if (patch.length > best.length) best = patch;
  }
  if (best.length < MIN_PIXELS) return null;
  // A line through it: y = a + b x, by least squares; and how far its pixels spread from the line.
  const xs = best.map((j) => j % W), ys = best.map((j) => Math.floor(j / W));
  const n = best.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const b = sxx ? sxy / sxx : 0;
  const lineY = (x) => my + b * (x - mx);
  const spread = Math.sqrt(ys.reduce((s, y, i) => s + (y - lineY(xs[i])) ** 2, 0) / n);
  const left = Math.min(...xs), right = Math.max(...xs);
  const hubX = left + (right - left) * HUB_SHARE;
  const r1 = (v) => Math.round(v * 10) / 10;
  return { hub: [r1(hubX), r1(lineY(hubX))], tip: [left, r1(lineY(left))], thick: r1(spread * 2) };
}

const found = {};
const files = readdirSync(FRAMES);
for (const [name, move] of Object.entries(SIDI_MOVES)) {
  if (!move.file) continue;
  for (let frame = 1; frame <= move.frames; frame++) {
    const file = `${name} (${frame}).png`;
    if (!files.includes(file)) continue;
    const at = await measure(join(FRAMES, file));
    if (at) found[sidiFrameKey(name, frame)] = at;
  }
}

writeFileSync(OUT, `// Made by tools/adventure-sidi-propeller.mjs (npm run assets): don't edit by hand.
// Where Sidi's propeller is in each frame she flies in (by its texture key), in the frame's px:
// its hub, the tip of the blade's sweep (away from her head), and how thick its disc looks. The
// game spins it there (systems/adventure/AdventureSidiPropeller.js).
export const SIDI_PROPELLER_FRAMES = {
${Object.entries(found).map(([key, { hub, tip, thick }]) => `  '${key}': { hub: [${hub}], tip: [${tip}], thick: ${thick} },`).join('\n')}
};
`);
console.log(`Sidi's propeller: found in ${Object.keys(found).length} frames`);

// A review picture: each frame it was found in, with its hub (red), tip (blue) and disc line.
if (REVIEW) {
  mkdirSync(REVIEW, { recursive: true });
  const keys = Object.keys(found);
  const cells = [];
  for (const [i, key] of keys.entries()) {
    const [, move, frame] = key.match(/^sidi-(.+)-(\d+)$/);
    const name = Object.keys(SIDI_MOVES).find((m) => m.toLowerCase() === move);
    const { hub, tip, thick } = found[key];
    const svg = `<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
      <line x1="${hub[0]}" y1="${hub[1]}" x2="${tip[0]}" y2="${tip[1]}" stroke="#fff" stroke-width="${thick}" stroke-opacity="0.35"/>
      <circle cx="${hub[0]}" cy="${hub[1]}" r="3" fill="red"/><circle cx="${tip[0]}" cy="${tip[1]}" r="3" fill="blue"/></svg>`;
    const cell = await sharp(join(FRAMES, `${name} (${frame}).png`)).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
    cells.push({ input: cell, left: (i % 10) * 200, top: Math.floor(i / 10) * 200 });
  }
  await sharp({ create: { width: 2000, height: Math.ceil(keys.length / 10) * 200, channels: 4, background: '#246' } })
    .composite(cells).png().toFile(join(REVIEW, 'sidi-propeller.png'));
}
