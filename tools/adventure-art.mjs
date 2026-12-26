// Prepares the art for the adventure levels from the free world packs in images/assets/worlds, at the
// size the game uses and with short names. The packs are left alone.
// Tiles are drawn at 128px and used at 64px, so the battle cat is about two tiles tall.
// Run: npm run assets (or node tools/adventure-art.mjs)
import sharp from 'sharp';
import { CRATE_KINDS, crateSvg } from './ammo-crate-art.mjs';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENEMIES, PACK_FRAMES, enemyLayout } from '../src/data/adventure/enemies.js';
import { FLASH, GUNNERS, gunnerLayout } from '../src/data/adventure/gunners.js';
import { PILLAR } from '../src/data/adventure/index.js';
import { EXPLOSION } from '../src/data/adventure/ammo.js';
import { backdropLayer, buildTileStrip, shrinkPieces, soilVariants } from './adventureTileArt.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORLDS = join(ROOT, 'images', 'assets', 'worlds');
const OUT = join(ROOT, 'public', 'assets', 'adventure');
const HALF = 0.5;

// The Wood world (World Tree Roots). Each entry: game name, pack folder and file name, scale.
const WOOD_PREFIX = 'World_Tree_Roots_2D_Platformer_Tileset';
// The pack's tile folder is spelled 'Platfromer', but its files say 'Platformer'.
const wood = (folder, name) => join(WORLDS, 'wood', folder, `${WOOD_PREFIX}_${folder.replace('Platfromer', 'Platformer')} - ${name}.png`);
const WOOD = {
  // Ground, drawn as one block of soil with a grassy top, and floating ledges.
  'ground-top-left': [wood('Platfromer', 'Ground 04'), HALF],
  'ground-top': [wood('Platfromer', 'Ground 02'), HALF],
  'ground-top-right': [wood('Platfromer', 'Ground 08'), HALF],
  'soil-left': [wood('Platfromer', 'Ground 09'), HALF],
  soil: [wood('Platfromer', 'Ground 06'), HALF],
  'soil-right': [wood('Platfromer', 'Ground 13'), HALF],
  'ledge-left': [wood('Platfromer', 'Ground 10'), HALF],
  ledge: [wood('Platfromer', 'Ground 11'), HALF],
  'ledge-right': [wood('Platfromer', 'Ground 12'), HALF],
  bridge: [wood('Platfromer', 'Bridge Part 01'), 1],
  stone: [wood('Platfromer', 'Stone'), HALF],
  roots: [wood('Platfromer', 'Ground Additional 03'), HALF],
  ladder: [wood('Platfromer', 'Ladder'), HALF],
  spike: [wood('Platfromer', 'Spike'), HALF],
  bonus: [wood('Platfromer', 'Bonus'), HALF],
  'bonus-used': [wood('Platfromer', 'Brick 02'), HALF],
  box: [wood('Platfromer', 'Wooden Box'), HALF],
  // Things to collect.
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`coin-${n}`, [wood('Collectable Object', `Coin 0${n}`), 0.375]])),
  gem: [wood('Collectable Object', 'Crystal'), 0.4],
  key: [wood('Collectable Object', 'Golden Key'), 0.45],
  'silver-key': [wood('Collectable Object', 'Silver Key'), 0.45],
  'chest-silver-locked': [wood('Collectable Object', 'Locked Silver Treasure Box'), HALF],
  'chest-silver-open': [wood('Collectable Object', 'Unlocked Silver Treasure Box'), HALF],
  'chest-locked': [wood('Collectable Object', 'Locked Golden Treasure Box'), HALF],
  'chest-open': [wood('Collectable Object', 'Unlocked Golden Treasure Box'), HALF],
  heart: [wood('Collectable Object', 'Life'), 0.4],
  mushroom: [wood('Collectable Object', 'Mushroom'), HALF],
  // Scenery.
  portal: [wood('Environment', 'Portal'), HALF],
  'bush-1': [wood('Environment', 'Bush 01'), HALF],
  'bush-2': [wood('Environment', 'Bush 02'), HALF],
  'plant-1': [wood('Environment', 'Plant 01'), HALF],
  'plant-2': [wood('Environment', 'Plant 02'), HALF],
  fence: [wood('Environment', 'Fence 02'), HALF],
  'sign-right': [wood('Environment', 'Signpost 01'), HALF],
  'sign-up': [wood('Environment', 'Signpost 02'), HALF],
  ivy: [wood('Environment', 'Ivy 02'), HALF],
  // A crumbling ledge's leaves, one cell wide.
  leaves: [wood('Environment', 'Leaves'), 0.25],
  rock: [wood('Environment', 'Rock 01'), HALF],
  statue: [wood('Environment', 'Statue'), HALF],
  lantern: [wood('Environment', 'Fireplace'), HALF],
  // The battle cat's bullet, from the gangsta cats pack.
  bullet: [join(WORLDS, 'characters', 'gangsta-cats', 'Png', 'Bullets', 'Artboard 1.png'), 0.4],
  // The gunners' bullet: the red one.
  'enemy-bullet': [join(WORLDS, 'characters', 'gangsta-cats', 'Png', 'Bullets', 'Artboard 1 copy 2.png'), 0.4],
};

