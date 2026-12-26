// Shows where a painting's layer splits run through it, to check that none cuts an object in two
// (its halves slide apart as the camera moves, and show twice). Each split is painted over the
// darkened painting in its own colour, as a band ±BAND depth levels round it: it should run only
// through open ground, sky or haze, never through a house, a bridge, a stone or a tree trunk.
// It can also print an object's depths, to choose splits that miss it.
//
// Run after tools/story-layers.mjs has cut the painting (it reads its saved depth map):
//   node tools/story-cuts.mjs <painting> [5,18,40,...]   the splits to show (else the painting's own)
//   node tools/story-cuts.mjs <painting> --box name=left,top,right,bottom [--box ...]
// Writes images/story/opening/preview/<painting>-cuts.png. The colours, split by split: red,
// magenta, cyan, yellow, blue, green.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { STORY_PAINTINGS, STORY_SPLITS } from '../src/data/adventure/storyPaintings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PREVIEW = join(ROOT, 'images/story/opening/preview');
// How wide each split's band is drawn, in depth levels either side: a little wider than the layers'
// soft edge (story-layers.mjs FEATHER), which is where an object shows twice.
const BAND = 4;
// How dark the painting is drawn under the bands, so they stand out.
const DIM = 0.45;
const COLOURS = [[255, 0, 0], [255, 0, 255], [0, 255, 255], [255, 255, 0], [0, 0, 255], [0, 255, 0]];

const [name, ...args] = process.argv.slice(2);
const painting = STORY_PAINTINGS[name];
if (!painting) throw new Error(`No painting named ${name} in data/adventure/storyPaintings.js`);
const boxes = [];
let splits = painting.splits ?? STORY_SPLITS;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--box') {
    const [label, numbers] = args[++i].split('=');
    boxes.push({ label, box: numbers.split(',').map(Number) });
  } else {
    splits = args[i].split(',').map(Number);
  }
}

const depthFile = join(ROOT, `node_modules/.cache/story-layers/${name}-depth.png`);
const { data: depth, info } = await sharp(depthFile).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;

// An object's depths: the 5th, 25th, 50th, 75th and 95th in a hundred, over its box. A split
// between the 95th of the objects behind and the 5th of those in front misses them all.
for (const { label, box: [left, top, right, bottom] } of boxes) {
  const values = [];
  for (let y = top; y < Math.min(bottom, height); y++) {
    for (let x = left; x < Math.min(right, width); x++) values.push(depth[y * width + x]);
  }
  values.sort((a, b) => a - b);
  const at = (f) => values[Math.floor(f * (values.length - 1))];
  console.log(`${label.padEnd(16)} ${[0.05, 0.25, 0.5, 0.75, 0.95].map(at).join('  ')}`);
}

const { data: rgb } = await sharp(join(ROOT, painting.from)).removeAlpha().resize(width, height, { fit: 'fill' })
  .raw().toBuffer({ resolveWithObject: true });
for (let p = 0; p < width * height; p++) {
  for (let k = 0; k < 3; k++) rgb[p * 3 + k] *= DIM;
  splits.forEach((split, i) => {
    if (Math.abs(depth[p] - split) <= BAND) for (let k = 0; k < 3; k++) rgb[p * 3 + k] = COLOURS[i % COLOURS.length][k];
  });
}
mkdirSync(PREVIEW, { recursive: true });
const out = join(PREVIEW, `${name}-cuts.png`);
await sharp(rgb, { raw: { width, height, channels: 3 } }).png().toFile(out);
console.log(`splits ${splits.join(', ')}: ${out}`);
