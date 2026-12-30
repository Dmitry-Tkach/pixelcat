// Draws the crystal eruption's STAND-IN pictures (data/adventure/eruption.js, ERUPTION_ART), at the size they're shown:
// public/assets/adventure/caves/eruption/<name>.png. The owner's sheet will take their place
// (prompts/crystal-cave/traps/04-crystal-eruption.md).
// Run: node tools/adventure-eruption-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ERUPTION_ART, pieceName } from '../src/data/adventure/eruption.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', ERUPTION_ART.path);
mkdirSync(OUT, { recursive: true });
const { w, h } = ERUPTION_ART.crystal;
const LINE = { sharp: '#5a0f6e', flat: '#1c6b34' };
const DEFS = `<defs>
  <linearGradient id="sl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9fa"/><stop offset="0.16" stop-color="#ff8fe0"/><stop offset="0.5" stop-color="#f03fb8"/><stop offset="1" stop-color="#5b1a8c"/></linearGradient>
  <linearGradient id="sd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc4ef"/><stop offset="0.16" stop-color="#e93fb4"/><stop offset="0.5" stop-color="#b41f97"/><stop offset="1" stop-color="#3b1068"/></linearGradient>
  <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ff9e"/><stop offset="0.45" stop-color="#5fdc6a"/><stop offset="1" stop-color="#1f7a48"/></linearGradient>
  <linearGradient id="fd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe880"/><stop offset="0.45" stop-color="#35b255"/><stop offset="1" stop-color="#145a38"/></linearGradient>
</defs>`;
const save = (name, width, height, inside) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${DEFS}${inside}</svg>`)).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
const poly = (points, fill, line = 'none') => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" fill="${fill}" stroke="${line}" stroke-width="2.5" stroke-linejoin="round"/>`;

// One pointed crystal: its foot at x, its point at (tip, top), `half` its width each way; a light side and a dark one.
const spike = (x, tip, top, half) => {
  const neck = top + half * 2.6, lean = (tip - x) * 0.8;
  const left = [x + lean - half, neck], right = [x + lean + half, neck], ridge = [x + lean + half * 0.15, neck + half * 0.5];
  return poly([[tip, top], right, [x + half * 0.7, h], [x - half * 0.7, h], left], 'url(#sl)', LINE.sharp)
    + poly([[tip, top], right, [x + half * 0.7, h], [x + half * 0.1, h], ridge], 'url(#sd)')
    + `<path d="M${tip} ${top + 4} L${ridge.join(' ')} L${x + half * 0.1} ${h}" fill="none" stroke="#ffd9f6" stroke-width="1.6" opacity="0.8"/>`;
};
const BUNCHES = [
  [[24, 10, 78, 9], [86, 100, 62, 10], [40, 34, 34, 12], [70, 76, 30, 11], [55, 55, 4, 14]],
  [[22, 8, 52, 10], [88, 102, 84, 9], [72, 82, 26, 12], [38, 32, 44, 11], [54, 58, 4, 14]],
  [[26, 14, 66, 10], [84, 98, 46, 11], [66, 70, 40, 11], [42, 38, 4, 14], [55, 56, 60, 10]],
];
const jobs = BUNCHES.map((bunch, i) => save(ERUPTION_ART.sharp[i], w, h, bunch.map((s) => spike(...s)).join('')));

// The flat one: a six-sided column with a wide, level top.
const column = (cracks) => poly([[10, 16], [w - 10, 16], [w - 18, h], [18, h]], 'url(#fl)', LINE.flat)
  + poly([[70, 16], [w - 10, 16], [w - 18, h], [68, h]], 'url(#fd)')
  + '<path d="M38 18 L40 210 M70 18 L68 210" stroke="#d8ffc4" stroke-width="1.6" opacity="0.7"/>'
  + `<rect x="2" y="2" width="${w - 4}" height="16" rx="4" fill="#d9ffbf" stroke="${LINE.flat}" stroke-width="2.5"/>`
  + (cracks ? '<path d="M54 18 L46 44 L60 66 L42 92 L56 118 M46 44 L24 58 M60 66 L88 78 M42 92 L22 104 M56 118 L82 132" fill="none" stroke="#f6fff0" stroke-width="3" stroke-linejoin="round"/>' : '');
jobs.push(save(ERUPTION_ART.flat, w, h, column(false)), save(ERUPTION_ART.cracked, w, h, column(true)));

// The warnings: light in the floor's cracks, and the first tips.
const { w: ww, h: wh } = ERUPTION_ART.warning;
const cracks = (light, pale) => [[light, 7], [pale, 3]].map(([c, s]) => `<path d="M8 32 L30 27 L46 33 L70 26 L92 33 L114 26 L134 32 L152 28" fill="none" stroke="${c}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
jobs.push(save(ERUPTION_ART.warnings.sharp, ww, wh, [40, 64, 84, 108].map((x, i) => poly([[x - 6, 32], [x, 10 + (i % 2) * 6], [x + 6, 32]], 'url(#sl)', LINE.sharp)).join('') + cracks('#f03fb8', '#ffe0f7')));
jobs.push(save(ERUPTION_ART.warnings.flat, ww, wh, `<rect x="40" y="18" width="80" height="14" rx="3" fill="#a9f58f" stroke="${LINE.flat}" stroke-width="2.5"/>${cracks('#4fd564', '#e6ffd9')}`));

// Its broken pieces.
const SHAPES = [[[2, 20], [14, 2], [26, 24]], [[2, 6], [24, 2], [18, 28]], [[8, 2], [30, 14], [4, 24]], [[2, 12], [20, 2], [30, 18], [12, 28]], [[4, 2], [18, 8], [14, 30]]];
for (const kind of ['sharp', 'flat']) SHAPES.forEach((shape, i) => jobs.push(save(pieceName(kind, i), 32, 32, poly(shape, `url(#${kind[0]}l)`, LINE[kind]))));
await Promise.all(jobs);
console.log(`The crystal eruption's stand-ins: ${jobs.length} pictures`);
