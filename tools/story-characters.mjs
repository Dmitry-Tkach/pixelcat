// Prepares the story's characters for the opening's parallax scenes, from the owner's drawings:
// stills trimmed to the drawing at a set height, strips cut into frames, drawings of several
// characters cut apart, and animation sheets with a row of frames for each character.
// Pix: his idle strip's cells at the owner's own size, not the game's (which are shrunk to 0.64), as
// the story shows him bigger than the levels do.
// Run: node tools/story-characters.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/assets/adventure/story/characters');

// Each character: the owner's drawing, and its height once prepared, in pixels (twice what the story
// shows it at, so a camera push stays sharp).
const CHARACTERS = {
  sidi: { from: 'images/sprites/sidi/design.png', height: 360 },
  // The old wizard's flying pack alone, as it flies to Sidi (the gift).
  'fly-pack': { from: 'images/sprites/sidi/fly-pack.png', height: 300 },
};
// A character's poses, each drawn alone on its own picture by the owner at the same size: all kept at
// one `scale` (of the drawings), so a pose change doesn't make it grow or shrink; each trimmed and
// saved as <name>-<pose>.png. It prints each pose's feet row and middle column, for STORY_CHARACTERS:
// the middle is the body's (robe and boots, POSE_BODY of its height down), so a thin staff off to
// one side doesn't pull it over, and the poses stand on the same spot.
const POSES = {
  wizard: {
    scale: 0.5,
    poses: {
      welcome: 'images/story/wizard/welcome.png',
      telling: 'images/story/wizard/telling.png',
      magic: 'images/story/wizard/magic.png',
      give: 'images/story/wizard/give.png',
    },
  },
};
const POSE_BODY = [0.6, 0.97];
// Strips cut into equal cells, kept at their size: `frames` cells, saved as <name>-1.png and on.
const STRIPS = {
  'pix-idle': { from: 'images/sprites/paws-cat/cat_idle_spriteshe.png', frames: 6 },
};
// Drawings of several characters side by side (on a see-through background): each is cut apart at
// the empty columns between them, left to right, trimmed and saved at `height` as <name>.png.
const GROUPS = {
  // The owner's drawing of Pix and Sidi in wonder, both facing right: still pictures of them
  // listening (the wizard's legend).
  wander: { from: 'images/story/opening/wander.png', names: ['pix-wonder', 'sidi-wonder'], height: 400 },
  // The owner's drawing of Pix and Sidi talking (the rune stone shot's): Pix from it stands in the
  // first shot, in the story's drawn style (the game's idle sprite didn't match it: owner, 2026-12-26).
  talking: { from: 'images/story/opening/talking.png', names: ['pix-talk', 'sidi-talk'], height: 400 },
  // Sidi with the wizard's flying pack on her back, proud, facing right (the end of the gift).
  'sidi-pack': { from: 'images/sprites/sidi/sidi-pack.png', names: ['sidi-pack'], height: 400 },
};
// Animation sheets: a row of frames for each character (`rows`, top to bottom), each frame drawn
// apart from the next on a see-through background. Every frame is found as one piece and placed in
// a cell the same for all of its row, lined up on the middle of its upper body (head and chest,
// SHEET_BODY of its height from the top), which runs steady while the legs, tail and scarf swing;
// saved as <name>-1.png and on. It prints each row's feet row and middle column, for
// STORY_CHARACTERS.
const SHEETS = {
  'running-sprite-3': { from: 'images/story/opening/running-sprite-3.png', rows: ['pix-run', 'sidi-run'] },
};
const SHEET_BODY = 0.55;
// A frame is a piece of at least SHEET_PIECE solid pixels; smaller bits near one (a whisker, a
// paw's gap) join it, and the rest are dropped. SHEET_PAD: room left round the frames, in pixels.
const SHEET_PIECE = 5000;
const SHEET_BIT = 30;
const SHEET_PAD = 10;
// The sheets' edges fade from see-through to solid between these strengths (out of 255): fainter is
// cleared, stronger made solid (ChatGPT's drawings come a little see-through).
const SHEET_FAINT = 32;
const SHEET_SOLID = 200;
// Pixels fainter than this (out of 255) are cleared: the haze some strips have (as cut-paws-cat.mjs).
const FAINT = 40;

