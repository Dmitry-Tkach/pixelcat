// Cuts the resonance crystal's three looks and its wave's three steps from the owner's sheet (data/adventure/resonance.js,
// RESONANCE_ART), at the size they're shown: public/assets/adventure/caves/resonance/<name>.png. The sheet is only read.
// Run: node tools/adventure-resonance-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESONANCE_ART } from '../src/data/adventure/resonance.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { file, path, looks, foot, scale, crystal, waves, tip, waveScale, wave } = RESONANCE_ART;
const OUT = join(ROOT, 'public', path);
const HAZE = 24; // a pixel fainter than this is the sheet's haze; the ringing crystal's own soft light is kept
mkdirSync(OUT, { recursive: true });

const { data, info } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < data.length; i += 4) if (data[i] < HAZE) data[i] = 0;
// A picture w by h as shown, from the part of the sheet whose bottom right corner is at (right, bottom).
const cut = async (name, { w, h }, by, right, bottom) => {
  const [width, height] = [Math.round(w / by), Math.round(h / by)];
  const part = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: right - width, top: bottom - height, width, height }).png().toBuffer();
  await sharp(part).resize(w, h).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
};
for (const [name, middle] of Object.entries(looks)) await cut(name, crystal, scale, middle + Math.round(crystal.w / scale / 2), foot);
for (const [name, floor] of Object.entries(waves)) await cut(name, wave, waveScale, tip, floor);
console.log(`The resonance crystal: ${Object.keys(looks).length} looks and ${Object.keys(waves).length} steps of its wave`);
