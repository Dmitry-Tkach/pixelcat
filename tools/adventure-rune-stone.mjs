// Prepares the owner's rune stone (images/levels/autumn/stone-rune.png, and its cracked look,
// "stone -ruhe-collapse.png", 2026-11-29): the stone the Storm Owl crashes into in its fights
// (data/adventure/rocks.js, a rock with look: 'rune'). Writes public/assets/adventure/autumn/rune-stone/:
// - whole.png: the stone, trimmed to its drawing;
// - cracked.png: the cracked stone, without the bits drawn flying off it (they'd hang in the air);
// - chunk-N.png: those flying bits, each on its own, to fly off as the owl crashes into it;
// - rune-stone.json: each picture's size, and where each chunk was drawn on the cracked stone (px from
//   its top left), and where each picture's foot is: the middle of the bottom of its stone (px), so
//   the two stand in the same place.
// The owner's files are only read. Run: node tools/adventure-rune-stone.mjs
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = { whole: 'images/levels/autumn/stone-rune.png', cracked: 'images/levels/autumn/stone -ruhe-collapse.png' };
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'autumn', 'rune-stone');
// A piece is a joined run of pixels at least this solid (alpha); smaller than `speck` pixels it's dirt.
// A piece whose bottom is this near the picture's bottom (a share of its height) lies on the ground.
const SOLID = 40, SPECK = 30, GROUND = 0.1;

// The picture's pieces: joined runs of solid pixels, each with its pixels and box, biggest first.
function pieces(data, w, h) {
  const label = new Int32Array(w * h).fill(-1), found = [];
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] < SOLID || label[i] >= 0) continue;
    const piece = { pixels: [], x0: w, y0: h, x1: 0, y1: 0 };
    const stack = [i];
    label[i] = found.length;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      piece.pixels.push(p);
      piece.x0 = Math.min(piece.x0, x); piece.x1 = Math.max(piece.x1, x); piece.y0 = Math.min(piece.y0, y); piece.y1 = Math.max(piece.y1, y);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) {
        const nx = x + dx, ny = y + dy, q = ny * w + nx;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && label[q] < 0 && data[q * 4 + 3] >= SOLID) { label[q] = found.length; stack.push(q); }
      }
    }
    found.push(piece);
  }
  return found.sort((a, b) => b.pixels.length - a.pixels.length);
}

// A picture of only these pixels (a soft edge's faint pixels beside them too), cut to their box.
async function cutOut(data, w, h, keep, box) {
  const out = Buffer.alloc(data.length);
  const mine = new Uint8Array(w * h);
  for (const p of keep) mine[p] = 1;
  for (let i = 0; i < w * h; i++) {
    // A faint pixel goes with the piece it touches.
    const near = mine[i] || (data[i * 4 + 3] > 0 && data[i * 4 + 3] < SOLID && [1, -1, w, -w].some((d) => mine[i + d]));
    if (near) data.copy(out, i * 4, i * 4, i * 4 + 4);
  }
  const width = box.x1 - box.x0 + 1, height = box.y1 - box.y0 + 1;
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).extract({ left: box.x0, top: box.y0, width, height }).png().toBuffer();
}

const boxOf = (list) => ({ x0: Math.min(...list.map((p) => p.x0)), y0: Math.min(...list.map((p) => p.y0)), x1: Math.max(...list.map((p) => p.x1)), y1: Math.max(...list.map((p) => p.y1)) });

mkdirSync(OUT, { recursive: true });
const manifest = { parts: {} };
for (const [name, file] of Object.entries(SOURCE)) {
  const { data, info } = await sharp(join(ROOT, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const all = pieces(data, w, h).filter((p) => p.pixels.length >= SPECK);
  const [stone, ...rest] = all;
  // On the ground (the rocks lying by it): kept with the stone. In the air: chunks flying off it.
  const lying = rest.filter((p) => p.y1 >= h * (1 - GROUND));
  const flying = rest.filter((p) => p.y1 < h * (1 - GROUND));
  const kept = [stone, ...lying], box = boxOf(kept);
  const picture = await cutOut(data, w, h, kept.flatMap((p) => p.pixels), box);
  await sharp(picture).toFile(join(OUT, `${name}.png`));
  const foot = { x: (stone.x0 + stone.x1) / 2 - box.x0, y: stone.y1 - box.y0 };
  manifest.parts[name] = { w: box.x1 - box.x0 + 1, h: box.y1 - box.y0 + 1, foot };
  if (name !== 'cracked') continue;
  manifest.chunks = [];
  for (const [i, chunk] of flying.entries()) {
    const key = `chunk-${i + 1}`;
    await sharp(await cutOut(data, w, h, chunk.pixels, chunk)).toFile(join(OUT, `${key}.png`));
    manifest.chunks.push({ key, w: chunk.x1 - chunk.x0 + 1, h: chunk.y1 - chunk.y0 + 1, x: (chunk.x0 + chunk.x1) / 2 - box.x0, y: (chunk.y0 + chunk.y1) / 2 - box.y0 });
  }
}
writeFileSync(join(OUT, 'rune-stone.json'), JSON.stringify(manifest, null, 2));
console.log(`Rune stone: whole, cracked, ${manifest.chunks.length} chunks`);
