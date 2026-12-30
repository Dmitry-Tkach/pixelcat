// Draws the geode mines' STAND-IN pictures and the cracked wall (data/adventure/geode.js, GEODE_ART), at the size they're
// shown: public/assets/adventure/caves/geode/<name>.png. The owner's sheet will take the mine's place
// (prompts/crystal-cave/traps/02-geode-mine.md).
// Run: node tools/adventure-geode-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GEODE_ART, MINE, WALL, geodePieces } from '../src/data/adventure/geode.js';
import { TILE } from '../src/systems/adventureMap.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', GEODE_ART.path);
mkdirSync(OUT, { recursive: true });
const LINE = '#1a1d4d', PINK_LINE = '#7a1470';
const DEFS = `<defs>
  <radialGradient id="stone" cx="0.35" cy="0.25" r="0.9"><stop offset="0" stop-color="#7f8fe0"/><stop offset="0.5" stop-color="#4a56a8"/><stop offset="1" stop-color="#2b2f72"/></radialGradient>
  <linearGradient id="pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe3f8"/><stop offset="0.4" stop-color="#ff6fd6"/><stop offset="1" stop-color="#a81f98"/></linearGradient>
  <linearGradient id="dull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6aa8"/><stop offset="1" stop-color="#4a2f6e"/></linearGradient>
  <radialGradient id="light"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#ff8fe0"/><stop offset="1" stop-color="#e02fae"/></radialGradient>
</defs>`;
const save = (name, w, h, inside) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${DEFS}${inside}</svg>`)).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
const poly = (points, fill, line = LINE, width = 2.5) => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" fill="${fill}" stroke="${line}" stroke-width="${width}" stroke-linejoin="round"/>`;
const moved = (dx, dy, deg, inside) => `<g transform="translate(${dx} ${dy}) rotate(${deg} 55 50)">${inside}</g>`;

// The stone, in a 110 by 100 picture, flat at the bottom: its lower half, and its upper half in three parts, which meet along a zigzag.
const { w, h } = GEODE_ART.mine;
const lower = poly([[14, 62], [26, 66], [36, 58], [50, 68], [62, 59], [76, 67], [86, 58], [97, 62], [95, 78], [84, 98], [27, 98], [16, 80]], 'url(#stone)');
const upper = [
  poly([[14, 62], [26, 66], [36, 58], [42, 28], [30, 32], [18, 46]], 'url(#stone)'),
  poly([[36, 58], [50, 68], [62, 59], [74, 27], [57, 23], [42, 28]], 'url(#stone)'),
  poly([[62, 59], [76, 67], [86, 58], [97, 62], [92, 44], [74, 27]], 'url(#stone)'),
];
const spots = '<path d="M30 78 l10 4 M66 82 l12 -3 M52 90 l8 1" stroke="#8f9ce6" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>';
const crystals = (list, fill, line) => list.map(([x, top, foot, half]) => poly([[x, top], [x + half, top + half * 1.6], [x + half * 0.8, foot], [x - half * 0.8, foot], [x - half, top + half * 1.6]], fill, line, 2)).join('');
const jobs = [
  save('asleep', w, h, `${upper.join('')}${lower}${spots}<path d="M14 62 L26 66 L36 58 L50 68 L62 59 L76 67 L86 58 L97 62" fill="none" stroke="#c03f9f" stroke-width="2"/>`),
  save('awake', w, h, `<ellipse cx="55" cy="60" rx="38" ry="14" fill="url(#light)"/>${crystals([[34, 44, 68, 5], [56, 42, 70, 6], [78, 44, 68, 5]], 'url(#pink)', PINK_LINE)}${moved(-2, -9, -4, upper[0])}${moved(0, -11, 0, upper[1])}${moved(2, -9, 4, upper[2])}${lower}${spots}`),
  save('ready', w, h, `<ellipse cx="55" cy="58" rx="42" ry="24" fill="url(#light)"/>${moved(-8, -8, -26, upper[0])}${moved(0, -22, 0, upper[1])}${moved(8, -8, 26, upper[2])}${crystals([[22, 34, 72, 7], [40, 24, 74, 8], [70, 24, 74, 8], [88, 34, 72, 7], [55, 14, 76, 10]], 'url(#pink)', PINK_LINE)}${lower}${spots}`),
  save('after', w, h, `${crystals([[34, 56, 80, 6], [56, 60, 82, 6], [76, 54, 80, 6]], 'url(#dull)', '#2f1d4a')}${lower}${spots}`),
];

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

// The flying pieces.
const SHAPES = [[[2, 22], [14, 2], [34, 10], [30, 28]], [[2, 8], [26, 2], [36, 20], [14, 30]], [[6, 2], [30, 8], [26, 30], [2, 20]], [[2, 14], [18, 2], [34, 24], [10, 32]], [[4, 4], [24, 2], [20, 26], [2, 24]]];
geodePieces('shell').forEach((name, i) => jobs.push(save(name, 38, 34, poly(SHAPES[i], 'url(#stone)'))));
geodePieces('crystal').forEach((name, i) => jobs.push(save(name, 18 + i * 2, 34, poly([[9 + i, 2], [16 + i, 14], [11 + i, 32], [3 + i, 16]], 'url(#pink)', PINK_LINE, 2))));
await Promise.all(jobs);
console.log(`The geode mines' stand-ins and the cracked wall: ${jobs.length} pictures`);
