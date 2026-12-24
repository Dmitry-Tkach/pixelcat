// Cuts a strip character's moves (data/adventure/stripCharacter.js: Rocco, his helper rats) from
// the owner's ChatGPT sheets into its frames, all at one size, so it doesn't grow or shrink from move
// to move. The owner's sheets are left alone. Each character has a small tool that calls this
// (tools/cut-rocco.mjs, tools/cut-rat-helper.mjs); then npm run assets (all of it) prepares the
// frames into public/assets/sprites/<id>.
//
// Each frame is found as one drawing (every pixel that shows, joined). A sheet's rows are its
// bands, top to bottom; in each, its biggest drawings are the frames, left to right. Specks (a
// whisker's tip drawn apart) join the frame they're in; bigger pieces that aren't it (a stone lying
// by it) are left out.
//
// Output: images/sprites/<folder>/frames/<Move> (n).png, and a review picture,
// images/sprites/<folder>/preview/cut.png: each move's frames on sky blue, with the feet line, the
// middle and the standing height drawn. It also prints where the stone held up is in Lift's last
// frame (the character's `holds`).
import { mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Pixels fainter than this (out of 255) are cleared: the soft haze ChatGPT leaves round a drawing.
const FAINT = 40;
// A piece this small (pixels) is a speck of a drawing (a whisker's tip): it joins the frame it's in.
const SPECK = 400;
// How far round a frame (px, in the sheet) a speck can be and still be its.
const SPECK_REACH = 16;
// Its middle: the middle of its body, from its pixels in this band of its height (fractions of its
// standing height, from its feet up: its coat and chest, under its arms' swing, over its tail).
const BODY_BAND = [0.3, 0.62];
// The stone it holds up: warm tan pixels, over this share of its height.
const STONE_OVER = 0.7;
const isStone = (r, g, b) => r > 100 && r - g > 22 && r - g < 60 && g - b > 15 && g - b < 50 && r - b > 45 && r - b < 105;
const SKY = '#9fd3f0';

/** Every joined piece of what shows in a raw RGBA picture: its pixels and its box. */
function pieces(data, W, H) {
  const seen = new Uint8Array(W * H);
  const found = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || data[start * 4 + 3] < FAINT) continue;
    const piece = { pixels: [], left: W, right: 0, top: H, bottom: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p / W) | 0;
      piece.pixels.push(p);
      piece.left = Math.min(piece.left, x);
      piece.right = Math.max(piece.right, x);
      piece.top = Math.min(piece.top, y);
      piece.bottom = Math.max(piece.bottom, y);
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q >= 0 && q < W * H && !seen[q] && data[q * 4 + 3] >= FAINT) { seen[q] = 1; stack.push(q); }
      }
    }
    found.push(piece);
  }
  return found;
}

/** A sheet's frames, row by row: [[piece, ...], ...] (each row's left to right). */
function framesOf(all, H, rows) {
  const band = H / rows.length;
  const rowOf = (p) => Math.min(rows.length - 1, Math.floor((p.top + p.bottom) / 2 / band));
  const out = [];
  for (const [i, { move, frames }] of rows.entries()) {
    const inRow = all.filter((p) => rowOf(p) === i).sort((a, b) => b.pixels.length - a.pixels.length);
    const its = inRow.slice(0, frames);
    if (its.length < frames) throw new Error(`${move}: found ${its.length} drawings, not ${frames}`);
    for (const extra of inRow.slice(frames)) {
      const host = extra.pixels.length < SPECK && its.find((p) => extra.left >= p.left - SPECK_REACH
        && extra.right <= p.right + SPECK_REACH && extra.top >= p.top - SPECK_REACH && extra.bottom <= p.bottom + SPECK_REACH);
      if (host) {
        host.pixels.push(...extra.pixels);
        Object.assign(host, {
          left: Math.min(host.left, extra.left), right: Math.max(host.right, extra.right),
          top: Math.min(host.top, extra.top), bottom: Math.max(host.bottom, extra.bottom),
        });
      } else if (extra.pixels.length >= SPECK) {
        console.log(`  ${move}: left out a piece of ${extra.pixels.length} px at ${extra.left}, ${extra.top}`);
      }
    }
    out[i] = its.sort((a, b) => a.left - b.left);
  }
  return out;
}

/** A drawing alone, scaled: a raw RGBA picture { data, width, height }. */
async function scaledDrawing(data, W, piece, scale) {
  const width = piece.right - piece.left + 1;
  const height = piece.bottom - piece.top + 1;
  const own = Buffer.alloc(width * height * 4);
  for (const p of piece.pixels) {
    const x = (p % W) - piece.left;
    const y = ((p / W) | 0) - piece.top;
    data.copy(own, (y * width + x) * 4, p * 4, p * 4 + 4);
  }
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const out = await sharp(own, { raw: { width, height, channels: 4 } }).resize(w, h).raw().toBuffer();
  return { data: out, width: w, height: h };
}

/** The middle of its body in a scaled drawing: the middle of its pixels in BODY_BAND, from its bottom. */
function bodyMiddle({ data, width, height }, standHeight) {
  const xs = [];
  const from = Math.round(height - 1 - BODY_BAND[1] * standHeight);
  const to = Math.round(height - 1 - BODY_BAND[0] * standHeight);
  for (let y = Math.max(0, from); y <= Math.min(height - 1, to); y++) {
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) xs.push(x);
  }
  xs.sort((a, b) => a - b);
  return xs[Math.floor(xs.length / 2)];
}

