// Prepares the character packs' characters not in the game yet (data/adventure/packCharacters.js)
// into public/assets/adventure/pack-characters: each one an atlas of all its moves (grids of frames,
// <id>-<page>.webp, and where each frame is, <id>.json, a Phaser multi-atlas), at its size in the game, and one list of them all
// (pack-characters.json). The packs are left alone (images/assets/worlds/characters, not in git).
//
// Each character's frames are all cut to one box, the box round everything it draws in all its
// moves, so it never jumps about between frames or moves; then scaled so it stands `height` px tall
// in its idle's first frame. Its feet: the bottom of its idle's first frame, at the middle of its feet.
//
// Run: node tools/adventure-pack-characters.mjs (npm run assets runs it).
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PACK_CHARACTERS, PACK_CHARACTERS_PATH, PACK_SKIPPED_MOVES, packMoveName, packMoveTiming,
} from '../src/data/adventure/packCharacters.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', PACK_CHARACTERS_PATH);
const MAX_PAGE = 4096; // px: the most an atlas page is across or down
const SOLID = 8; // more opaque than this, a pixel is part of the drawing
const PAD = 2; // px of room round each frame, for its soft edge
const QUALITY = 82; // the atlases' WebP quality: lighter, and still clean at their size
const ALPHA_QUALITY = 90;

