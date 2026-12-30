// Cuts the Stone Golem's frames and the dark mirror from the owner's sheets (images/levels/cristal-cave/characters), as
// data/adventure/golem.js lists them: him into one atlas, the mirror's looks and its pieces of glass as pictures.
// Each frame is put with his feet on one line and his body in the middle, since ChatGPT's drawings drift from cell to cell.
// The faint haze round the drawings is cleared. The owner's sheets are only read.
// Run: node tools/adventure-golem-art.mjs (npm run assets runs it too).
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GOLEM_ART, MIRROR_ART, ROOF_FALL, shardName } from '../src/data/adventure/golem.js';
import { blobs } from './sheetPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
const COLUMNS = 7;
const [HAZE, SOLID] = [40, 170]; // alpha: below HAZE is haze, cleared; from there up to SOLID a soft edge, solid from there on
const SPECK = 60; // px: smaller pieces than this aren't part of a drawing
const HEAD = 0.45; // the share of him, from his top, that's his head and shoulders

async function read(file) {
  const { data, info: { width: w, height: h } } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    alpha[i] = data[i * 4 + 3];
    data[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(((alpha[i] - HAZE) * 255) / (SOLID - HAZE))));
  }
  return { data, w, h, pieces: blobs(alpha, w, h).filter((b) => b.n >= SPECK) };
}

// The part of a sheet in a box, on its own.
const cut = ({ data, w, h }, { x0, y0, x1, y1 }) => sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 });

// The box round everything drawn in a cell: each piece belongs to the cell its middle is in.
function boxOf({ w, h, pieces }, { cols, rows }, col, row) {
  const mine = pieces.filter((p) => Math.floor(((p.x0 + p.x1) / 2 / w) * cols) === col && Math.floor(((p.y0 + p.y1) / 2 / h) * rows) === row);
  if (!mine.length) throw new Error(`Nothing drawn in cell ${col}, ${row}`);
  return { x0: Math.min(...mine.map((p) => p.x0)), y0: Math.min(...mine.map((p) => p.y0)), x1: Math.max(...mine.map((p) => p.x1)), y1: Math.max(...mine.map((p) => p.y1)) };
}

// The middle across of what's drawn in a box's top part: his head and shoulders.
function middleOf({ data, w }, { x0, y0, x1, y1 }) {
  let sum = 0, n = 0;
  for (let y = y0; y < y0 + (y1 - y0) * HEAD; y++) for (let x = x0; x <= x1; x++) if (data[(y * w + x) * 4 + 3] > 128) { sum += x; n += 1; }
  return sum / n;
}

// The golem.
const { frame, scale, sheets, anims, path } = GOLEM_ART;
const [w, h] = [Math.round(frame.w * scale), Math.round(frame.h * scale)];
const read_ = Object.fromEntries(await Promise.all(Object.entries(sheets).map(async ([name, { file }]) => [name, await read(file)])));
// His head and shoulders are left of his whole drawing's middle: how far, as he stands, so both ways of centring agree.
const standing = boxOf(read_.stand, sheets.stand, 0, 0);
const lean = middleOf(read_.stand, standing) - (standing.x0 + standing.x1) / 2;
const list = Object.entries(anims).flatMap(([anim, { frames, by }]) => frames.map(([sheet, col, row], i) => ({ name: `${anim}-${i}`, sheet, col, row, by })));
const atlas = { frames: Object.fromEntries(list.map(({ name }) => [name, null])), meta: { image: 'golem.webp', size: { w: w * COLUMNS, h: h * Math.ceil(list.length / COLUMNS) }, scale: '1' } };
const placed = await Promise.all(list.map(async ({ name, sheet, col, row, by }, i) => {
  const from = read_[sheet], box = boxOf(from, sheets[sheet], col, row);
  const middle = by === 'body' ? middleOf(from, box) - lean : (box.x0 + box.x1) / 2;
  const left = Math.round(frame.w / 2 - (middle - box.x0)), top = frame.feet - (box.y1 - box.y0 + 1);
  if (left < 0 || top < 0 || left + box.x1 - box.x0 >= frame.w) throw new Error(`${name} doesn't fit its frame: ${left}, ${top}, ${box.x1 - box.x0 + 1} wide`);
  const whole = await sharp({ create: { width: frame.w, height: frame.h, channels: 4, background: CLEAR } }).composite([{ input: await cut(from, box).png().toBuffer(), left, top }]).png().toBuffer();
  const [x, y] = [(i % COLUMNS) * w, Math.floor(i / COLUMNS) * h];
  atlas.frames[name] = { frame: { x, y, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h } };
  return { input: await sharp(whole).resize(w, h).png().toBuffer(), left: x, top: y };
}));
const out = join(ROOT, 'public', path);
mkdirSync(out, { recursive: true });
await sharp({ create: { width: atlas.meta.size.w, height: atlas.meta.size.h, channels: 4, background: CLEAR } }).composite(placed).webp({ quality: 90, alphaQuality: 95 }).toFile(join(out, 'golem.webp'));
writeFileSync(join(out, 'golem.json'), JSON.stringify(atlas));

