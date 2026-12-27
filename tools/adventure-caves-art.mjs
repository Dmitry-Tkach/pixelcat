// Prepares the Crystal Cavern world's art into public/assets/adventure/caves: the tiles, pickups,
// plants and scenery from the free Crystal Caves pack (images/assets/worlds/cristal-caves), and its
// backdrop: the pack's cave, with its own glowing trees and crystals set in the shadows.
// Anything the world doesn't have of its own comes from the Wood world (data/adventure/index.js).
// It only writes its own pictures, so it can be run alone; npm run assets runs it too.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
  'decor-crystal-1': thing('Crystal 01', 0.38), 'decor-crystal-2': thing('Crystal 02', 0.38), 'decor-crystal-3': thing('Crystal 03', 0.38),
  'decor-rock': thing('Stone 01', 0.45), 'decor-stones': thing('Pile Stones', 0.35),
  'decor-hang-1': thing('Crystal spike', 0.42), 'decor-hang-2': thing('Stone spike', 0.45),
  tree: thing('Tree', 0.75), pillar: thing('Pillar', 0.75), 'crystal-pile': thing('Crystal pile 01', 0.55), 'crystal-rocks': thing('Crystal pile 02', 0.55),
  'violet-stones': thing('Pile Stones', 0.6), 'hang-crystals': thing('Crystal spike', 0.75), 'hang-stones': thing('Stone spike', 0.75),
  'rune-house': thing('Rune stone', 0.9), candles: thing('Candlestick', 0.6),
};
// Things that stand on the ground: their empty rows below are cut off (see shrinkPieces).
const STANDS = new Set(['chest-locked', 'chest-open', 'chest-silver-locked', 'chest-silver-open', 'sign-right', 'sign-up', 'barrel',
  'decor-crystal-1', 'decor-crystal-2', 'decor-crystal-3', 'decor-rock', 'decor-stones', 'tree', 'pillar', 'crystal-pile', 'crystal-rocks',
  'violet-stones', 'rune-house', 'candles']);
// The rock's pebbles and cracks, in the cave's blues.
const SOIL = { pebble: '#2f3c7c', shine: '#4c5cae', dark: '#161d44', root: '#18204a', rootLight: '#33427f' };

mkdirSync(OUT, { recursive: true });
await shrinkPieces(CAVES, OUT, STANDS);
await buildTileStrip(OUT, soilVariants(SOIL));

const save = (name, input) => sharp(input).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`));

// The small crystals' shine: the pack's is cut off short at its pictures' edges, so its faint rim is dropped,
// and a soft one is put under each crystal, with room round it to fade out, and fading away towards its foot.
const SHINE = { room: 14, blur: 4.5, strength: 0.75, rim: 70, footPx: 12 };
for (const [name, colour] of [['decor-crystal-1', [70, 215, 255]], ['decor-crystal-2', [120, 130, 255]], ['decor-crystal-3', [70, 215, 255]]]) {
  const { data, info: { width, height } } = await sharp(join(OUT, `${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { room } = SHINE, w = width + room * 2, h = height + room;
  const mask = Buffer.alloc(w * h);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4 + 3;
    if (data[i] < SHINE.rim) data[i] = 0;
    mask[(y + room) * w + x + room] = data[i];
  }
  const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(SHINE.blur).extractChannel(0).raw().toBuffer();
  const shine = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fromEdge = Math.min(x, w - 1 - x, y); // nothing left at the edges, whatever the blur
    const a = soft[y * w + x] * SHINE.strength * Math.min(1, fromEdge / 4) * Math.min(1, (h - 1 - y) / SHINE.footPx);
    shine.set([...colour, Math.round(a)], (y * w + x) * 4);
  }
  const crystal = await sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
  await save(name, await sharp(shine, { raw: { width: w, height: h, channels: 4 } }).composite([{ input: crystal, left: room, top: room }]).png().toBuffer());
}

// The scenery that stands behind the level: the same, darker, so it stays back and the ray shows over it.
const BACK_LIGHT = { brightness: 0.5, saturation: 0.8 };
for (const name of ['tree', 'pillar']) await save(`${name}-back`, await sharp(join(OUT, `${name}.png`)).modulate(BACK_LIGHT).png().toBuffer());

// The cave's inside wall: the plain middle of the pack's square (its edges have an outline).
const WALL = { left: 0, top: 24, width: 320, height: 280 };
await save('cave-back', await sharp(await sharp(pack('Platfromer', 'Ground Additional 07')).extract(WALL).png().toBuffer()).resize({ width: 160 }).png().toBuffer());

