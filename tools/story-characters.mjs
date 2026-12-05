// Prepares the story's characters for the opening's parallax scenes, from the owner's drawings:
// stills trimmed to the drawing at a set height, strips cut into frames, and drawings of several
// characters cut apart.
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
};
// Strips cut into equal cells, kept at their size: `frames` cells, saved as <name>-1.png and on.
const STRIPS = {
  'pix-idle': { from: 'images/sprites/paws-cat/cat_idle_spriteshe.png', frames: 6 },
};
// Drawings of several characters side by side (on a see-through background): each is cut apart at
// the empty columns between them, left to right, trimmed and saved at `height` as <name>.png.
const GROUPS = {
  run: { from: 'images/story/opening/run.png', names: ['pix-run', 'sidi-run'], height: 480 },
};
// Pixels fainter than this (out of 255) are cleared: the haze some strips have (as cut-paws-cat.mjs).
const FAINT = 40;

mkdirSync(OUT, { recursive: true });
for (const [name, { from, height }] of Object.entries(CHARACTERS)) {
  // Trim first, into a buffer: sharp would resize before trimming in one chain.
  const trimmed = await sharp(join(ROOT, from)).trim({ threshold: 0 }).png().toBuffer();
  const info = await sharp(trimmed).resize({ height }).png().toFile(join(OUT, `${name}.png`));
  console.log(`${name}.png: ${info.width} x ${info.height}`);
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