// The mirror: its three looks are the tall pieces, left to right, and the rest are its glass.
const sheet = await read(MIRROR_ART.file);
const tall = sheet.pieces.filter((p) => p.y1 - p.y0 > sheet.h / 2).sort((a, b) => a.x0 - b.x0);
const shards = sheet.pieces.filter((p) => p.y1 - p.y0 <= sheet.h / 2 && p.x0 > tall.at(-1).x1).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
if (tall.length !== MIRROR_ART.looks.length || shards.length !== MIRROR_ART.shards) throw new Error(`The mirror's sheet has ${tall.length} mirrors and ${shards.length} pieces`);
const mirrors = join(ROOT, 'public', MIRROR_ART.path);
mkdirSync(mirrors, { recursive: true });
const { size } = MIRROR_ART;
const drawn = { w: size.w / MIRROR_ART.scale, h: size.h / MIRROR_ART.scale };
for (const [i, name] of MIRROR_ART.looks.entries()) {
  const box = tall[i], left = Math.round((drawn.w - (box.x1 - box.x0 + 1)) / 2), top = drawn.h - (box.y1 - box.y0 + 1);
  const whole = await sharp({ create: { width: drawn.w, height: drawn.h, channels: 4, background: CLEAR } }).composite([{ input: await cut(sheet, box).png().toBuffer(), left, top }]).png().toBuffer();
  await sharp(whole).resize(size.w, size.h).png({ compressionLevel: 9 }).toFile(join(mirrors, `${name}.png`));
}
for (const [n, box] of shards.entries()) await cut(sheet, box).resize({ width: Math.round((box.x1 - box.x0 + 1) * MIRROR_ART.scale) }).png({ compressionLevel: 9 }).toFile(join(mirrors, `${shardName(n)}.png`));

// The crystal that falls from the roof, and its pieces: each cut out along its corners, with a dark edge drawn where it's broken.
const hanging = await read(ROOF_FALL.file);
for (const [name, corners] of Object.entries(ROOF_FALL.cuts)) {
  const [xs, ys] = [0, 1].map((k) => corners.map((c) => c[k]));
  const box = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const size = `width="${box.x1 - box.x0 + 1}" height="${box.y1 - box.y0 + 1}"`;
  const shape = (look) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" ${size}><polygon points="${corners.map(([x, y]) => `${x - box.x0},${y - box.y0}`).join(' ')}" ${look}/></svg>`);
  const shown = await cut(hanging, box).composite([{ input: shape('fill="#000"'), blend: 'dest-in' }]).png().toBuffer();
  const edged = await sharp(shown).composite([{ input: shape(`fill="none" stroke="${ROOF_FALL.edge}" stroke-width="5" stroke-linejoin="round"`), blend: 'atop' }]).png().toBuffer();
  const trimmed = await sharp(edged).trim().png().toBuffer({ resolveWithObject: true });
  await sharp(trimmed.data).resize({ width: Math.round(trimmed.info.width * ROOF_FALL.scale) }).png({ compressionLevel: 9 }).toFile(join(out, `${name}.png`));
}
// The light round it: its shape, spread and softened.
{
  const { colour, reach } = ROOF_FALL.glow;
  const shape = await sharp(join(out, 'crystal.png')).extend({ top: reach, bottom: reach, left: reach, right: reach, background: CLEAR }).png().toBuffer();
  const { info } = await sharp(shape).toBuffer({ resolveWithObject: true });
  const soft = async (blur, much) => sharp(await sharp(shape).extractChannel('alpha').blur(blur).png().toBuffer()).linear(much, 0).extractChannel(0).raw().toBuffer();
  const [near, far] = [await soft(4, 1), await soft(10, 1.1)];
  const alpha = Buffer.from(near.map((a, i) => Math.min(255, Math.max(a * 0.9, far[i]))));
  await sharp({ create: { width: info.width, height: info.height, channels: 3, background: colour } })
    .joinChannel(alpha, { raw: { width: info.width, height: info.height, channels: 1 } }).png({ compressionLevel: 9 }).toFile(join(out, 'crystal-glow.png'));
}
console.log(`The Stone Golem: ${list.length} frames of ${w} x ${h}; the dark mirror: ${MIRROR_ART.looks.length} looks and ${shards.length} pieces of glass`);