// ----- The backdrop, shown at the screen's height (720): the pack's two shadow layers, each side by side with
// itself as he goes, so its left and right edges must meet. The pack's don't, so each join is covered in the
// layer's own colour: the far one's by a pillar of rock from roof to floor, the near one's by a boulder.
const HIGH = 720;
const svg = (w, h, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
const layer = async (n) => {
  const png = await sharp(pack('Background', `Layer 0${n}`)).resize({ height: HIGH }).png().toBuffer();
  const { width } = await sharp(png).metadata();
  return { png: await sharp(png).extract({ left: 0, top: 0, width: width - 8, height: HIGH }).png().toBuffer(), width: width - 8 }; // its last columns are faded
};
const colourAt = async (png, x, y) => {
  const [r, g, b] = await sharp(png).extract({ left: x, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
  return `rgb(${r},${g},${b})`;
};
// One of the pack's glowing things, dimmed into the distance. at: the middle of its foot, on the layer.
const distant = async (name, { x, y, height, light, flip = false }) => {
  const picture = await sharp(pack('Environment', name)).resize({ height, withoutEnlargement: true }).flop(flip).modulate({ brightness: light, saturation: 0.85 }).png().toBuffer();
  const { width, height: tall } = await sharp(picture).metadata();
  return { input: picture, left: Math.round(x - width / 2), top: Math.round(y - tall) };
};
// Soft round glows where crystals light the mist.
const glows = (w, list) => svg(w, HIGH, `<defs>${list.map(({ colour, strength }, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${colour}" stop-opacity="${strength}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`).join('')}</defs>
  ${list.map(({ x, y, r }, i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${i})"/>`).join('')}`);

{
  const { png, width } = await layer(0);
  const dark = await colourAt(png, 200, HIGH - 20);
  // The pillar of rock over the join, half at each edge.
  const half = (x, way) => `<path d="M${x} 0 H${x + way * 150} C${x + way * 120} 90 ${x + way * 62} 150 ${x + way * 54} 270 C${x + way * 48} 370 ${x + way * 92} 420 ${x + way * 130} 520 V${HIGH} H${x} Z" fill="${dark}"/>`;
  await save('layer-far', await sharp(png).flatten({ background: dark }).composite([
    { input: glows(width, [{ x: 640, y: 480, r: 260, colour: '#4fd8ff', strength: 0.16 }, { x: 330, y: 470, r: 200, colour: '#8a6bff', strength: 0.2 }, { x: 1080, y: 470, r: 230, colour: '#4fd8ff', strength: 0.14 }]) },
    { input: svg(width, HIGH, half(0, 1) + half(width, -1)) },
  ]).png().toBuffer());
}
{
  const { png, width } = await layer(1);
  const dark = await colourAt(png, 200, HIGH - 20);
  const boulder = (x, way) => `<path d="M${x} 500 C${x + way * 40} 500 ${x + way * 70} 530 ${x + way * 84} 580 L${x + way * 96} ${HIGH} H${x} Z" fill="${dark}"/>`;
  const L = 0.58; // how bright the glowing things are, against the pack's: far behind the level
  await save('layer-near', await sharp({ create: { width, height: HIGH, channels: 4, background: '#0000' } }).composite([
    // Behind the shadows, so their feet are hidden in them.
    await distant('Tree', { x: 410, y: 665, height: 300, light: L }),
    await distant('Tree', { x: 1120, y: 610, height: 250, light: L * 0.9, flip: true }),
    await distant('Crystal pile 01', { x: 700, y: 622, height: 110, light: L }),
    await distant('Crystal 03', { x: 60, y: 560, height: 90, light: L }),
    { input: png },
    { input: svg(width, HIGH, boulder(0, 1) + boulder(width, -1) + `<rect y="${HIGH - 6}" width="${width}" height="6" fill="${dark}"/>`) }, // (its last rows are faded too)
    { input: glows(width, [{ x: 410, y: 420, r: 170, colour: '#38c8ff', strength: 0.2 }, { x: 1120, y: 420, r: 150, colour: '#38c8ff', strength: 0.18 }, { x: 700, y: 510, r: 120, colour: '#5fe9ff', strength: 0.2 }]) },
  ]).png().toBuffer());
}
console.log(`Crystal Cavern: ${Object.keys(CAVES).length} pictures, its tiles and its backdrop`);
