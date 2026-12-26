// Cuts Sidi's moves from the owner's ChatGPT strips (images/sprites/sidi, one row of frames each)
// into her frames (data/adventure/sidi.js SIDI_FRAME), all at one size, so she doesn't grow or
// shrink from move to move. The owner's strips are left alone.
//
//   node tools/cut-sidi.mjs [folder for review pictures]
//
// then npm run assets (all of it), which prepares them into public/assets/sprites/sidi.
//
// Each frame is found as one drawing (every pixel that shows, joined), so the propeller's blur and
// her tail stay with their own frame even where they reach past an even cell. A big piece apart
// from the drawings (the ladder she throws) joins the nearest one; small ones (the sparkle strokes
// ChatGPT adds) are dropped: the game draws its own effects.
//
// Output: images/sprites/sidi/frames/<Move> (n).png. With a review folder: a row of each move's
// frames on sky blue, beside her first standing frame, with her feet line and head line drawn.
import { mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SIDI_FRAME, SIDI_HEIGHT, SIDI_MOVES } from '../src/data/adventure/sidi.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FOLDER = join(ROOT, 'images', 'sprites', 'sidi');
const OUT = join(FOLDER, 'frames');
const REVIEW = process.argv[2];

// Each strip's size: how tall she would stand in it, in its own pixels. ChatGPT draws her a little
// bigger or smaller in each strip, so these were set by lining up her head in one frame of each
// against her standing strip (the same ears, eyes and chin), not by her height in its frames, as she
// kneels, crouches and tucks her legs. Each strip is scaled so she stands SIDI_HEIGHT tall.
const STANDS = {
  stand: 487, 'read-rune': 432, land: 460, 'turn-lever': 477, 'press-button': 490, 'push-stone': 385,
  'drop-ladder': 504, fly: 480, carry: 520, drop: 525, throw: 537, 'cut-the-rope': 505, 'pull-chain': 465, cheer: 477,
  lunge: 500,
};
// How each move's frames are lined up with each other and with her other moves:
// - on the ground, the strip's ground (its lowest boots) goes on the feet row, and frames off the
//   ground (a hop, the landing's first frames) keep their height above it; flying, the top of her
//   head goes on AIR_HEAD, each frame keeping its own bob;
// - left to right, by the middle of her boots (planted on the spot) or of her head (steady while
//   her legs and tail swing, as she flies or pushes), the head kept as far ahead of her boots as
//   when she stands.
const BY_HEAD = ['Fly', 'Carry', 'Drop', 'Throw', 'CutRope', 'PullChain', 'Cheer', 'PushStone', 'Lunge'];
const AIR_HEAD = 40;
// Pixels fainter than this (out of 255) are cleared: ChatGPT's faint haze. A drawing is a piece of at
// least PIECE pixels; smaller pieces apart from it are dropped.
const FAINT = 40;
const PIECE = 5000;
// Her head: the top of her orange fur, and its middle over HEAD_ROWS rows down from there (her
// ears and brow), in her frame's pixels. Orange fur, not the brass of her pack and propeller,
// which is yellower: green under FUR_GREEN of its red.
const HEAD_ROWS = 40;
const FUR_GREEN = 0.62;
const FOOT_ROWS = 8;
const SKY = '#9fd3f0';

const { w: FW, h: FH, feet: FEET, middle: MIDDLE } = SIDI_FRAME;
const isFur = (r, g, b, a) => a > 200 && r > 180 && b < 90 && g < r * FUR_GREEN;

/**
 * A strip's drawings, in order: each a list of its pixels and its box, from a raw RGBA strip. A sheet
 * of `rows` rows is read left to right, row after row; each drawing's `row` says which.
 */
function drawings(data, W, H, frames, rows = 1) {
  const seen = new Uint8Array(W * H);
  const pieces = [];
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
    if (piece.pixels.length >= PIECE) pieces.push(piece);
  }
  // The biggest are her drawings; any other big piece (the ladder) joins the drawing nearest it.
  const found = [...pieces].sort((a, b) => b.pixels.length - a.pixels.length).slice(0, frames);
  if (found.length < frames) throw new Error(`found ${found.length} drawings, not ${frames}`);
  for (const extra of pieces.filter((p) => !found.includes(p))) {
    const middle = (p) => (p.left + p.right) / 2;
    const host = found.reduce((a, b) => (Math.abs(middle(b) - middle(extra)) < Math.abs(middle(a) - middle(extra)) ? b : a));
    host.pixels.push(...extra.pixels);
    Object.assign(host, {
      left: Math.min(host.left, extra.left), right: Math.max(host.right, extra.right),
      top: Math.min(host.top, extra.top), bottom: Math.max(host.bottom, extra.bottom),
    });
  }
  for (const piece of found) piece.row = Math.min(rows - 1, Math.floor(((piece.top + piece.bottom) / 2) / (H / rows)));
  return found.sort((a, b) => a.row - b.row || a.left - b.left);
}

/** A drawing alone, scaled: { image (PNG), width, height, offsetTop (its top in the strip, scaled) }. */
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
  const image = await sharp(own, { raw: { width, height, channels: 4 } }).resize(w, h).png().toBuffer();
  return { image, width: w, height: h };
}

