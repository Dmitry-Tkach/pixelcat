// Cuts the owner's sheets of the Rising Shaft's parts (data/adventure/towerTrapArt.js) into the
// Autumn world's art, public/assets/adventure/autumn: each piece cut from its box (its faint haze
// cleared), made to repeat if it must, and saved at the size shown.
// Run: node tools/adventure-tower-trap-art.mjs (part of npm run assets).
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BALLOON_SHEET, DOOR_PIPE_SHEET, SHAFT_BITS, TOWER_TRAP_PIECES, TOWER_TRAP_SHEET } from '../src/data/adventure/towerTrapArt.js';
import { blobs } from './sheetPieces.mjs';
import { crop, looped } from './kitPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'autumn');
const PAD = 2; // clear px kept round a piece
const HAZE = 40; // alpha under this is ChatGPT's faint haze round the pieces: cleared
const MIN_BIT = 150; // px: smaller blobs in the bits' box are specks
// A texture's light made even before it's made to repeat: its brightness, blurred this much (px),
// is brought to its mean, so copies side by side show no lighter and darker bands. Then it's
// darkened a little (dim), as it's the wall behind everything.
const EVEN = { blur: 48, dim: 0.88 };
// The door split from its arch (a piece's `door`): stone is warm grey (its moss green-gold), the
// door's wood strong orange, its iron cool grey. The stone's found by colour, widened by
// STONE_REACH px over the dark lines round and between its stones; the door is what's reached from
// its middle (the lock plate) without crossing stone, each row filled from side to side. DARK: the
// doorway's inside, seen while the door's open.
const isStone = (r, g, b) => (r > 100 && r - b > 30 && r - g > 25 && r - g < 70 && g > 55) || (g > 100 && g > b + 30 && r - g < 40);
const STONE_REACH = 7;
// The door's shape smoothed over SMOOTH rows each way (a thin leak between two stones is gone), and
// its soft edge pixels within EDGE px of it are its own.
const SMOOTH = 12;
const EDGE = 3;
const DARK = { r: 26, g: 19, b: 16 };
// The balloon's basket split (a piece's `basket`): in each column of its rim's box, the basket's
// dark inside is a run of INSIDE brightness (at least INSIDE.run px tall, going down); the rim's
// front edge starts where it ends. The edge is smoothed (the middle value over EDGE_SMOOTH columns
// each way), and a column where no inside shows (a rope over the rim) takes its neighbours' line.
const INSIDE = { from: 25, to: 100, run: 12 };
const EDGE_SMOOTH = 10;

// Each sheet, read and cleared of haze; a sheet not drawn yet is left out (its pieces keep their
// stand-ins in the game).
async function readSheet(path) {
  if (!existsSync(path)) return null;
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < HAZE) data[i] = 0;
  return { pixels: data, w: info.width, h: info.height };
}

// The door's drawing split (DOOR above): which of its pixels are the wooden door (1), a mask.
function doorLeaf(p) {
  const { w, h, pixels } = p;
  const stone = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (pixels[i * 4 + 3] > 128 && isStone(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2])) stone[i] = 1;
  // Widened over the outlines: every pixel within STONE_REACH of stone.
  const near = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!stone[y * w + x]) continue;
    for (let dy = -STONE_REACH; dy <= STONE_REACH; dy++) for (let dx = -STONE_REACH; dx <= STONE_REACH; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && dx * dx + dy * dy <= STONE_REACH * STONE_REACH) near[yy * w + xx] = 1;
    }
  }
  // From the middle, through what shows and isn't stone.
  const leaf = new Uint8Array(w * h);
  const start = Math.floor(h * 0.59) * w + Math.floor(w / 2);
  const stack = [start];
  leaf[start] = 1;
  while (stack.length) {
    const q = stack.pop(), x = q % w;
    for (const n of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) {
      if (n >= 0 && n < w * h && !leaf[n] && !near[n] && pixels[n * 4 + 3] > 128) { leaf[n] = 1; stack.push(n); }
    }
  }
  // Each row's span (its leftmost and rightmost door pixel), smoothed: the middle value of the rows
  // round it (SMOOTH rows each way), so a leak between two stones, or a row it fell short in, a few
  // rows high, is gone. Then each row is filled across its span.
  const spans = Array.from({ length: h }, (_, y) => {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < w; x++) if (leaf[y * w + x]) { if (x0 < 0) x0 = x; x1 = x; }
    return x0 < 0 ? null : [x0, x1];
  });
  const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  leaf.fill(0);
  for (let y = 0; y < h; y++) {
    if (!spans[y]) continue;
    const round = spans.slice(Math.max(0, y - SMOOTH), y + SMOOTH + 1).filter(Boolean);
    const x0 = middle(round.map((r) => r[0])), x1 = middle(round.map((r) => r[1]));
    for (let x = x0; x <= x1; x++) leaf[y * w + x] = 1;
  }
  const grown = (mask, r, into) => {
    const out = new Uint8Array(mask);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx, yy = y + dy, n = yy * w + xx;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && dx * dx + dy * dy <= r * r && into(n)) out[n] = 1;
      }
    }
    return out;
  };
  // Its soft edge (faint pixels round it, not stone's) is its own.
  return grown(leaf, EDGE, (n) => !near[n] || leaf[n]);
}