// Clears only the folders this tool writes (wood, enemies, gunners, fx): the adventure's other
// folders are other tools' (the bosses, the Autumn world, the Storm Owl, the voices), some of them made
// from art that isn't kept, so wiping them would lose them.
for (const own of ['wood', 'enemies', 'gunners', 'fx']) rmSync(join(OUT, own), { recursive: true, force: true });
const out = join(OUT, 'wood');
mkdirSync(out, { recursive: true });
// Things that stand on the ground: their empty rows below are cut off (see shrinkPieces).
const STANDS = new Set(['chest-locked', 'chest-open', 'chest-silver-locked', 'chest-silver-open', 'portal', 'statue', 'bush-1', 'bush-2', 'plant-1', 'plant-2',
  'fence', 'sign-right', 'sign-up', 'rock', 'lantern', 'spike']);
await shrinkPieces(WOOD, out, STANDS);
// The elf archer's arrow (data/adventure/gunners.js), from the elves pack's puppet parts. The pack
// drew it tilted: it's turned to point straight right (the game turns it toward the cat), by the
// long axis of its pixels, then trimmed and shrunk to ARROW_LENGTH px. A soft glow round it
// (ARROW_GLOW) makes the thin arrow easy to see against the forest; the game adds a streak behind it.
{
  const ARROW_LENGTH = 46;
  const ARROW_GLOW = { radius: 4, color: [255, 236, 150], strength: 0.85 };
  const file = join(WORLDS, 'characters', 'elfs', '_SCML', '1', 'arrow.png');
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0, mx = 0, my = 0;
  for (let p = 0; p < info.width * info.height; p++) if (data[p * 4 + 3] > 128) { n++; mx += p % info.width; my += Math.floor(p / info.width); }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let p = 0; p < info.width * info.height; p++) {
    if (data[p * 4 + 3] <= 128) continue;
    const dx = p % info.width - mx, dy = Math.floor(p / info.width) - my;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  const tilt = 0.5 * Math.atan2(2 * sxy, sxx - syy) * 180 / Math.PI; // its long axis, clockwise from right
  const level = await sharp(file).rotate(-tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const trimmed = await sharp(level).trim({ threshold: 1 }).png().toBuffer();
  const small = await sharp(trimmed).resize({ width: ARROW_LENGTH }).extend({
    top: ARROW_GLOW.radius, bottom: ARROW_GLOW.radius, left: ARROW_GLOW.radius, right: ARROW_GLOW.radius, background: { r: 0, g: 0, b: 0, alpha: 0 },
  }).raw().toBuffer({ resolveWithObject: true });
  const { data: px, info: size } = small;
  const glowed = Buffer.alloc(px.length);
  const r = ARROW_GLOW.radius;
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      // The glow: strongest beside the arrow, fading to nothing `radius` px away.
      let near = 0;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx, yy = y + dy, d = Math.hypot(dx, dy);
          if (xx < 0 || yy < 0 || xx >= size.width || yy >= size.height || d > r) continue;
          near = Math.max(near, (px[(yy * size.width + xx) * 4 + 3] / 255) * (1 - d / (r + 1)));
        }
      }
      const i = (y * size.width + x) * 4;
      const glow = near * ARROW_GLOW.strength, art = px[i + 3] / 255;
      const a = art + glow * (1 - art);
      for (let c = 0; c < 3; c++) glowed[i + c] = a ? Math.round((px[i + c] * art + ARROW_GLOW.color[c] * glow * (1 - art)) / a) : 0;
      glowed[i + 3] = Math.round(a * 255);
    }
  }
  await sharp(glowed, { raw: { width: size.width, height: size.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(out, 'enemy-arrow.png'));
}
// The minigun the battle cat can find, in a power-up box: the gun is cut from the frame of him
// standing with it, the barrel and the gold housing, without his paws and chin, which are grey,
// white or red.
{
  const box = { left: 117, top: 113, width: 55, height: 29 };
  const allGunFrom = 142; // right of here, everything is gun
  const { data, info } = await sharp(join(ROOT, 'images', 'sprites', 'battle-cat', 'Idle (1).png')).extract(box).raw().toBuffer({ resolveWithObject: true });
  const w = info.width, n = w * info.height, keep = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const [r, g, b, a] = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2], data[p * 4 + 3]];
    if (a < 100) continue;
    if (p % w + box.left >= allGunFrom) { keep[p] = 1; continue; }
    const most = Math.max(r, g, b), least = Math.min(r, g, b);
    const metal = most < 85 || (r - b > 35 && r > 90);
    keep[p] = metal && least <= 200 && !(most - least < 22 && most >= 85) ? 1 : 0;
  }
  // Only its biggest piece: specks of his outline go.
  const piece = new Int32Array(n).fill(-1);
  let biggest = -1, biggestSize = 0;
  for (let start = 0, id = 0; start < n; start++, id++) {
    if (!keep[start] || piece[start] >= 0) continue;
    const stack = [start];
    piece[start] = id;
    let size = 0;
    while (stack.length) {
      const p = stack.pop();
      size += 1;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q >= 0 && q < n && keep[q] && piece[q] < 0) { piece[q] = id; stack.push(q); }
      }
    }
    if (size > biggestSize) { biggest = id; biggestSize = size; }
  }
  for (let p = 0; p < n; p++) if (piece[p] !== biggest) data[p * 4 + 3] = 0;
  const gun = await sharp(data, { raw: info }).trim().png().toBuffer();
  // It's found in a power-up box: a rounded square with a gold frame and a sky-blue face, lit from
  // the top, with the minigun inside on a soft glow, so the dark gun stands out.
  const BOX = 60;
  const powerUp = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${BOX}" height="${BOX}">
    <defs><linearGradient id="face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5ff"/><stop offset="1" stop-color="#3d6be0"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>
    <rect x="2" y="4" width="56" height="54" rx="12" fill="#2a1d14"/>
    <rect x="2" y="2" width="56" height="54" rx="12" fill="#f5b52e" stroke="#2a1d14" stroke-width="3"/>
    <rect x="8" y="8" width="44" height="42" rx="8" fill="url(#face)"/>
    <ellipse cx="30" cy="30" rx="24" ry="17" fill="url(#glow)"/>
    <rect x="12" y="11" width="36" height="7" rx="3.5" fill="#ffffff" opacity="0.35"/>
    <circle cx="9" cy="9" r="2.2" fill="#fff3c4"/><circle cx="51" cy="9" r="2.2" fill="#fff3c4"/>
    <circle cx="9" cy="49" r="2.2" fill="#a8741a"/><circle cx="51" cy="49" r="2.2" fill="#a8741a"/></svg>`);
  const inside = await sharp(gun).resize({ width: 42 }).toBuffer();
  const { height: gunH } = await sharp(inside).metadata();
  await sharp(powerUp).composite([{ input: inside, left: 9, top: Math.round(29 - gunH / 2) }])
    .png({ compressionLevel: 9 }).toFile(join(out, 'minigun.png'));
}

// The minigun's other ammunition (see data/adventure/ammo.js): an orange explosive round, recoloured
// from the pack's red one, which the gunners fire; a long green laser bolt; and a crate of each, a
// wooden crate with its round's badge on it, and one for standard rounds.
const BULLETS = join(WORLDS, 'characters', 'gangsta-cats', 'Png', 'Bullets');
await sharp(join(BULLETS, 'Artboard 1 copy 2.png')).modulate({ hue: 32, brightness: 1.15 }).resize({ width: 54 }).png({ compressionLevel: 9 }).toFile(join(out, 'bullet-explosive.png'));
await sharp(join(BULLETS, 'Artboard 1 copy.png')).resize(72, 34, { fit: 'fill' }).png({ compressionLevel: 9 }).toFile(join(out, 'bullet-laser.png'));
// The crates themselves are drawn by tools/ammo-crate-art.mjs: a wooden crate with the round's badge.
for (const kind of CRATE_KINDS) {
  await sharp(Buffer.from(crateSvg(kind))).png({ compressionLevel: 9 }).toFile(join(out, `ammo-${kind}.png`));
}

// The earth pillar that holds an island up, in three parts, so the scene can build one of any height
// from the island down to what's below it: the cap under the island, the middle, which repeats
// (every other copy upside down, so they always join), and the base standing on the ground.
// PILLAR in data/adventure/index.js has the heights of the cuts.
const roots = join(out, 'roots.png');
for (const [name, top, bottom] of [['pillar-cap', PILLAR.capFrom, PILLAR.middleFrom], ['pillar-middle', PILLAR.middleFrom, PILLAR.baseFrom], ['pillar-base', PILLAR.baseFrom, PILLAR.height]]) {
  const { width } = await sharp(roots).metadata();
  await sharp(roots).extract({ left: 0, top, width, height: bottom - top }).png({ compressionLevel: 9 }).toFile(join(out, `${name}.png`));
}

// The ground, islands and bridge as one strip of 64px tiles, with variants of the plainest: the
// soil with pebbles, a buried root or a darker patch, and the ground's top with a pebble or two in
// its earth. The level picks them now and then, so the ground doesn't look like one tile repeated.
await buildTileStrip(out, soilVariants({ pebble: '#4d4535', shine: '#615843', dark: '#241f17', root: '#2a2219', rootLight: '#4a3a28' }));

// The two background layers, at the game's height.
for (const [name, layer] of [['back-far', '00'], ['back-near', '01']]) await backdropLayer(wood('Background', `Layer ${layer}`), out, name);

// The enemies and gunners, from the gangsta cats pack: each one's animations as a Phaser atlas (a
// grid of frames and a JSON list of where each frame is), keeping every step-th frame of the pack's.
const GANGSTA = join(ROOT, 'images', 'assets', 'worlds', 'characters', 'gangsta-cats', 'Png');
const ATLAS_COLUMNS = 10;

// frames: [{ name, file, clearRightOf }]. crop: the part of each pack frame kept, which is resized
// to w x h. clearRightOf: a frame's pixels right of this column (the pack's px) are wiped first.
async function writeAtlas(outDir, name, frames, crop, w, h) {
  const rows = Math.ceil(frames.length / ATLAS_COLUMNS);
  const atlas = { frames: {}, meta: { image: `${name}.png`, size: { w: w * Math.min(ATLAS_COLUMNS, frames.length), h: h * rows }, scale: '1' } };
  const pieces = await Promise.all(frames.map(async (frame, i) => {
    const x = (i % ATLAS_COLUMNS) * w;
    const y = Math.floor(i / ATLAS_COLUMNS) * h;
    atlas.frames[frame.name] = {
      frame: { x, y, w, h }, rotated: false, trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h },
    };
    const cut = sharp(frame.file).extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h });
    const kept = frame.clearRightOf === undefined ? cut : sharp(await wipeRightOf(cut, frame.clearRightOf - crop.x), { raw: { width: crop.w, height: crop.h, channels: 4 } });
    // (Cut, wiped, then resized: in one chain sharp would resize first.)
    const input = await sharp(await kept.png().toBuffer()).resize(w, h).toBuffer();
    return { input, left: x, top: y };
  }));
  await sharp({ create: { width: atlas.meta.size.w, height: atlas.meta.size.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(pieces).png({ compressionLevel: 9 }).toFile(join(outDir, `${name}.png`));
  writeFileSync(join(outDir, `${name}.json`), JSON.stringify(atlas));
}

// A picture's raw pixels, with everything right of column x made clear.
async function wipeRightOf(image, x) {
  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++) data.fill(0, (y * info.width + Math.max(0, x)) * 4, (y + 1) * info.width * 4);
  return data;
}

// A gunner's frames of one anim from a character pack (gunner.pack: its folder, under the packs'
// characters folder, and its files' prefix): every step-th of the move's files, in order.
function characterPackFrames(gunner, anim, { move, frames: expected, step, clearRightOf }) {
  const dir = join(WORLDS, 'characters', gunner.pack.dir);
  const files = readdirSync(dir).filter((f) => f.startsWith(`${gunner.pack.prefix}${move}_`) && f.endsWith('.png')).sort();
  if (files.length < expected) throw new Error(`${dir}: expected ${expected} ${move} frames, found ${files.length}`);
  return files.slice(0, expected).filter((_, i) => i % step === 0)
    .map((file, i) => ({ name: `${anim}-${i}`, file: join(dir, file), clearRightOf }));
}

// Every step-th file of a pack folder, checking it has as many as expected.
function packFrames(dir, expected, step, prefix) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
  if (files.length < expected) throw new Error(`${dir}: expected ${expected} frames, found ${files.length}`);
  return files.slice(0, expected).filter((_, i) => i % step === 0).map((file, i) => ({ name: `${prefix}-${i}`, file: join(dir, file) }));
}

const enemiesOut = join(OUT, 'enemies');
mkdirSync(enemiesOut, { recursive: true });
// The owner's drawn ones (a sheet) are cut by tools/adventure-autumn-characters.mjs instead.
for (const [kind, enemy] of Object.entries(ENEMIES)) {
  if (enemy.sheet) continue;
  const { frameW, frameH } = enemyLayout(kind);
  const frames = Object.entries(enemy.anims).flatMap(([anim, { folder, step }]) =>
    packFrames(join(GANGSTA, 'Enemies', enemy.source, folder), PACK_FRAMES[folder], step, anim));
  await writeAtlas(enemiesOut, kind, frames, enemy.crop, frameW, frameH);
}

const gunnersOut = join(OUT, 'gunners');
mkdirSync(gunnersOut, { recursive: true });
for (const [kind, gunner] of Object.entries(GUNNERS)) {
  if (gunner.sheet) continue;
  const { frameW, frameH } = gunnerLayout(kind);
  const frames = Object.entries(gunner.anims).flatMap(([anim, info]) => (gunner.pack
    ? characterPackFrames(gunner, anim, info)
    : packFrames(join(GANGSTA, 'Characters', gunner.source, info.folder), info.frames, info.step, anim)));
  await writeAtlas(gunnersOut, kind, frames, gunner.crop, frameW, frameH);
}
// The explosion of an explosive round: only the middle of the pack's big frames, where it is.
const fxOut = join(OUT, 'fx');
mkdirSync(fxOut, { recursive: true });
{
  const { crop, size } = EXPLOSION;
  await writeAtlas(fxOut, 'explosion', packFrames(join(GANGSTA, EXPLOSION.folder), EXPLOSION.frames, EXPLOSION.step, 'explosion'),
    crop, size, Math.round(crop.h * (size / crop.w)));
}
// The muzzle flash, whole frames, scaled down.
await writeAtlas(gunnersOut, 'flash', packFrames(join(GANGSTA, FLASH.folder), FLASH.frames, FLASH.step, 'flash'),
  { x: 0, y: 0, ...FLASH.size }, Math.round(FLASH.size.w * FLASH.scale), Math.round(FLASH.size.h * FLASH.scale));

console.log(`Adventure art prepared in public/assets/adventure (${Object.keys(WOOD).length + 2} images, ${Object.keys(ENEMIES).length} enemies, ${Object.keys(GUNNERS).length} gunners)`);