mkdirSync(OUT, { recursive: true });
for (const [name, { from, height }] of Object.entries(CHARACTERS)) {
  // Trim first, into a buffer: sharp would resize before trimming in one chain.
  const trimmed = await sharp(join(ROOT, from)).trim({ threshold: 0 }).png().toBuffer();
  const info = await sharp(trimmed).resize({ height }).png().toFile(join(OUT, `${name}.png`));
  console.log(`${name}.png: ${info.width} x ${info.height}`);
}

for (const [name, { scale, poses }] of Object.entries(POSES)) {
  for (const [pose, from] of Object.entries(poses)) {
    const { data, info } = await sharp(join(ROOT, from)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 3; i < data.length; i += 4) if (data[i] < FAINT) data[i - 3] = data[i - 2] = data[i - 1] = data[i] = 0;
    // Resize first, then trim, each into a buffer (sharp resizes before trimming in one chain).
    const sized = await sharp(data, { raw: info }).resize(Math.round(info.width * scale)).png().toBuffer();
    const trimmed = await sharp(sized).trim({ threshold: 0 }).png().toBuffer();
    const out = await sharp(trimmed).raw().toBuffer({ resolveWithObject: true });
    const { width, height } = out.info;
    let sum = 0;
    let count = 0;
    for (let y = Math.floor(height * POSE_BODY[0]); y < Math.floor(height * POSE_BODY[1]); y++) {
      for (let x = 0; x < width; x++) if (out.data[(y * width + x) * 4 + 3] >= 128) { sum += x; count++; }
    }
    await sharp(trimmed).toFile(join(OUT, `${name}-${pose}.png`));
    console.log(`${name}-${pose}.png: ${width} x ${height}, feet ${height}, middle ${Math.round(sum / count)}`);
  }
}

for (const [name, { from, frames }] of Object.entries(STRIPS)) {
  const { data, info } = await sharp(join(ROOT, from)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < FAINT) data[i - 3] = data[i - 2] = data[i - 1] = data[i] = 0;
  const cell = Math.floor(info.width / frames);
  for (let c = 0; c < frames; c++) {
    await sharp(data, { raw: info })
      .extract({ left: c * cell, top: 0, width: cell, height: info.height })
      .png()
      .toFile(join(OUT, `${name}-${c + 1}.png`));
  }
  console.log(`${name}: ${frames} frames of ${cell} x ${info.height}`);
}

for (const [group, { from, names, height }] of Object.entries(GROUPS)) {
  const { data, info } = await sharp(join(ROOT, from)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < FAINT) data[i - 3] = data[i - 2] = data[i - 1] = data[i] = 0;
  // The columns with anything in them, and the runs of them: one character each.
  const used = Array.from({ length: info.width }, (_, x) => {
    for (let y = 0; y < info.height; y++) if (data[(y * info.width + x) * 4 + 3]) return true;
    return false;
  });
  const runs = [];
  for (let x = 0; x < info.width; x++) {
    if (used[x] && !used[x - 1]) runs.push([x, x]);
    if (used[x]) runs[runs.length - 1][1] = x;
  }
  // The widest runs are the characters (small specks on their own are dropped), left to right.
  const pieces = [...runs].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, names.length).sort((a, b) => a[0] - b[0]);
  if (pieces.length < names.length) throw new Error(`${group}: found ${pieces.length} characters, not ${names.length}`);
  for (const [i, [left, right]] of pieces.entries()) {
    const piece = await sharp(data, { raw: info }).extract({ left, top: 0, width: right + 1 - left, height: info.height })
      .png().toBuffer();
    const trimmed = await sharp(piece).trim({ threshold: 0 }).png().toBuffer();
    const out = await sharp(trimmed).resize({ height }).png().toFile(join(OUT, `${names[i]}.png`));
    console.log(`${names[i]}.png: ${out.width} x ${out.height} (from ${group})`);
  }
}

