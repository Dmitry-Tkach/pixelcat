// Prepares the Crystal Cavern world's art into public/assets/adventure/caves: the tiles, pickups,
// chests and signs from the free Crystal Caves pack (images/assets/worlds/cristal-caves), and the owner's decorations
// (images/levels/cristal-cave, prompts/crystal-cave/look/03-decorations.md). Its backdrop, the owner's too, is
// tools/adventure-backdrop-art.mjs's.
// Anything the world doesn't have of its own comes from the Wood world (data/adventure/index.js).
// It only writes its own pictures, so it can be run alone; npm run assets runs it too.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CRYSTAL_THORNS } from '../src/data/adventure/spikes.js';
import { readSheet } from './sheetPieces.mjs';
import { buildTileStrip, shrinkPieces, soilVariants } from './adventureTileArt.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACK = join(ROOT, 'images', 'assets', 'worlds', 'cristal-caves');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'caves');
const HALF = 0.5;

// The pack's tile folder is spelled 'Platfromer', but its files say 'Platformer'.
const pack = (folder, name) => join(PACK, folder, `Crystal_Caves_Forest_2D_Platformer_Tileset_${folder.replace('Platfromer', 'Platformer')} - ${name}.png`);
const tile = (name, scale = HALF) => [pack('Platfromer', name), scale];
const item = (name, scale = HALF) => [pack('Collectable Object', name), scale];
const thing = (name, scale = HALF) => [pack('Environment', name), scale];

// Each entry: game name, pack picture, scale.
const CAVES = {
  'ground-top-left': tile('Ground 04'), 'ground-top': tile('Ground 02'), 'ground-top-right': tile('Ground 08'),
  'soil-left': tile('Ground 09'), soil: tile('Ground 06'), 'soil-right': tile('Ground 13'),
  'ledge-left': tile('Ground 10'), ledge: tile('Ground 11'), 'ledge-right': tile('Ground 12'),
  bridge: tile('Bridge Part 01', 1),
  stone: tile('Stone'), ladder: tile('Ladder'), bonus: tile('Bonus'), 'bonus-used': tile('Brick 02'), box: tile('Wooden Box'), barrel: tile('Wooden Barrel'),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`coin-${n}`, item(`Coin 0${n}`, 0.375)])),
  gem: item('Crystal', 0.4), key: item('Golden Key', 0.45), 'silver-key': item('Silver Key', 0.45), heart: item('Life', 0.4),
  // The pack's chests, named as the Autumn pack's are: its 'Silver' chest is the gold one.
  'chest-silver-locked': item('Locked Golden Treasure Box'), 'chest-silver-open': item('Unlocked Golden Treasure Box'),
  'chest-locked': item('Locked Silver Treasure Box'), 'chest-open': item('Unlocked Silver Treasure Box'),
  'sign-right': thing('Signpost 01'), 'sign-up': thing('Signpost 02'),
};
// Things that stand on the ground: their empty rows below are cut off (see shrinkPieces).
const STANDS = new Set(['chest-locked', 'chest-open', 'chest-silver-locked', 'chest-silver-open', 'sign-right', 'sign-up', 'barrel']);
// The rock's pebbles and cracks, in the cave's blues.
const SOIL = { pebble: '#2f3c7c', shine: '#4c5cae', dark: '#161d44', root: '#18204a', rootLight: '#33427f' };

mkdirSync(OUT, { recursive: true });
await shrinkPieces(CAVES, OUT, STANDS);
await buildTileStrip(OUT, soilVariants(SOIL), { corners: true });

const save = (name, input) => sharp(input).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));

// ----- The owner's decorations -----