// A character's moves: { move: [file, ...] } in order, as its pack stores them.
function movesOf(c) {
  const moves = {};
  const sorted = (dir) => readdirSync(dir).filter((f) => f.endsWith('.png')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  if (c.frames === 'folders') {
    for (const folder of readdirSync(c.dir).filter((f) => statSync(join(c.dir, f)).isDirectory())) {
      moves[packMoveName(folder)] = sorted(join(c.dir, folder)).map((f) => join(c.dir, folder, f));
    }
  } else {
    const prefix = new RegExp(c.prefix);
    for (const file of sorted(c.dir)) {
      const raw = file.replace(prefix, '').replace(/[_ -]*\d+\.png$/, '');
      (moves[packMoveName(raw)] ??= []).push(join(c.dir, file));
    }
  }
  for (const skip of PACK_SKIPPED_MOVES) delete moves[skip];
  return moves;
}

// A frame's drawing: the box round it ({ left, top, right, bottom }, its own px; null if empty), its
// canvas's size, and the middle of its feet (the solid pixels in its bottom FEET_BAND rows).
const FEET_BAND = 0.06;
async function drawingOf(file) {
  const { data, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let left = info.width, top = info.height, right = -1, bottom = -1;
  for (let y = 0; y < info.height; y++) {
    const row = y * info.width;
    for (let x = 0; x < info.width; x++) {
      if (data[row + x] <= SOLID) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return null;
  const band = Math.max(1, Math.round((bottom - top + 1) * FEET_BAND));
  let sx = 0, n = 0;
  for (let y = bottom - band + 1; y <= bottom; y++) for (let x = left; x <= right; x++) if (data[y * info.width + x] > SOLID) { sx += x; n += 1; }
  return { left, top, right, bottom, w: info.width, h: info.height, feetX: sx / n };
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true });
mkdirSync(OUT, { recursive: true });
const list = {};
for (const c of PACK_CHARACTERS) {
  if (!existsSync(c.dir)) throw new Error(`${c.id}: no folder ${c.dir}`);
  // Its moves, each keeping every step-th frame.
  const moves = Object.entries(movesOf(c)).map(([move, files]) => {
    const { step, fps, loop } = packMoveTiming(move, files.length);
    return { move, files: files.filter((_, i) => i % step === 0), fps, loop };
  });
  const idle = moves.find((m) => m.move === 'idle') ?? moves[0];
  // Each frame's drawing. A pack that cut each move to its own size (knights, wizards, big trolls)
  // has each move moved so its feet are where the idle's are: the bottom of its first frame's
  // drawing, and the middle of its feet. One that didn't keeps every frame where it's drawn.
  const drawn = new Map();
  for (const { files } of moves) for (const f of files) drawn.set(f, await drawingOf(f));
  const sizes = new Set([...drawn.values()].filter(Boolean).map((d) => `${d.w}x${d.h}`));
  const offset = new Map(); // file -> { x, y }, px added to put it in place
  const stand = drawn.get(idle.files[0]);
  for (const { files } of moves) {
    const first = drawn.get(files.find((f) => drawn.get(f)));
    const move = sizes.size > 1 ? { x: Math.round(stand.feetX - first.feetX), y: stand.bottom - first.bottom } : { x: 0, y: 0 };
    for (const f of files) offset.set(f, move);
  }
  // One box round all of it, in place; its size from its idle's first frame.
  const placed = [...drawn.entries()].filter(([, d]) => d).map(([f, d]) => ({ left: d.left + offset.get(f).x, top: d.top + offset.get(f).y, right: d.right + offset.get(f).x, bottom: d.bottom + offset.get(f).y }));
  const box = {
    left: Math.min(...placed.map((b) => b.left)) - PAD, top: Math.min(...placed.map((b) => b.top)) - PAD,
    right: Math.max(...placed.map((b) => b.right)) + PAD, bottom: Math.max(...placed.map((b) => b.bottom)) + PAD,
  };
  // Never shown bigger than it's drawn: one drawn smaller than `height` stays at its drawn size.
  const scale = Math.min(1, c.height / (stand.bottom - stand.top + 1));
  if (scale === 1) console.log(`${c.id}: drawn ${stand.bottom - stand.top + 1} px tall, under its ${c.height}: shown at its drawn size`);
  const bw = box.right - box.left + 1, bh = box.bottom - box.top + 1;
  const fw = Math.round(bw * scale), fh = Math.round(bh * scale);
  // The atlas: every move's frames in a grid, on as many pages as it takes to keep each page within
  // MAX_PAGE px a side (older graphics chips take no bigger), as a Phaser multi-atlas.
  const frames = moves.flatMap(({ move, files }) => files.map((file, i) => ({ name: `${move}-${i}`, file })));
  const cols = Math.min(frames.length, Math.floor(MAX_PAGE / fw)), perPage = cols * Math.floor(MAX_PAGE / fh);
  if (!perPage) throw new Error(`${c.id}: a frame of ${fw} x ${fh} is bigger than a page`);
  const textures = [];
  for (let from = 0; from < frames.length; from += perPage) {
    const page = frames.slice(from, from + perPage), rows = Math.ceil(page.length / cols);
    const image = `${c.id}-${textures.length + 1}.webp`;
    const texture = { image, format: 'RGBA8888', size: { w: fw * Math.min(cols, page.length), h: fh * rows }, scale: 1, frames: [] };
    const pieces = [];
    for (const [i, { name, file }] of page.entries()) {
      const x = (i % cols) * fw, y = Math.floor(i / cols) * fh;
      texture.frames.push({ filename: name, frame: { x, y, w: fw, h: fh }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: fw, h: fh }, sourceSize: { w: fw, h: fh } });
      // Its drawing, put in place on a canvas of the box's size, then scaled. (Composed first, then
      // resized: in one sharp chain they'd run the other way round.)
      const d = drawn.get(file), o = offset.get(file);
      const layers = d ? [{
        input: await sharp(file).extract({ left: d.left, top: d.top, width: d.right - d.left + 1, height: d.bottom - d.top + 1 }).png().toBuffer(),
        left: d.left + o.x - box.left, top: d.top + o.y - box.top,
      }] : [];
      const canvas = await sharp({ create: { width: bw, height: bh, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
      pieces.push({ input: await sharp(canvas).resize(fw, fh, { fit: 'fill' }).png().toBuffer(), left: x, top: y });
    }
    await sharp({ create: { width: texture.size.w, height: texture.size.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(pieces).webp({ quality: QUALITY, alphaQuality: ALPHA_QUALITY }).toFile(join(OUT, image));
    textures.push(texture);
  }
  writeFileSync(join(OUT, `${c.id}.json`), JSON.stringify({ textures, meta: { app: 'tools/adventure-pack-characters.mjs' } }));
  list[c.id] = {
    frameW: fw, frameH: fh,
    feet: { x: Math.round((stand.feetX - box.left) * scale), y: Math.round((stand.bottom - box.top + 1) * scale) },
    moves: Object.fromEntries(moves.map(({ move, files, fps, loop }) => [move, { frames: files.length, fps, loop }])),
  };
  console.log(`${c.id}: ${frames.length} frames of ${fw} x ${fh} on ${textures.length} page(s), ${moves.map((m) => m.move).join(', ')}`);
}
writeFileSync(join(OUT, 'pack-characters.json'), JSON.stringify(list, null, 1));
console.log(`The packs' ${Object.keys(list).length} characters, in ${OUT}`);