// One part of the door's drawing (DOOR): its arch (all but the leaf), its leaf, or the leaf's shape
// in the dark of the doorway.
function doorPart(p, part) {
  const leaf = doorLeaf(p);
  const out = Buffer.from(p.pixels);
  for (let i = 0; i < p.w * p.h; i++) {
    if (part === 'arch' && leaf[i]) out[i * 4 + 3] = 0;
    if (part === 'leaf' && !leaf[i]) out[i * 4 + 3] = 0;
    if (part === 'dark') {
      out[i * 4] = DARK.r; out[i * 4 + 1] = DARK.g; out[i * 4 + 2] = DARK.b;
      out[i * 4 + 3] = leaf[i] ? 255 : 0;
    }
  }
  return { pixels: out, w: p.w, h: p.h };
}

// The balloon's basket's front wall (BASKET above): its drawing with all but what's under the rim's
// front edge cleared. `rim` is the box looked in, in the drawing's px.
function basketFront(p, [x0, x1, y0, y1]) {
  const lum = (x, y) => { const i = (y * p.w + x) * 4; return p.pixels[i + 3] < 128 ? -1 : (p.pixels[i] + p.pixels[i + 1] + p.pixels[i + 2]) / 3; };
  const edge = [];
  for (let x = x0; x <= x1; x++) {
    let run = 0, found = null;
    for (let y = y0; y <= y1 && found === null; y++) {
      const l = lum(x, y);
      if (l >= INSIDE.from && l <= INSIDE.to) run++;
      else { if (run >= INSIDE.run) found = y; run = 0; }
    }
    edge.push(found);
  }
  // Gaps take the line between the found columns either side (or the nearest, at the ends).
  const known = edge.map((y, i) => (y === null ? null : i)).filter((i) => i !== null);
  if (known.length < edge.length / 3) throw new Error(`the basket's rim wasn't found in ${[x0, x1, y0, y1]}`);
  const filled = edge.map((y, i) => {
    if (y !== null) return y;
    const before = known.filter((k) => k < i).at(-1), after = known.find((k) => k > i);
    if (before === undefined) return edge[after];
    if (after === undefined) return edge[before];
    return edge[before] + (edge[after] - edge[before]) * (i - before) / (after - before);
  });
  const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const smooth = filled.map((_, i) => Math.round(middle(filled.slice(Math.max(0, i - EDGE_SMOOTH), i + EDGE_SMOOTH + 1))));
  const out = Buffer.from(p.pixels);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const front = x >= x0 && x <= x1 && y >= smooth[x - x0];
    if (!front) out[(y * p.w + x) * 4 + 3] = 0;
  }
  const mid = Math.round((x0 + x1) / 2);
  console.log(`rocco-balloon-front: the rim's front edge at y ${smooth[mid - x0]} in the middle (x ${mid}), ${known.length} of ${edge.length} columns found`);
  return { pixels: out, w: p.w, h: p.h };
}

