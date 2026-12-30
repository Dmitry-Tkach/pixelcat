// Makes the crystal ray puzzle's glass wall from the owner's sheet, as data/adventure/rays.js (RAY_GLASS) says,
// into public/assets/adventure/caves/ray: a pane that repeats down the wall, and the stone and gold ends that hold it. Also
// the shine the game puts over what's lit. (The lifts and cups are adventure-ray-art.mjs's.)
// It only writes its own pictures, so it can be run alone; npm run assets runs it too. The owner's sheet is only read.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAY_ART, RAY_GLASS } from '../src/data/adventure/rays.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', RAY_ART.path);
const { sheet, art, pane, ends } = RAY_GLASS;
const SHEET = join(ROOT, RAY_ART.sheets[sheet]);
const cut = async ([left, top, width, height]) => (await sharp(SHEET).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
const save = (name, data, w, h) => sharp(data, { raw: { width: w, height: h, channels: 4 } }).resize(art[name].w, art[name].h, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
mkdirSync(OUT, { recursive: true });

// ----- The pane -----

// It's painted solid. Each column's own colour, the same all the way down, is the glass, see-through in the middle
// and more solid at its bright sides; what's lighter than that is its streaks of shine, a little more solid. The
// streaks fade out at the picture's top and bottom, so it repeats with no join.
const SEEN = { middle: 0.3, side: 0.85, sideWide: 20, sideSoft: 14, streak: 0.012, most: 0.6, fade: 70 };
{
  const [, , w, h] = pane;
  const data = await cut(pane);
  for (let x = 0; x < w; x++) {
    const middle = (c) => { // the column's usual value: half its pixels are lower, half higher
      const values = Array.from({ length: h }, (_, y) => data[(y * w + x) * 4 + c]).sort((a, b) => a - b);
      return values[h >> 1];
    };
    const own = [0, 1, 2].map(middle), drawn = middle(3) / 255;
    const fromSide = Math.min(x, w - 1 - x);
    const side = Math.max(0, Math.min(1, 1 - (fromSide - SEEN.sideWide) / SEEN.sideSoft));
    const alpha = SEEN.middle + (SEEN.side - SEEN.middle) * side;
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      const fade = Math.min(1, y / SEEN.fade, (h - 1 - y) / SEEN.fade);
      const lighter = Math.max(0, [0, 1, 2].reduce((sum, c) => sum + data[i + c] - own[c], 0) / 3) * fade;
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(own[c] + (data[i + c] - own[c]) * fade);
      data[i + 3] = Math.round(255 * drawn * Math.max(alpha, Math.min(SEEN.most, alpha + lighter * SEEN.streak)));
    }
  }
  await save('glass', data, w, h);
}

// ----- Its ends -----

// The pane drawn between an end's stones is cleared, from the row where the pane alone goes on (`from`): the pane above shows there.
const isPane = (r, g, b) => (b > 170 && g - r > 60) || (g > 235 && b > 240);
const HAZE = 128;
for (const [name, { box, from }] of Object.entries(ends)) {
  const [, top, w, h] = box;
  const data = await cut(box);
  const stack = Array.from({ length: w }, (_, x) => (from - top) * w + x);
  const seen = new Uint8Array(w * h);
  while (stack.length) {
    const p = stack.pop(), i = p * 4;
    if (seen[p] || (data[i + 3] > HAZE && !isPane(data[i], data[i + 1], data[i + 2]))) continue;
    seen[p] = 1;
    const x = p % w;
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < w * h && !seen[q]) stack.push(q);
  }
  for (let p = 0; p < w * h; p++) if (seen[p] || data[p * 4 + 3] < HAZE) data[p * 4 + 3] = 0;
  await save(name, data, w, h);
}

// ----- The shine -----

// The shine round a lit crystal, fading to nothing well inside its picture, so no edge cuts it: the game puts it
// over whatever is lit.
const { w, h } = art.glow;
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs><radialGradient id="glow">${[[0, 0.8], [0.25, 0.45], [0.5, 0.18], [0.75, 0.05], [1, 0]].map(([at, a]) => `<stop offset="${at}" stop-color="#7ff0ff" stop-opacity="${a}"/>`).join('')}</radialGradient></defs>
  <circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - 2}" fill="url(#glow)"/></svg>`)).png({ compressionLevel: 9 }).toFile(join(OUT, 'glow.png'));
console.log(`The ray puzzle's glass: ${Object.keys(art).length} pictures`);