// The sheet, its things row by row, left to right, as the prompt laid them out.
const SHEET = join(ROOT, 'images', 'levels', 'cristal-cave', 'Crystal Cavern Platformer Asset Sheet.png');
const SHEET_ROWS = [
  ['violet-crystals', 'teal-crystals', 'rocks', 'mushrooms', 'curly-plant'],
  ['hang-stones', 'hang-crystals', 'vine-1', 'vine-2'],
  ['tree', 'crystal-pile', 'pillar', 'mine-cart', 'mine-lamp'],
];
// What each is made into: its name in the game, the thing on the sheet, how big (of its drawn size, never over 1), and
// its shine's colour, if it has light in it.
const VIOLET = [170, 95, 255], TEAL = [60, 190, 205];
const DECORATIONS = [
  ['decor-crystal-1', 'violet-crystals', 0.42, VIOLET], ['decor-crystal-2', 'teal-crystals', 0.42, TEAL], ['decor-rock', 'rocks', 0.38],
  ['decor-mushrooms', 'mushrooms', 0.42, VIOLET], ['decor-plant', 'curly-plant', 0.42],
  ['decor-hang-1', 'hang-crystals', 0.3], ['decor-hang-2', 'hang-stones', 0.23], ['decor-vine-1', 'vine-1', 0.38], ['decor-vine-2', 'vine-2', 0.38],
  ['hang-crystals', 'hang-crystals', 0.75], ['hang-stones', 'hang-stones', 0.75],
  ['tree', 'tree', 0.85], ['crystal-pile', 'crystal-pile', 0.6], ['pillar', 'pillar', 0.7], ['mine-cart', 'mine-cart', 0.6], ['mine-lamp', 'mine-lamp', 0.65],
];
// The sheet's crystals are brighter than the puzzle allows: a little darker and duller, so its own stand out.
const SHEET_LIGHT = { brightness: 0.82, saturation: 0.85 };

// The soft shine under a thing with light in it, with `room` round it to fade out, strongest at the top and gone at
// its foot, where its rocks are.
const SHINE = { room: 14, blur: 4.5, strength: 0.6 };
async function withShine(picture, colour) {
  const { data, info: { width, height } } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { room } = SHINE, w = width + room * 2, h = height + room;
  const mask = Buffer.alloc(w * h);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) mask[(y + room) * w + x + room] = data[(y * width + x) * 4 + 3];
  const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(SHINE.blur).extractChannel(0).raw().toBuffer();
  const shine = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fromEdge = Math.min(x, w - 1 - x, y); // nothing left at the edges, whatever the blur
    const a = soft[y * w + x] * SHINE.strength * Math.min(1, fromEdge / 4) * Math.min(1, (h - 1 - y) / (h * 0.6));
    shine.set([...colour, Math.round(a)], (y * w + x) * 4);
  }
  return sharp(shine, { raw: { width: w, height: h, channels: 4 } }).composite([{ input: picture, left: room, top: room }]).png().toBuffer();
}

const things = await readSheet(SHEET, SHEET_ROWS);
for (const [name, from, scale, shine] of DECORATIONS) {
  const { pixels, w, h } = things[from];
  const small = await sharp(await sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).trim({ background: '#0000', threshold: 0 }).png().toBuffer())
    .resize({ width: Math.round(w * scale) }).modulate(SHEET_LIGHT).png().toBuffer();
  await save(name, shine ? await withShine(small, shine) : small);
}

// ----- The owner's crystal thorns (data/adventure/spikes.js) -----

// Bright as drawn: they're a danger. Their rocks' uneven foot (or, hanging, top) is cut level, to sit on the ground.
const THORNS = join(ROOT, 'images', 'levels', 'cristal-cave', 'traps', 'crystal-thorns.png');
const THORN_SCALE = 0.295, THORN_LEVEL = 9;
const thorns = await readSheet(THORNS, [CRYSTAL_THORNS.pictures, CRYSTAL_THORNS.roof.pictures]);
for (const [name, { pixels, w, h }] of Object.entries(thorns)) {
  const { data, info } = await sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).trim({ background: '#0000', threshold: 0 }).png().toBuffer({ resolveWithObject: true });
  const level = await sharp(data).extract({ left: 0, top: CRYSTAL_THORNS.roof.pictures.includes(name) ? THORN_LEVEL : 0, width: info.width, height: info.height - THORN_LEVEL }).png().toBuffer();
  await save(name, await sharp(level).resize({ width: Math.round(info.width * THORN_SCALE) }).png().toBuffer());
}

// The scenery that stands behind the level: the same, darker, so it stays back and the ray shows over it.
const BACK_LIGHT = { brightness: 0.5, saturation: 0.8 };
for (const name of ['tree', 'pillar']) await save(`${name}-back`, await sharp(join(OUT, `${name}.png`)).modulate(BACK_LIGHT).png().toBuffer());

// The cave's inside wall, in tunnels: its own plain rock in the dark, which repeats with no join. (The pack's
// square of it has glowing crystals, cut through where it repeats.)
await save('cave-back', await sharp(join(OUT, 'soil.png')).modulate({ brightness: 0.45, saturation: 0.8 }).png().toBuffer());

console.log(`Crystal Cavern: ${Object.keys(CAVES).length} pictures of the pack, the owner's decorations and its tiles`);