/** Where her head and boots are in a picture: the top of her fur, its middle, and her boots' middle. */
async function headAndFeet(input) {
  const { data, info } = await sharp(input).raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let top = -1;
  let headSum = 0;
  let headCount = 0;
  let bottom = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (data[i + 3] > 128) bottom = y;
      if (!isFur(data[i], data[i + 1], data[i + 2], data[i + 3])) continue;
      if (top < 0) top = y;
      if (y - top <= HEAD_ROWS) { headSum += x; headCount++; }
    }
  }
  let feetSum = 0;
  let feetCount = 0;
  for (let y = Math.max(0, bottom - FOOT_ROWS); y <= bottom; y++) {
    for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) { feetSum += x; feetCount++; }
  }
  return { head: top, headX: headSum / headCount, feetX: feetSum / feetCount, bottom };
}

/** Puts a picture into an empty frame at (x, y), clipping what falls outside it. */
async function placeInFrame(input, w, h, x, y) {
  const left = Math.max(0, -x);
  const top = Math.max(0, -y);
  const width = Math.min(w - left, FW - Math.max(0, x));
  const height = Math.min(h - top, FH - Math.max(0, y));
  if (width < w || height < h) console.warn(`  a frame doesn't fit: ${w} x ${h} at ${x}, ${y}`);
  const clipped = await sharp(input).extract({ left, top, width, height }).png().toBuffer();
  return sharp({ create: { width: FW, height: FH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: clipped, left: Math.max(0, x), top: Math.max(0, y) }]).png().toBuffer();
}

/** Cuts one move's strip into its frames. `stand`: her standing frame's head and boots, to line up with. */
async function cutMove(name, { file, frames, rows = 1 }, stand) {
  const { data, info } = await sharp(join(FOLDER, `${file}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  for (let i = 3; i < data.length; i += 4) if (data[i] < FAINT) data[i - 3] = data[i - 2] = data[i - 1] = data[i] = 0;
  const scale = SIDI_HEIGHT / STANDS[file];
  const found = drawings(data, W, H, frames, rows);
  const pieces = [];
  for (const piece of found) {
    const drawn = await scaledDrawing(data, W, piece, scale);
    // Its height in its own row, so every row lines up as one strip would.
    pieces.push({ ...drawn, ...(await headAndFeet(drawn.image)), top: (piece.top - piece.row * (H / rows)) * scale });
  }
  // Up and down: the strip's ground (its lowest boots) on the feet row, or (flying) its usual head
  // on AIR_HEAD. Each frame keeps its place in the strip.
  const air = SIDI_MOVES[name].air;
  const lowest = pieces.reduce((a, b) => (b.top + b.bottom > a.top + a.bottom ? b : a));
  const ground = Math.round(lowest.top) + lowest.bottom;
  const heads = pieces.map((p) => p.top + p.head).sort((a, b) => a - b);
  const shift = air ? AIR_HEAD - heads[Math.floor(heads.length / 2)] : FEET - ground;
  // Left to right: by the boots, or the head kept as far ahead of the boots as when she stands.
  const ahead = stand ? stand.headX - stand.feetX : 0;
  const cells = [];
  for (const p of pieces) {
    const x = BY_HEAD.includes(name) ? MIDDLE + ahead - p.headX : MIDDLE - p.feetX;
    cells.push(await placeInFrame(p.image, p.width, p.height, Math.round(x), Math.round(p.top) + Math.round(shift)));
  }
  return cells;
}

/** A row of a move's frames on sky blue, beside her first standing frame, with the feet and head lines. */
async function review(name, cells) {
  const row = [join(OUT, 'Stand (1).png'), ...cells];
  const lines = `<svg width="${FW * row.length}" height="${FH}">`
    + `<line x1="0" x2="${FW * row.length}" y1="${FEET + 0.5}" y2="${FEET + 0.5}" stroke="#d33"/>`
    + `<line x1="0" x2="${FW * row.length}" y1="${FEET - SIDI_HEIGHT + 0.5}" y2="${FEET - SIDI_HEIGHT + 0.5}" stroke="#36c"/>`
    + `<line x1="0" x2="${FW * row.length}" y1="${AIR_HEAD + 0.5}" y2="${AIR_HEAD + 0.5}" stroke="#3a3" stroke-dasharray="4 4"/>`
    + row.map((_, i) => `<line x1="${i * FW + MIDDLE + 0.5}" x2="${i * FW + MIDDLE + 0.5}" y1="0" y2="${FH}" stroke="#888" stroke-dasharray="2 4"/>`).join('')
    + '</svg>';
  await sharp({ create: { width: FW * row.length, height: FH, channels: 4, background: SKY } })
    .composite([...row.map((input, i) => ({ input, left: i * FW, top: 0 })), { input: Buffer.from(lines) }])
    .png().toFile(join(REVIEW, `${name}.png`));
}

mkdirSync(OUT, { recursive: true });
if (REVIEW) mkdirSync(REVIEW, { recursive: true });
// Her standing strip first: the others line up with its first frame.
const order = ['Stand', ...Object.keys(SIDI_MOVES).filter((name) => name !== 'Stand' && SIDI_MOVES[name].file)];
let stand = null;
for (const name of order) {
  for (const f of readdirSync(OUT)) if (f.startsWith(`${name} (`)) unlinkSync(join(OUT, f));
  const cells = await cutMove(name, SIDI_MOVES[name], stand);
  for (const [i, cell] of cells.entries()) await sharp(cell).png().toFile(join(OUT, `${name} (${i + 1}).png`));
  if (name === 'Stand') stand = await headAndFeet(cells[0]);
  if (REVIEW) await review(name, cells);
  console.log(`${name}: ${cells.length} frames`);
}
