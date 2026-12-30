// Cuts the geode mine from the owner's sheet, and draws the cracked wall and the blast's ring (data/adventure/geode.js,
// GEODE_ART), at the size they're shown: public/assets/adventure/caves/geode/<name>.png. The sheet is only read.
// Run: node tools/adventure-geode-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GEODE_ART, MINE, WALL, geodePieces } from '../src/data/adventure/geode.js';
import { TILE } from '../src/systems/adventureMap.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', GEODE_ART.path);
mkdirSync(OUT, { recursive: true });
const LINE = '#1a1d4d';
const HAZE = 64; // a pixel fainter than this is the sheet's haze
const FOOT = 407; // the row the mines stand on, on the sheet
const DEFS = `<defs>
  <radialGradient id="stone" cx="0.35" cy="0.25" r="0.9"><stop offset="0" stop-color="#7f8fe0"/><stop offset="0.5" stop-color="#4a56a8"/><stop offset="1" stop-color="#2b2f72"/></radialGradient>
</defs>`;
const save = (name, w, h, inside) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${DEFS}${inside}</svg>`)).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
const poly = (points, fill, line = LINE, width = 2.5) => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" fill="${fill}" stroke="${line}" stroke-width="${width}" stroke-linejoin="round"/>`;

const jobs = [];

// The mine in its four looks: each cut out of its part of the sheet, its foot in the bottom middle of the same size of picture.
const source = join(ROOT, GEODE_ART.file);
const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < data.length; i += 4) if (data[i] < HAZE) data[i] = 0;
const sheet = { raw: { width: info.width, height: info.height, channels: 4 } };
const cut = (box) => sharp(data, sheet).extract(box).png().toBuffer();
const { mine, scale, middles, pieceScale } = GEODE_ART;
const [cw, ch] = [Math.round(mine.w / scale), Math.round(mine.h / scale)];
for (const [look, middle] of Object.entries(middles)) {
  const picture = await cut({ left: middle - Math.floor(cw / 2), top: FOOT - ch, width: cw, height: ch });
  jobs.push(sharp(picture).resize(mine.w, mine.h).png({ compressionLevel: 9 }).toFile(join(OUT, `${look}.png`)));
}

// The flying pieces, under them on the sheet: a row of shell, and a row of crystal, five to each, between the same columns.
const COLUMNS = [40, 335, 645, 925, 1205, 1500];
for (const [kind, top, bottom] of [['shell', 480, 720], ['crystal', 740, 980]]) {
  for (const [i, name] of geodePieces(kind).entries()) {
    const part = await cut({ left: COLUMNS[i], top, width: COLUMNS[i + 1] - COLUMNS[i], height: bottom - top });
    const piece = await sharp(part).trim({ background: '#0000', threshold: 0 }).png().toBuffer({ resolveWithObject: true });
    jobs.push(sharp(piece.data).resize({ width: Math.round(piece.info.width * pieceScale) }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`)));
  }
}

// The ring: how far it reaches.
const size = MINE.blast * 2;
jobs.push(save(GEODE_ART.ring, size, size, `<circle cx="${MINE.blast}" cy="${MINE.blast}" r="${MINE.blast - 3}" fill="#ff4fc8" fill-opacity="0.07" stroke="#ff7fd8" stroke-width="3" stroke-dasharray="18 12"/>`));

// The cracked wall: boulders fitted together, with cracks that show pink.
const [ww, wh] = [WALL.cols * TILE, WALL.rows * TILE];
const boulders = [
  [[2, 2], [62, 2], [70, 40], [50, 58], [2, 52]], [[62, 2], [126, 2], [126, 66], [92, 72], [70, 40]],
  [[2, 52], [50, 58], [60, 100], [30, 122], [2, 112]], [[50, 58], [70, 40], [92, 72], [126, 66], [126, 128], [84, 134], [60, 100]],
  [[2, 112], [30, 122], [44, 190], [2, 190]], [[30, 122], [60, 100], [84, 134], [90, 190], [44, 190]], [[84, 134], [126, 128], [126, 190], [90, 190]],
];
jobs.push(save(GEODE_ART.wall, ww, wh, `${boulders.map((b) => poly(b, 'url(#stone)', LINE, 4)).join('')}<path d="M70 40 L62 70 L74 96 L60 100 M74 96 L88 112 M62 70 L44 78 M84 134 L70 150 L78 170 M30 122 L40 140 M92 72 L104 92" fill="none" stroke="#ff7fd8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`));

await Promise.all(jobs);
console.log(`The geode mines and the cracked wall: ${jobs.length} pictures`);