/** A drawing put into its frame: its feet (its bottom) on the feet row, its body's middle on the middle. */
async function intoFrame(drawn, { frame, height: standHeight }) {
  const { w: FW, h: FH, feet, middle } = frame;
  const x = Math.round(middle - bodyMiddle(drawn, standHeight));
  const y = feet + 1 - drawn.height;
  const left = Math.max(0, -x);
  const top = Math.max(0, -y);
  const width = Math.min(drawn.width - left, FW - Math.max(0, x));
  const height = Math.min(drawn.height - top, FH - Math.max(0, y));
  if (width < drawn.width || height < drawn.height) console.warn(`  a frame doesn't fit: ${drawn.width} x ${drawn.height} at ${x}, ${y}`);
  const piece = await sharp(drawn.data, { raw: { width: drawn.width, height: drawn.height, channels: 4 } })
    .extract({ left, top, width, height }).png().toBuffer();
  return sharp({ create: { width: FW, height: FH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: piece, left: Math.max(0, x), top: Math.max(0, y) }]).png().toBuffer();
}

/** Where a stone held up is in a frame: its middle, from the feet's point (middle, feet). */
async function stoneIn(cell, { frame, height }) {
  const { w: FW, feet, middle } = frame;
  const { data } = await sharp(cell).raw().toBuffer({ resolveWithObject: true });
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < feet - STONE_OVER * height; y++) {
    for (let x = 0; x < FW; x++) {
      const i = (y * FW + x) * 4;
      if (data[i + 3] > 200 && isStone(data[i], data[i + 1], data[i + 2])) { sx += x; sy += y; n++; }
    }
  }
  return n ? { x: Math.round(sx / n - middle), up: Math.round(feet - sy / n), pixels: n } : null;
}

/** Each move's frames in a row on sky blue, with the feet line, the middle and the standing height. */
async function review(cut, { frame, height }, file) {
  const { w: FW, h: FH, feet, middle } = frame;
  const rows = Object.entries(cut);
  const most = Math.max(...rows.map(([, cells]) => cells.length));
  const W = FW * most, H = FH * rows.length;
  const lines = [];
  for (let r = 0; r < rows.length; r++) {
    lines.push(`<line x1="0" x2="${W}" y1="${r * FH + feet + 0.5}" y2="${r * FH + feet + 0.5}" stroke="#d33"/>`);
    lines.push(`<line x1="0" x2="${W}" y1="${r * FH + feet - height + 0.5}" y2="${r * FH + feet - height + 0.5}" stroke="#36c" stroke-dasharray="4 4"/>`);
  }
  for (let c = 0; c < most; c++) lines.push(`<line x1="${c * FW + middle + 0.5}" x2="${c * FW + middle + 0.5}" y1="0" y2="${H}" stroke="#888" stroke-dasharray="2 4"/>`);
  const svg = Buffer.from(`<svg width="${W}" height="${H}">${lines.join('')}</svg>`);
  await sharp({ create: { width: W, height: H, channels: 4, background: SKY } })
    .composite([...rows.flatMap(([, cells], r) => cells.map((input, c) => ({ input, left: c * FW, top: r * FH }))), { input: svg }])
    .png().toFile(file);
}

/** Cuts a character's sheets into its frames (see the top of this file). */
export async function cutCharacter(ch) {
  const folder = join(ROOT, 'images', 'sprites', ch.folder);
  const out = join(folder, 'frames');
  // Every sheet read, cleared of haze, and its frames found.
  const found = {};
  const sheets = [];
  for (const sheet of ch.sheets) {
    const { data, info } = await sharp(join(folder, `${sheet.file}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < data.length; i += 4) if (data[i] < FAINT) data[i - 3] = data[i - 2] = data[i - 1] = data[i] = 0;
    const frames = framesOf(pieces(data, info.width, info.height), info.height, sheet.rows);
    // A move's rows (a sheet may draw one in two), its frames one after the other.
    sheet.rows.forEach(({ move, cut }, i) => {
      if (cut === false) return;
      if (found[move]) found[move].list.push(...frames[i]);
      else found[move] = { data, W: info.width, list: [...frames[i]], drawn: sheet.drawn ?? 1 };
    });
    sheets.push(sheet.file);
  }
  // It stands `height` tall in its standing frame; a sheet it's drawn smaller in (drawn) is scaled more.
  const standing = found[ch.stand.move].list[ch.stand.frame - 1];
  const scale = ch.height / (standing.bottom - standing.top + 1);
  console.log(`${ch.id}: scale ${scale.toFixed(3)} (it stands ${standing.bottom - standing.top + 1} px tall in ${sheets.join(', ')})`);

  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) if (f.endsWith('.png')) unlinkSync(join(out, f));
  const cut = {};
  for (const [move, { data, W, list, drawn }] of Object.entries(found)) {
    cut[move] = [];
    for (const [i, piece] of list.entries()) {
      const cell = await intoFrame(await scaledDrawing(data, W, piece, scale / drawn), ch);
      await sharp(cell).toFile(join(out, `${move} (${i + 1}).png`));
      cut[move].push(cell);
    }
    console.log(`  ${move}: ${list.length} frames`);
  }
  mkdirSync(join(folder, 'preview'), { recursive: true });
  await review(cut, ch, join(folder, 'preview', 'cut.png'));
  const lift = ch.anims.Lift;
  if (lift && !ch.hands) { // the stone drawn in its frames (one with `hands` has the game's in them)
    const held = await stoneIn(cut[lift.move][lift.frames.at(-1) - 1], ch);
    const said = held ? `${JSON.stringify({ x: held.x, up: held.up })} (${held.pixels} px)` : 'not found';
    console.log(`  the stone held up (holds): ${said}${held && (held.x !== ch.holds?.x || held.up !== ch.holds?.up) ? '  <- not what its data says' : ''}`);
  }
}
