// Draws frames of a story shot as pictures, without a browser: the painting's layers and the cast
// where the camera puts them at each time, with the same camera code the game uses
// (systems/adventure/storyParallax.js). For checking a shot: that nothing tears, shows twice or
// leaves a hole as the camera moves, and that the characters stand where they should. Sparkles,
// glows, words, breathing and a runner's hop are left out.
//
// Run: node tools/story-frame.mjs <shot> [seconds ...]  (default: its start, middle and end)
// Writes images/story/opening/preview/<shot>-<seconds>.png for each, and with more than one,
// <shot>-sheet.png: all of them side by side, two to a row, at half size.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import {
  cameraAt, entryAt, layerFor, nearnessAt, pathAt, placeAt,
} from '../src/systems/adventure/storyParallax.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const PREVIEW = join(ROOT, 'images/story/opening/preview');
// The game's screen, in pixels.
const VIEW = { width: 1280, height: 720 };
// The sheet's pictures: this many to a row, at this width.
const SHEET_COLUMNS = 2;
const SHEET_WIDTH = 640;

const [id, ...times] = process.argv.slice(2);
const shot = STORY_SHOTS[id];
if (!shot) throw new Error(`No shot named ${id} in data/adventure/storyOpening.js`);
const seconds = times.length ? times.map(Number) : [0, shot.seconds / 2, shot.seconds];
const dir = join(PUBLIC, STORY_PATH, 'opening', shot.painting);
const manifest = JSON.parse(readFileSync(join(dir, 'layers.json'), 'utf8'));

/** One frame at `t` seconds, as a PNG buffer. */
async function frame(t) {
  const cam = cameraAt(shot.camera, t);
  // Everything to draw, in the game's order: each layer (in the pose the shot gives it now), and
  // each character just in front of the layer under its feet.
  const items = manifest.layers.map((layer, i) => {
    const look = layer.poses ? { ...layer, ...layer.poses[entryAt(shot.poses, t)?.pose ?? layer.pose] } : layer;
    return { order: i * 2, near: layer.near, file: join(dir, look.file), box: look };
  });
  for (const spot of shot.cast) {
    if (spot.path && t < spot.path[0].t) continue; // a runner shows up at its first key
    const at = spot.path ? { ...spot, ...pathAt(spot.path, t) } : spot;
    const near = nearnessAt(manifest.depth, at.x, at.y);
    const character = STORY_CHARACTERS[spot.who];
    items.push({
      order: layerFor(manifest.layers, near) * 2 + 1, near, file: join(PUBLIC, character.frames[0]), at, character,
    });
  }
  items.sort((a, b) => a.order - b.order);

  const parts = [];
  for (const item of items) {
    const place = placeAt(item.near, cam, manifest, VIEW);
    const meta = await sharp(item.file).metadata();
    let scale;
    let left;
    let top;
    if (item.character) {
      const { at, character } = item;
      scale = place.scale * (at.height ? at.height / meta.height : character.scale);
      const middle = at.flip ? meta.width - character.middle : character.middle;
      left = place.left + at.x * place.scale - middle * scale;
      top = place.top + at.y * place.scale - character.feet * scale;
    } else {
      // A layer's picture may be sharper than the painting (a drawn character): its size there is
      // its box's width.
      scale = (place.scale * item.box.width) / meta.width;
      left = place.left + item.box.x * place.scale;
      top = place.top + item.box.y * place.scale;
    }
    const w = Math.round(meta.width * scale);
    const h = Math.round(meta.height * scale);
    let picture = sharp(item.file);
    if (item.at?.flip) picture = picture.flop();
    const resized = await picture.resize(w, h).png().toBuffer();
    // sharp needs whole offsets and pieces inside the canvas: clip what's off screen.
    const x = Math.round(left);
    const y = Math.round(top);
    const cropLeft = Math.max(0, -x);
    const cropTop = Math.max(0, -y);
    const cropWidth = Math.min(w - cropLeft, VIEW.width - Math.max(0, x));
    const cropHeight = Math.min(h - cropTop, VIEW.height - Math.max(0, y));
    if (cropWidth <= 0 || cropHeight <= 0) continue;
    const input = await sharp(resized)
      .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight }).png().toBuffer();
    parts.push({ input, left: Math.max(0, x), top: Math.max(0, y) });
  }
  // Magenta under it all: any hole the layers leave shows at once.
  return sharp({ create: { ...VIEW, channels: 4, background: '#ff00ff' } }).composite(parts).png().toBuffer();
}

mkdirSync(PREVIEW, { recursive: true });
const frames = [];
for (const t of seconds) {
  const png = await frame(t);
  const file = join(PREVIEW, `${id}-${t}.png`);
  await sharp(png).toFile(file);
  frames.push(png);
  console.log(file);
}
if (frames.length > 1) {
  const cellHeight = Math.round((SHEET_WIDTH * VIEW.height) / VIEW.width);
  const rows = Math.ceil(frames.length / SHEET_COLUMNS);
  const parts = await Promise.all(frames.map(async (png, i) => ({
    input: await sharp(png).resize(SHEET_WIDTH).toBuffer(),
    left: (i % SHEET_COLUMNS) * SHEET_WIDTH,
    top: Math.floor(i / SHEET_COLUMNS) * cellHeight,
  })));
  const file = join(PREVIEW, `${id}-sheet.png`);
  await sharp({ create: { width: SHEET_WIDTH * SHEET_COLUMNS, height: cellHeight * rows, channels: 3, background: '#000' } })
    .composite(parts).png().toFile(file);
  console.log(file);
}