for (const [sheet, { from, rows }] of Object.entries(SHEETS)) {
  const { data, info } = await sharp(join(ROOT, from)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  for (let i = 3; i < data.length; i += 4) {
    data[i] = Math.round(Math.min(1, Math.max(0, (data[i] - SHEET_FAINT) / (SHEET_SOLID - SHEET_FAINT))) * 255);
  }
  // The solid pieces, each a list of its pixels and its box.
  const solid = (p) => data[p * 4 + 3] >= 128;
  const seen = new Uint8Array(W * H);
  const pieces = [];
  for (let start = 0; start < W * H; start++) {
    if (seen[start] || !solid(start)) continue;
    const piece = { left: W, right: 0, top: H, bottom: 0, pixels: [] };
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = Math.floor(p / W);
      piece.pixels.push(p);
      piece.left = Math.min(piece.left, x);
      piece.right = Math.max(piece.right, x);
      piece.top = Math.min(piece.top, y);
      piece.bottom = Math.max(piece.bottom, y);
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q >= 0 && q < W * H && !seen[q] && solid(q)) { seen[q] = 1; stack.push(q); }
      }
    }
    pieces.push(piece);
  }
  const frames = pieces.filter((p) => p.pixels.length >= SHEET_PIECE);
  for (const bit of pieces.filter((p) => p.pixels.length < SHEET_PIECE && p.pixels.length > SHEET_BIT)) {
    const cx = (bit.left + bit.right) / 2;
    const cy = (bit.top + bit.bottom) / 2;
    const host = frames.find((f) => cx >= f.left - 10 && cx <= f.right + 10 && cy >= f.top - 10 && cy <= f.bottom + 10);
    if (!host) continue;
    host.pixels.push(...bit.pixels);
    Object.assign(host, {
      left: Math.min(host.left, bit.left), right: Math.max(host.right, bit.right),
      top: Math.min(host.top, bit.top), bottom: Math.max(host.bottom, bit.bottom),
    });
  }
  // Rows: frames sorted by their middle, top to bottom, cut where the gap between them is widest.
  frames.sort((a, b) => (a.top + a.bottom) - (b.top + b.bottom));
  const byRow = rows.map(() => []);
  const mids = frames.map((f) => (f.top + f.bottom) / 2);
  const span = (mids[mids.length - 1] - mids[0]) || 1;
  for (const [i, f] of frames.entries()) {
    byRow[Math.min(rows.length - 1, Math.floor(((mids[i] - mids[0]) / span) * rows.length))].push(f);
  }
  for (const [r, row] of byRow.entries()) {
    row.sort((a, b) => a.left - b.left);
    const rowTop = Math.min(...row.map((f) => f.top));
    const rowBottom = Math.max(...row.map((f) => f.bottom));
    // Each frame's steady middle: its upper body's middle column.
    const anchors = row.map((f) => {
      const limit = f.top + (f.bottom - f.top) * SHEET_BODY;
      let sum = 0;
      let count = 0;
      for (const p of f.pixels) if (Math.floor(p / W) <= limit) { sum += p % W; count++; }
      return sum / count;
    });
    const left = Math.ceil(Math.max(...row.map((f, i) => anchors[i] - f.left))) + SHEET_PAD;
    const right = Math.ceil(Math.max(...row.map((f, i) => f.right - anchors[i]))) + SHEET_PAD;
    const width = left + right;
    const height = rowBottom - rowTop + 1 + SHEET_PAD * 2;
    for (const [i, f] of row.entries()) {
      const own = new Uint8Array(W * H);
      for (const p of f.pixels) own[p] = 1;
      // Soft edge pixels go too, but only right next to the frame, so stray specks stay out.
      const nextTo = (x, y) => {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const q = (y + dy) * W + x + dx;
            if (q >= 0 && q < W * H && own[q]) return true;
          }
        }
        return false;
      };
      const cell = Buffer.alloc(width * height * 4);
      for (let y = f.top - 2; y <= f.bottom + 2; y++) {
        for (let x = f.left - 2; x <= f.right + 2; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const p = y * W + x;
          if (!data[p * 4 + 3] || !(own[p] || nextTo(x, y))) continue;
          const cx = Math.round(x - anchors[i] + left);
          const cy = y - rowTop + SHEET_PAD;
          if (cx < 0 || cx >= width || cy < 0 || cy >= height) continue;
          data.copy(cell, (cy * width + cx) * 4, p * 4, p * 4 + 4);
        }
      }
      await sharp(cell, { raw: { width, height, channels: 4 } }).png().toFile(join(OUT, `${rows[r]}-${i + 1}.png`));
    }
    console.log(`${rows[r]}: ${row.length} frames of ${width} x ${height}, feet ${height - SHEET_PAD}, middle ${left} (from ${sheet})`);
  }
}
