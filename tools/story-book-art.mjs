// Prepares the story's book (the wizard's legend) from the owner's page pictures, each printed on
// its paper, and draws the book itself in SVG: its leather cover and paper, and the shadow in its
// middle (the gutter). Also a soft, dark picture of the wizard's room behind it, so the book lies in
// his room as the camera moves into it. Sizes come from systems/adventure/storyBook.js.
// Run: node tools/story-book-art.mjs (pages not painted yet are skipped, and listed).
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { STORY_LEGEND_ALL } from '../src/data/adventure/storyLegend.js';
import {
  BOOK_BLOCK, BOOK_COVER, BOOK_PAPER, bookLayout,
} from '../src/systems/adventure/storyBook.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/assets/adventure/story/legend');
const PAGES = join(ROOT, 'images/story/legend');

// How good the pages are kept, as WebP.
const PAGE_QUALITY = 86;
// The room behind the book: how blurred and how dark.
const ROOM = 'images/story/opening/wizard-room.png';
const ROOM_BLUR = 7;
const ROOM_BRIGHTNESS = 0.38;
// The book's colours: its leather, its gold, and its paper (lighter in the middle of each page).
const LEATHER = ['#6b2a1e', '#4a1a12', '#2e0f0a'];
const GOLD = '#d9a944';
const PAPER = ['#f6ead0', '#e8d6ae'];
const PAGE_EDGE = '#efe0bd';
// The gutter's shadow: how wide (of half the paper) and how dark at its deepest.
const GUTTER_WIDTH = 0.05;
const GUTTER_DARK = 0.35;

mkdirSync(OUT, { recursive: true });

const { picture, cover, paper } = bookLayout();
const W = cover.width;
const H = cover.height;
const px = BOOK_COVER;
const py = BOOK_COVER;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

// The cover, with the paper on it: leather with a gold line stitched round it and gold corners, the
// stack of pages showing under the paper, and the two pages, a little darker toward their edges.
const corner = (x, y, sx, sy) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="M0 0 h46 l-10 10 h-26 v26 l-10 10 z" fill="${GOLD}" stroke="#8a6420" stroke-width="1.5"/>`;
const pageGradient = (id, flip) => `<linearGradient id="${id}" x1="${flip ? 1 : 0}" x2="${flip ? 0 : 1}" y1="0" y2="0">`
  + `<stop offset="0" stop-color="${PAPER[1]}"/><stop offset="0.12" stop-color="${PAPER[0]}"/>`
  + `<stop offset="0.85" stop-color="${PAPER[0]}"/><stop offset="1" stop-color="${PAPER[1]}"/></linearGradient>`;
const half = paper.width / 2;
const book = `<defs><radialGradient id="leather" cx="0.5" cy="0.45" r="0.75">`
  + `<stop offset="0" stop-color="${LEATHER[0]}"/><stop offset="0.7" stop-color="${LEATHER[1]}"/><stop offset="1" stop-color="${LEATHER[2]}"/></radialGradient>`
  + `${pageGradient('left', false)}${pageGradient('right', true)}</defs>`
  + `<rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="url(#leather)"/>`
  + `<rect x="7" y="7" width="${W - 14}" height="${H - 14}" rx="11" fill="none" stroke="${GOLD}" stroke-width="2" stroke-dasharray="7 5" opacity="0.8"/>`
  + corner(4, 4, 1, 1) + corner(W - 4, 4, -1, 1) + corner(4, H - 4, 1, -1) + corner(W - 4, H - 4, -1, -1)
  // The stack of pages: thin lines of paper under the open pages, deeper toward the outer edges.
  + [3, 6].map((d) => `<rect x="${px - d / 2}" y="${py + d}" width="${paper.width + d}" height="${paper.height}" rx="3" fill="${PAGE_EDGE}" stroke="#b9a37a" stroke-width="1"/>`).join('')
  + `<rect x="${px}" y="${py}" width="${half}" height="${paper.height}" rx="3" fill="url(#left)"/>`
  + `<rect x="${px + half}" y="${py}" width="${half}" height="${paper.height}" rx="3" fill="url(#right)"/>`;
await sharp(svg(W, H, book)).png().toFile(join(OUT, 'book.png'));

// Each page: the owner's picture printed on its two pages of paper, the paper's edges a little
// darker (as on the book), at the book's own size. The whole sheet turns, paper and all.
const paperSvg = svg(paper.width, paper.height, `<defs>${pageGradient('left', false)}${pageGradient('right', true)}</defs>`
  + `<rect width="${half}" height="${paper.height}" fill="url(#left)"/>`
  + `<rect x="${half}" width="${half}" height="${paper.height}" fill="url(#right)"/>`);
const paperPng = await sharp(paperSvg).png().toBuffer();
const missing = [];
for (const { picture: name } of STORY_LEGEND_ALL) {
  const from = join(PAGES, `${name}.png`);
  if (!existsSync(from)) { missing.push(name); continue; }
  const art = await sharp(from).resize(picture.width, picture.height, { fit: 'cover' }).toBuffer();
  await sharp(paperPng).composite([{ input: art, left: BOOK_PAPER, top: BOOK_PAPER }])
    .webp({ quality: PAGE_QUALITY }).toFile(join(OUT, `${name}.webp`));
  console.log(`${name}.webp`);
}
if (missing.length) console.log(`not painted yet: ${missing.join(', ')}`);

// The gutter: the shadow where the two pages meet, laid over the pictures, and a faint shade at
// the pages' outer edges, so they look curved.
const g = GUTTER_WIDTH;
const gutter = `<defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0">`
  + `<stop offset="0" stop-color="#3a2410" stop-opacity="0.18"/>`
  + `<stop offset="0.05" stop-color="#3a2410" stop-opacity="0"/>`
  + `<stop offset="${0.5 - g / 2}" stop-color="#3a2410" stop-opacity="0"/>`
  + `<stop offset="0.5" stop-color="#3a2410" stop-opacity="${GUTTER_DARK}"/>`
  + `<stop offset="${0.5 + g / 2}" stop-color="#3a2410" stop-opacity="0"/>`
  + `<stop offset="0.95" stop-color="#3a2410" stop-opacity="0"/>`
  + `<stop offset="1" stop-color="#3a2410" stop-opacity="0.18"/></linearGradient></defs>`
  + `<rect width="${paper.width}" height="${paper.height}" fill="url(#g)"/>`;
await sharp(svg(paper.width, paper.height, gutter)).png().toFile(join(OUT, 'gutter.png'));

// The wizard's room behind the book, soft and dark.
await sharp(join(ROOT, ROOM)).resize(1280, 720, { fit: 'cover' }).blur(ROOM_BLUR)
  .modulate({ brightness: ROOM_BRIGHTNESS }).webp({ quality: 80 }).toFile(join(OUT, 'room.webp'));
console.log(`book.png ${W} x ${H} (block ${BOOK_BLOCK}), gutter.png, room.webp`);
