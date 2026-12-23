// Cuts the owner's sheet of the Rising Shaft's parts (data/adventure/towerTrapArt.js) into the
// Autumn world's art, public/assets/adventure/autumn: each piece cut from its box (its faint haze
// cleared), made to repeat if it must, and saved at the size shown.
// Run: node tools/adventure-tower-trap-art.mjs (part of npm run assets).
import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHAFT_BITS, TOWER_TRAP_PIECES, TOWER_TRAP_SHEET } from '../src/data/adventure/towerTrapArt.js';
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

const file = join(ROOT, TOWER_TRAP_SHEET);
if (!existsSync(file)) {
  console.log('No tower-parts.png yet: the Rising Shaft keeps its stand-ins');
} else {
  mkdirSync(OUT, { recursive: true });
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sheet = { pixels: data, w: info.width, h: info.height };
  for (let i = 3; i < data.length; i += 4) if (data[i] < HAZE) data[i] = 0;

  // The piece's own pixels, cropped to its drawing (plus PAD), from its box: across only (`keep`
  // 'rows': its top and bottom kept as cut; 'cols': its sides), for a part of a longer piece.
  const trimmed = (p, keep) => {
    let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      if (p.pixels[(y * p.w + x) * 4 + 3] < 128) continue;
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
    // A box cut through a piece (the pillar's, the beam's parts) keeps its cut edges: only its own
    // sides are trimmed, across it.
    if (!def.opaque) piece = trimmed(piece, name.startsWith('shaft-pillar') ? 'rows' : name.startsWith('shaft-beam') ? 'cols' : undefined);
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
