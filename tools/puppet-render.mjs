// Draws a puppet (the practice knight or Rocco) as a picture, to check it without a browser: his pose
// beside the assembled character his sheet shows, at the same size; or, with PUPPET_OVERLAY=1, drawn
// over the sheet's character, half see-through, to compare every part's place.
// PUPPET_POSE=<name>: a pose (default stand). PUPPET_TIME=<seconds>: his idle at that moment (default:
// none). PUPPET_FRAMES=<n>: n moments of one idle loop side by side. PUPPET_JOINTS=1: his joints.
// PUPPET_FACE=<look>: Rocco's face (idle, his drawn quiet head, by default). PUPPET_STRENGTH=<k>: every idle move k times bigger, to check no
// joint opens a gap. PUPPET_EMOTE=<feeling>: Rocco's drawn head for a feeling (ROCCO_EMOTES), at
// PUPPET_EMOTE_T seconds into it (default 1).
// Run: node tools/puppet-render.mjs <knight|rocco> out.png
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [who = 'rocco', out = `${who}.png`] = process.argv.slice(2);
const env = process.env;
const poseName = env.PUPPET_POSE ?? 'stand';
const look = env.PUPPET_FACE ?? 'idle';
const frames = Number(env.PUPPET_FRAMES ?? 0);
const at = env.PUPPET_TIME === undefined ? null : Number(env.PUPPET_TIME);
const strength = Number(env.PUPPET_STRENGTH ?? 1);

// Each puppet: where its pictures are, its manifest's name, its idle (to make stronger) and how to pose it.
const PUPPETS = {
  knight: async () => {
    const { KNIGHT_PATH } = await import('../src/data/adventure/knight.js');
    const rig = await import('../src/systems/adventure/knightRig.js');
    return { path: KNIGHT_PATH, manifest: 'knight.json', idle: rig.KNIGHT_IDLE, pose: (t) => rig.knightPose(t, poseName) };
  },
  rocco: async () => {
    const { ROCCO_PATH } = await import('../src/data/adventure/roccoPuppet.js');
    const { ROCCO_HEADS_PATH, ROCCO_HEAD_FRAMES } = await import('../src/data/adventure/roccoHeads.js');
    const rig = await import('../src/systems/adventure/roccoRig.js');
    const emote = env.PUPPET_EMOTE ? { name: env.PUPPET_EMOTE, t: Number(env.PUPPET_EMOTE_T ?? 1) } : null;
    return {
      path: ROCCO_PATH, manifest: 'rocco.json', idle: rig.ROCCO_IDLE, pose: (t) => rig.roccoPose(t, poseName, look, emote),
      // (His drawn heads are in a folder of their own.)
      file: (picture) => (picture in ROCCO_HEAD_FRAMES ? join(ROOT, 'public', ROCCO_HEADS_PATH, `${picture}.png`) : null),
    };
  },
};
const puppet = await PUPPETS[who]();
const DIR = join(ROOT, 'public', puppet.path);
const manifest = JSON.parse(readFileSync(join(DIR, puppet.manifest), 'utf8'));
if (strength !== 1) {
  const grow = (o) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'object') grow(v); else if (['bob', 'turn', 'skew'].includes(k) || Array.isArray(o)) o[k] = v * strength; };
  for (const [k, v] of Object.entries(puppet.idle)) if (k !== 'blink' && typeof v === 'object') grow(v); else if (k === 'bob') puppet.idle.bob *= strength;
}

// A cell big enough for him, his feet's middle at FEET.
const H = Math.ceil(manifest.height * 1.15);
const CELL = { w: Math.ceil(manifest.height * 0.95), h: H }, FEET = { x: Math.round(CELL.w * 0.55), y: H - 40 };

// One picture of him at a moment: every part, by its transform, about its middle.
async function drawPuppet(t) {
  const { parts, joints } = puppet.pose(t);
  const layers = [];
  for (const p of parts) {
    const [a, b, c, d] = p.m;
    // An affine map keeps the picture's middle in the middle of what it makes.
    const img = await sharp(puppet.file?.(p.picture) ?? join(DIR, `${p.picture}.png`)).affine([[a, c], [b, d]], { background: { r: 0, g: 0, b: 0, alpha: 0 }, interpolator: 'bicubic' }).png().toBuffer();
    const meta = await sharp(img).metadata();
    layers.push(clip(img, meta, Math.round(FEET.x + p.x - meta.width / 2), Math.round(FEET.y + p.y - meta.height / 2)));
  }
  if (env.PUPPET_JOINTS === '1') for (const j of joints) {
    const svg = '<svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="#ff3b3b" stroke="#fff" stroke-width="2"/></svg>';
    layers.push({ input: Buffer.from(svg), left: Math.round(FEET.x + j.x - 7), top: Math.round(FEET.y + j.y - 7) });
  }
  return sharp({ create: { width: CELL.w, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite((await Promise.all(layers)).filter(Boolean)).png().toBuffer();
}

// A piece cut to fit the cell (sharp needs every piece inside the canvas).
async function clip(img, meta, left, top) {
  const x0 = Math.max(0, -left), y0 = Math.max(0, -top);
  const w = Math.min(meta.width - x0, CELL.w - left - x0), h = Math.min(meta.height - y0, CELL.h - top - y0);
  if (w <= 0 || h <= 0) return null;
  const input = x0 || y0 || w < meta.width || h < meta.height ? await sharp(img).extract({ left: x0, top: y0, width: w, height: h }).toBuffer() : img;
  return { input, left: left + x0, top: top + y0 };
}

// The sheet's assembled character, in a cell, his feet on FEET.
async function assembled() {
  const { x0, y0, w, h, feetX } = manifest.assembled;
  const img = await sharp(join(ROOT, manifest.sheet)).extract({ left: x0, top: y0, width: w, height: h }).png().toBuffer();
  return sharp({ create: { width: CELL.w, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite([{ input: img, left: Math.round(FEET.x - (feetX - x0)), top: FEET.y - h }]).png().toBuffer();
}

const faded = async (png, alpha) => sharp(png).ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, alpha]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();

let result;
if (frames) {
  const seconds = puppet.idle.seconds;
  const cells = await Promise.all(Array.from({ length: frames }, (_, i) => drawPuppet((i / frames) * seconds)));
  result = sharp({ create: { width: CELL.w * frames, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite(cells.map((input, i) => ({ input, left: i * CELL.w, top: 0 })));
} else if (env.PUPPET_OVERLAY === '1') {
  result = sharp(await assembled()).composite([{ input: await faded(await drawPuppet(at), 140) }]);
} else {
  const [body, sheet] = await Promise.all([drawPuppet(at), assembled()]);
  result = sharp({ create: { width: CELL.w * 2, height: CELL.h, channels: 4, background: '#8d8d8d' } })
    .composite([{ input: body, left: 0, top: 0 }, { input: sheet, left: CELL.w, top: 0 }]);
}
await result.png().toFile(out);
console.log(out);