const sheets = {
  parts: await readSheet(join(ROOT, TOWER_TRAP_SHEET)),
  'door-pipe': await readSheet(join(ROOT, DOOR_PIPE_SHEET)),
  balloon: await readSheet(join(ROOT, BALLOON_SHEET)),
};
if (!sheets.parts) {
  console.log('No tower-trap.png yet: the Rising Shaft keeps its stand-ins');
} else {
  mkdirSync(OUT, { recursive: true });

  // The piece's own pixels, cropped to its drawing (plus PAD), from its box: across only (`keep`
  // 'rows': its top and bottom kept as cut; 'cols': its sides), for a part of a longer piece.
  // `like`: crop to another drawing's box instead (the basket's front, to the whole balloon's).
  const trimmed = (p, keep, like = p) => {
    let x0 = like.w, y0 = like.h, x1 = -1, y1 = -1;
    for (let y = 0; y < like.h; y++) for (let x = 0; x < like.w; x++) {
      if (like.pixels[(y * like.w + x) * 4 + 3] < 128) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (keep === 'rows') { y0 = PAD; y1 = p.h - 1 - PAD; }
    if (keep === 'cols') { x0 = PAD; x1 = p.w - 1 - PAD; }
    return crop(p, x0 - PAD, y0 - PAD, x1 - x0 + 1 + 2 * PAD, y1 - y0 + 1 + 2 * PAD);
  };
  const saved = async (p, name, scale) => {
    const w = Math.max(1, Math.round(p.w * scale)), h = Math.max(1, Math.round(p.h * scale));
    await sharp(p.pixels, { raw: { width: p.w, height: p.h, channels: 4 } })
      .resize(w, h, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));
    console.log(`${name}: ${w} x ${h}`);
  };

  // Brings the light even across a texture (EVEN).
  async function evenLight(p) {
    const soft = await sharp(p.pixels, { raw: { width: p.w, height: p.h, channels: 4 } }).blur(EVEN.blur).raw().toBuffer();
    const lum = (b, i) => (b[i] + b[i + 1] + b[i + 2]) / 3;
    let mean = 0;
    for (let i = 0; i < p.w * p.h; i++) mean += lum(soft, i * 4);
    mean /= p.w * p.h;
    const out = Buffer.from(p.pixels);
    for (let i = 0; i < p.w * p.h; i++) {
      const k = (mean / Math.max(1, lum(soft, i * 4))) * EVEN.dim;
      for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.min(255, Math.round(p.pixels[i * 4 + c] * k));
    }
    return { pixels: out, w: p.w, h: p.h };
  }

  // A brick wall made to repeat top to bottom: cut along two mortar lines (the darkest rows), one near
  // each end, where the rows of bricks under them match best, so the copies' bricks line up.
  function betweenRows(p) {
    const row = (y) => { let t = 0; for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4; t += p.pixels[i] + p.pixels[i + 1] + p.pixels[i + 2]; } return t / p.w; };
    const dark = Array.from({ length: p.h }, (_, y) => row(y));
    const mortar = [];
    for (let y = 3; y < p.h - 3; y++) if (dark[y] === Math.min(...dark.slice(y - 3, y + 4)) && dark[y] < 0.8 * (dark.reduce((a, b) => a + b) / p.h)) mortar.push(y);
    const differ = (a, b) => {
      let d = 0;
      for (let k = 0; k < 24; k++) for (let x = 0; x < p.w; x += 2) for (let c = 0; c < 3; c++) d += Math.abs(p.pixels[((a + k) * p.w + x) * 4 + c] - p.pixels[((b + k) * p.w + x) * 4 + c]);
      return d / (24 * Math.ceil(p.w / 2) * 3);
    };
    let best = { d: Infinity };
    for (const a of mortar) for (const b of mortar) {
      if (a > p.h * 0.35 || b < p.h * 0.65 || b + 24 >= p.h) continue;
      const d = differ(a, b);
      if (d < best.d) best = { d, a, b };
    }
    return { piece: crop(p, 0, best.a, p.w, best.b - best.a), how: `cut on mortar rows ${best.a} and ${best.b} (difference ${best.d.toFixed(1)})` };
  }

  for (const [name, def] of Object.entries(TOWER_TRAP_PIECES)) {
    const sheet = sheets[def.sheet ?? 'parts'];
    if (!sheet) { console.log(`${name}: no ${def.sheet} sheet yet`); continue; }
    const [x, y, w, h] = def.box;
    if (def.pieces) {
      // Each blob in the box a piece of its own, biggest first.
      const box = crop(sheet, x, y, w, h);
      const alpha = Uint8Array.from({ length: w * h }, (_, i) => box.pixels[i * 4 + 3]);
      const found = blobs(alpha, w, h).filter((b) => b.n >= MIN_BIT).slice(0, SHAFT_BITS); // biggest first: specks last
      if (found.length !== SHAFT_BITS) throw new Error(`${name}: expected ${SHAFT_BITS} pieces, found ${found.length}`);
      for (const [i, b] of found.entries()) {
        await saved(crop(box, b.x0 - PAD, b.y0 - PAD, b.x1 - b.x0 + 1 + 2 * PAD, b.y1 - b.y0 + 1 + 2 * PAD), `${name}-${i + 1}`, def.scale);
      }
      continue;
    }
    let piece = crop(sheet, x, y, w, h);
    if (def.basket) {
      // Both parts cut to the whole drawing's box, so they line up.
      const whole = piece;
      if (def.basket === 'front') piece = basketFront(piece, def.rim);
      await saved(trimmed(piece, undefined, whole), name, def.scale);
      continue;
    }
    if (def.door) piece = doorPart(piece, def.door);
    // A box cut through a piece (the pillar's, the beam's, the pipe's parts) keeps its cut edges:
    // only its own sides are trimmed, across it. The door's three parts keep the whole door's box,
    // so they line up.
    const cut = name.startsWith('shaft-pillar') ? 'rows' : name.startsWith('shaft-beam') || def.across ? 'cols' : undefined;
    if (!def.opaque && !def.door) piece = trimmed(piece, cut);
    if (def.opaque) piece = await evenLight(piece);
    if (def.loop === 'both' || def.loop === 'down') {
      const down = def.opaque ? betweenRows(piece) : looped(piece, false);
      piece = down.piece;
      console.log(`${name}: top to bottom ${down.how}`);
    }
    if (def.loop === 'both') {
      const across = looped(piece, true);
      piece = across.piece;
      console.log(`${name}: left to right ${across.how}`);
    }
    await saved(piece, name, def.scale);
  }
}
