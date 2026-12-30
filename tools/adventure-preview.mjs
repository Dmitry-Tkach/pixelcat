// Draws an adventure level as one picture, for designing it: the real tiles, ladders, pickups,
// enemies and gunners, scaled down. With --routes, every cell the cat can stand on gets a dot, and
// anything he can't reach is ringed in red (see systems/adventureRoutes.js).
// Run after npm run assets: node tools/adventure-preview.mjs <out.png> [level index] [--routes]
// A boss's test arena (data/adventure/bossArenas.js) is drawn by his name in place of the index,
// as in node tools/adventure-preview.mjs out.png troll1, bigger, with him standing in it.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADVENTURE_LEVELS, adventureArtWorld, adventurePath } from '../src/data/adventure/index.js';
import { drawbridgeCells } from '../src/systems/adventure/drawbridges.js';
import { caveShades } from '../src/systems/adventure/caveFill.js';
import { columnSpan } from '../src/systems/adventure/earthColumns.js';
import { pillarLayout } from '../src/systems/adventure/pillarLayout.js';
import { PILLAR_ART } from '../src/data/adventure/pillars.js';
import { stairPicture } from '../src/systems/adventure/stairSteps.js';
import { FISH, fishAt } from '../src/data/adventure/fish.js';
import { BOSS_ARENAS } from '../src/data/adventure/bossArenas.js';
import { bossLayout, bossPath } from '../src/data/adventure/bosses.js';
import { enemyLayout } from '../src/data/adventure/enemies.js';
import { gunnerLayout } from '../src/data/adventure/gunners.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { ONE_WAY, TILE, readAdventureLevel } from '../src/systems/adventureMap.js';
import { DECOR } from '../src/data/adventure/decor.js';
import { BACKDROPS } from '../src/data/adventure/backdrop.js';
import { cellRandom, placeDecor } from '../src/systems/adventure/decorPlacement.js';
import { waterRuns } from '../src/systems/adventure/water.js';
import { GATES } from '../src/data/adventure/gates.js';
import { portalPosts } from '../src/systems/adventure/gatePlacement.js';
import { TRAPS } from '../src/data/adventure/traps.js';
import { floorRow, guardianBall, guardianFireColumn, guardianGeometry, maceHook } from '../src/systems/adventure/trapLogic.js';
import { seatPlace, wheelHub, wheelWith } from '../src/systems/adventure/wheels.js';
import { MILL_SEAT, MILL_STAND, MILL_WHEEL, standScale } from '../src/data/adventure/millArt.js';
import { PTERO_LOOKS, birdHome } from '../src/data/adventure/birds.js';
import { existsSync } from 'node:fs';
import { rockPicture } from './rockPicture.mjs';
import { brickPicture, scaffoldPictures } from './kitPicture.mjs';
import { masonryCells } from '../src/systems/adventure/brickLayout.js';
import { FLOAT, poolSegments, raftReach } from '../src/systems/adventure/pools.js';
import { SPIKE_SEED, spikePicture, spikesOf } from '../src/data/adventure/spikes.js';
import { DAM_ART, damLayout } from '../src/data/adventure/dam.js';
import { ROPE, ROPE_OBSTACLES } from '../src/data/adventure/ropes.js';
import { SWING } from '../src/data/adventure/swings.js';
import { pointOn, swingOf } from '../src/systems/adventure/swings.js';
import { shaftBalcony, shaftDressing, shaftPipe, shaftWay, towerFront } from '../src/systems/adventure/shaftDressing.js';
import { SHAFT_FIT } from '../src/data/adventure/towerTrapArt.js';
import { BITERS_TEST } from '../src/data/adventure/bitersTest.js';
import { SWINGS_TEST } from '../src/data/adventure/swingsTest.js';
import { RAYS_TEST } from '../src/data/adventure/raysTest.js';
import { RAYS_SPLIT_TEST } from '../src/data/adventure/raysSplitTest.js';
import { RAYS_GOLEM_TEST } from '../src/data/adventure/raysGolemTest.js';
import { CAVES_DEEP_LEVEL } from '../src/data/adventure/caves1.js';
import { MIMIC_TEST } from '../src/data/adventure/mimicTest.js';
import { BATS_TEST } from '../src/data/adventure/batsTest.js';
import { RESONANCE_TEST } from '../src/data/adventure/resonanceTest.js';
import { RESONANCE_ART } from '../src/data/adventure/resonance.js';
import { byResonators, waveEnd } from '../src/systems/adventure/resonanceLogic.js';
import { GEODE_TEST } from '../src/data/adventure/geodeTest.js';
import { GEODE_ART, WALL } from '../src/data/adventure/geode.js';
import { byGeodes } from '../src/systems/adventure/geodeLogic.js';
import { ERUPTION_TEST } from '../src/data/adventure/eruptionTest.js';
import { ERUPTION, ERUPTION_ART } from '../src/data/adventure/eruption.js';
import { onEruption } from '../src/systems/adventure/eruptionLogic.js';
import { MIRROR_ART } from '../src/data/adventure/golem.js';
import { RAY_AIMS, RAY_ART, RAY_BLOCK, RAY_GLASS, RAY_HATCH, RAY_LOOK, RAY_MIRROR, RAY_SPLIT, rayOrigin } from '../src/data/adventure/rays.js';
import { byRayThings, rayLocks, raySolutions, stopsRay, traceLight, withMirrors } from '../src/systems/adventure/rayTrack.js';
import { RUNE_STONE } from '../src/data/adventure/rocks.js';
import { OWL_FIGHT } from '../src/data/adventure/owl.js';
import { piecePoints, ropeObstacles, ropePieces, ropePost, ropeSpan, restY } from '../src/systems/adventure/ropes.js';

const [out, index = '0'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const routes = process.argv.includes('--routes');
// A level by its number, a boss arena by its name, or a test level: biters, swings, rays, rays2, rays3, eruption, mines, resonance, bats, chest; or the level being built, cave1.
const TEST_LEVELS = { biters: BITERS_TEST, swings: SWINGS_TEST, rays: RAYS_TEST, rays2: RAYS_SPLIT_TEST, rays3: RAYS_GOLEM_TEST, eruption: ERUPTION_TEST, mines: GEODE_TEST, resonance: RESONANCE_TEST, bats: BATS_TEST, chest: MIMIC_TEST, cave1: CAVES_DEEP_LEVEL };
const level = BOSS_ARENAS[index] ?? TEST_LEVELS[index] ?? ADVENTURE_LEVELS[Number(index)];
const SCALE = level.boss ? 0.5 : 0.25; // an arena is small, so it's drawn bigger
const CELL = TILE * SCALE;
const layout = readAdventureLevel(level);
const { rows, cols, tiles, ladders, objects } = layout;
// A world's own picture, or the one it borrows from the Wood world.
const art = (name) => join('public', adventurePath(adventureArtWorld(level.world, name), name));
const image = async (file, scale = SCALE) => {
  const { width } = await sharp(file).metadata();
  return sharp(file).resize({ width: Math.max(1, Math.round(width * scale)) }).toBuffer();
};
const atlasFrame = async (folder, kind, frame, w) => {
  const atlas = JSON.parse(readFileSync(`public/assets/adventure/${folder}/${kind}.json`, 'utf8'));
  const f = atlas.frames[frame].frame;
  return sharp(`public/assets/adventure/${folder}/${kind}.png`).extract({ left: f.x, top: f.y, width: f.w, height: f.h }).resize({ width: Math.round(w * SCALE) }).toBuffer();
};

const comps = [];
// Behind the tiles: waterfalls, caves' dark insides, and the wheels' stands and wheels (Mill Falls).
// A tile no bigger than the space it fills (sharp can't tile a bigger one).
const fitTile = async (tile, w, h) => {
  const { width, height } = await sharp(tile).metadata();
  return width <= w && height <= h ? tile : sharp(tile).extract({ left: 0, top: 0, width: Math.min(width, w), height: Math.min(height, h) }).png().toBuffer();
};
const scaled = async (file, factor) => {
  const { width } = await sharp(file).metadata();
  return sharp(file).resize({ width: Math.max(1, Math.round(width * factor * SCALE)) }).toBuffer();
};
const at = async (input, x, y, ox, oy) => {
  const { width, height } = await sharp(input).metadata();
  return { input, left: Math.max(0, Math.round(x * SCALE - width * ox)), top: Math.max(0, Math.round(y * SCALE - height * oy)) };
};
const millArt = existsSync(art('mill-wheel'));
const fronts = [];
const at_ = (input, p) => at(input, p.x, p.y, 0.5, 0.5);
// A rock from the world's rock kit, as a picture to lay on the level's.
async function rockComp(rock) {
  const picture = await rockPicture(rock, art, TILE, { keepClear: (c, r) => layout.objects.some((o) => o.type === 'spike' && o.col === c && o.row === r) });
  if (!picture) return null;
  const { width } = await sharp(picture.input).metadata();
  return { input: await sharp(picture.input).resize(Math.round(width * SCALE)).png().toBuffer(), left: Math.max(0, Math.round(picture.left * SCALE)), top: Math.max(0, Math.round(picture.top * SCALE)) };
}
if (millArt) {
  // Rocks from the world's rock kit (tools/rockPicture.mjs draws them the game's way, at full size).
  for (const rock of level.rocks ?? []) {
    // A rune stone (data/adventure/rocks.js, RUNE_STONE): the owner's picture, standing on the rock's foot.
    if (rock.look === 'rune') {
      const dir = join('public', RUNE_STONE.path), part = JSON.parse(readFileSync(join(dir, 'rune-stone.json'), 'utf8')).parts.whole;
      const s = RUNE_STONE.scale * SCALE, c0 = Math.min(...rock.parts.map((p) => p.cols[0])), c1 = Math.max(...rock.parts.map((p) => p.cols[1]));
      const foot = { x: ((c0 + c1 + 1) / 2) * TILE * SCALE, y: ((Math.max(...rock.parts.map((p) => p.rows[1])) + 1) * TILE + RUNE_STONE.sink) * SCALE };
      comps.push({ input: await sharp(join(dir, 'whole.png')).resize(Math.round(part.w * s)).png().toBuffer(), left: Math.round(foot.x - part.foot.x * s), top: Math.round(foot.y - part.foot.y * s) });
      continue;
    }
    if (rock.front) continue; // in front of the Grand Dam: drawn after it, below
    const comp = await rockComp(rock);
    if (comp) comps.push(comp);
  }
  // Pictures rising out of the water (a cliff the falls pour down): behind the falls, as in the game.
  for (const { picture, col, row, width, fromWater } of level.props ?? []) {
    if (!fromWater) continue;
    const { width: own } = await sharp(art(picture)).metadata();
    comps.push(await at(await scaled(art(picture), width ? width / own : 1), col * TILE + TILE / 2, (row + 1) * TILE, 0.5, 1));
  }
  for (const { col, top, bottom, veil, width: shown, foamAt = [] } of level.waterfalls ?? []) {
    const x = col * TILE + TILE / 2;
    // A soft head (the Autumn world's) or the mossy lip, as AdventureScenery draws them.
    const soft = existsSync(art('fall-head'));
    const ownW = (await sharp(art(veil ? 'fall-veil' : 'fall-middle')).metadata()).width;
    const width = shown ?? ownW;
    const headPicture = soft ? await sharp(art('fall-head')).resize(Math.round(width * SCALE), null, { fit: 'fill' }).png().toBuffer() : await scaled(art('fall-top'), 1);
    const lipH = (await sharp(headPicture).metadata()).height / SCALE;
    const flowTop = top * TILE + lipH * (soft ? 0.45 : 0.8);
    const flowH = Math.max(1, Math.round((bottom * TILE - flowTop) * SCALE));
    const flow = await sharp(art(veil ? 'fall-veil' : 'fall-middle')).resize(Math.round(width * SCALE), flowH, { fit: 'fill' }).ensureAlpha(veil ? 0.85 : 1).toBuffer();
    const pieces = [await at(flow, x, flowTop, 0.5, 0), await at(headPicture, x, top * TILE, 0.5, 0), await at(await scaled(art('fall-splash'), 1), x, bottom * TILE + 10, 0.5, 1)];
    for (const row of existsSync(art('fall-foam')) ? foamAt : []) {
      pieces.push(await at(await sharp(art('fall-foam')).resize(Math.round(width * 1.4 * SCALE)).png().toBuffer(), x, row * TILE + 4, 0.5, 1));
    }
    (veil ? fronts : comps).push(...pieces);
  }
  // Earth columns behind the level (AdventureScenery's columns): the world's column picture, stacked.
  const pillarKit = Object.values(PILLAR_ART).every((name) => existsSync(art(name)));
  const pillarSizes = {};
  if (pillarKit) for (const [part, name] of Object.entries(PILLAR_ART)) { const { width: w, height: h } = await sharp(art(name)).metadata(); pillarSizes[part] = { w, h }; }
  for (const column of level.columns ?? []) {
    if (pillarKit) {
      // As AdventureScenery draws them: the trunk the whole way, the flare and the foot over it.
      const { x, top, bottom, scale, flare, foot } = pillarLayout(column, level.map, TILE, pillarSizes);
      const k = scale * SCALE;
      const tw = Math.max(1, Math.round(pillarSizes.trunk.w * k)), th = Math.max(1, Math.round((bottom - top) * SCALE));
      const trunkTile = await sharp(art(PILLAR_ART.trunk)).resize(tw, Math.max(1, Math.round(pillarSizes.trunk.h * k))).png().toBuffer();
      const trunk = await sharp({ create: { width: tw, height: th, channels: 4, background: '#0000' } }).composite([{ input: await fitTile(trunkTile, tw, th), tile: true, left: 0, top: 0 }]).png().toBuffer();
      comps.push({ input: trunk, left: Math.round(x * SCALE - tw / 2), top: Math.round(top * SCALE) });
      const piece = async (name) => sharp(art(name)).resize(Math.max(1, Math.round(pillarSizes[name === PILLAR_ART.top ? 'top' : 'foot'].w * k))).png().toBuffer();
      if (flare) comps.push(await at(await piece(PILLAR_ART.top), x, top, 0.5, 0));
      if (foot) comps.push(await at(await piece(PILLAR_ART.foot), x, bottom, 0.5, 1));
      continue;
    }
    if (!existsSync(art(`column-${column.width}`))) continue;
    const { x, y, w, h } = columnSpan(column, level.map, TILE);
    const [pw, ph] = [Math.round(w * SCALE), Math.round(h * SCALE)];
    const piece = await sharp(art(`column-${column.width}`)).resize(pw, Math.round(CELL)).png().toBuffer();
    const input = await sharp({ create: { width: pw, height: ph, channels: 4, background: '#0000' } }).composite([{ input: await fitTile(piece, pw, ph), tile: true, left: 0, top: 0 }]).png().toBuffer();
    comps.push({ input, left: Math.round(x * SCALE), top: Math.round(y * SCALE) });
  }
  // A world's own cave wall picture, repeated, or a dark wash (systems/adventure/AdventureScenery.js).
  const caveWall = existsSync(art('cave-back')) ? await sharp(art('cave-back')).resize(Math.round(160 * SCALE)).png().toBuffer() : null;
  // The cave wall, fading at its mouths (caveShades); a fading cell drawn at its corners' mean alpha.
  const { runs: caveCells, fades: caveMouths } = caveShades(level.map, level.caves);
  for (const { row, from, to, see = 1 } of [...caveCells, ...caveMouths.map(({ col, row, alpha }) => ({ row, from: col, to: col, see: alpha.reduce((a, b) => a + b) / 4 }))]) {
    const [c0, r0] = [from, row];
    const w = Math.round((to - from + 1) * CELL), h = Math.round(CELL);
    const input = caveWall
      ? await sharp({ create: { width: w, height: h, channels: 4, background: '#0000' } }).composite([{ input: await fitTile(caveWall, w, h), tile: true, left: 0, top: 0 }]).png().toBuffer()
      : Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#0f1a12" fill-opacity="0.88"/></svg>`);
    const faded = see < 1 ? await sharp(input).ensureAlpha().composite([{ input: Buffer.from([255, 255, 255, Math.round(255 * see)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer() : input;
    comps.push({ input: faded, left: Math.round(c0 * CELL), top: Math.round(r0 * CELL) });
  }
  for (const options of level.wheels ?? []) {
    const wheel = wheelWith(options);
    const hub = wheelHub(wheel);
    const ground = floorRow(tiles, wheel.col, wheel.row + 1);
    const floorY = (Math.min(ground ?? Infinity, level.water?.row ?? Infinity, rows) + 0.5) * TILE;
    const scale = standScale(wheel.radius, floorY - hub.y);
    const { width: sw, height: sh } = await sharp(art('mill-stand')).metadata();
    const stand = await sharp(art('mill-stand')).resize(Math.round(sw * scale.x * SCALE), Math.round(sh * scale.y * SCALE), { fit: 'fill' }).toBuffer();
    comps.push(await at(stand, hub.x, hub.y, MILL_STAND.axle.x, MILL_STAND.axle.y));
    comps.push(await at(await scaled(art('mill-wheel'), (wheel.radius * TILE) / MILL_WHEEL.rimRadius), hub.x, hub.y, 0.5, 0.5));
  }
}
const strip = 'public/assets/adventure/' + level.world + '/tiles.png';
// Stairs (systems/adventure/stairSteps.js): the staircase picture over its box, behind the tiles
// as in the game (it tucks behind the higher ground's wavy edge).
for (const flight of level.stairs ?? []) {
  const { left, right, top, bottom } = stairPicture(flight, TILE);
  const picture = art(flight.dir > 0 ? 'stairs-up-right' : 'stairs-up-left');
  if (!existsSync(picture)) continue;
  comps.push({ input: await sharp(picture).resize(Math.round((right - left) * SCALE), Math.round((bottom - top) * SCALE), { fit: 'fill' }).png().toBuffer(), left: Math.round(left * SCALE), top: Math.round(top * SCALE) });
}
// Every tile in the strip (its width says how many: the plain tiles, variants and undersides).
const stripTiles = Math.floor((await sharp(strip).metadata()).width / TILE);
const tileImages = await Promise.all(Array.from({ length: stripTiles }, (_, i) => sharp(strip).extract({ left: i * TILE, top: 0, width: TILE, height: TILE }).resize(CELL, CELL).toBuffer()));
// The automatic decoration (data/adventure/decor.js): vines behind the tiles, plants in front.
// Not by a hidden island (hiddenTiles), as in the game (AdventureScene.byHiddenTiles): no plants grow there.
const byHiddenTiles = (x, y) => (level.hiddenTiles ?? []).some(({ cols: [from, to], row }) => Math.floor(x / TILE) >= from && Math.floor(x / TILE) <= to && Math.abs(Math.floor(y / TILE) - row) <= 1);
const decor = placeDecor(layout, DECOR[level.world]).filter(({ x, y }) => !byHiddenTiles(x, y) && !byRayThings(level.rays ?? [], Math.floor(x / TILE), Math.floor((y - 10) / TILE)) && !onEruption(level.eruptions ?? [], Math.floor(x / TILE), Math.floor((y - 10) / TILE)) && !byGeodes(level, Math.floor(x / TILE), Math.floor((y - 10) / TILE)) && !byResonators(level.resonators ?? [], Math.floor(x / TILE), Math.floor((y - 10) / TILE)));
const decorPiece = async ({ picture, x, y, hang, flip }) => {
  let input = await image(art(picture));
  if (flip) input = await sharp(input).flop().toBuffer();
  const { width, height } = await sharp(input).metadata();
  return { input, left: Math.max(0, Math.round(x * SCALE - width / 2)), top: Math.max(0, Math.round(y * SCALE - (hang ? 0 : height))) };
};
for (const item of decor.filter((d) => d.hang)) comps.push(await decorPiece(item));
// Islands drawn by a picture instead (level.hiddenTiles), and the cells the scaffold and brick kits
// draw (walkways, masonry: tools/kitPicture.mjs), aren't shown as tiles.
const kitCells = masonryCells(level.masonry);
for (const { from, to, row } of level.walkways ?? []) for (let c = from; c <= to; c++) kitCells.add(`${c},${row}`);
// The Rising Shaft's tower (systems/adventure/shaftDressing.js), when its art is cut: its pillars
// and shelves are pictures, their tiles hidden, as in the game.
const shaftArt = level.shaft && existsSync(art('shaft-wall'));
const sizeOf = async (name) => { const { width: w, height: h } = await sharp(art(name)).metadata(); return { w, h }; };
const shaftLook = shaftArt ? shaftDressing(level, Object.fromEntries(await Promise.all(['shaft-pillar-foot', 'shaft-beam-left', 'shaft-beam-middle', 'shaft-beam-right'].map(async (n) => [n, await sizeOf(n)]))), TILE) : null;
// The tower's front, outside, when its inside is a room of its own (shaftDressing.js towerFront).
const frontLook = shaftLook && level.shaft.front ? towerFront(level.shaft.front, { 'shaft-pillar-foot': await sizeOf('shaft-pillar-foot') }, TILE) : null;
for (const { cells } of [...(shaftLook?.pillars ?? []), ...(shaftLook?.shelves ?? []), ...(frontLook?.pillars ?? [])]) for (const [c, r] of cells) kitCells.add(`${c},${r}`);
const hiddenTile = (c, r) => kitCells.has(`${c},${r}`) || (level.hiddenTiles ?? []).some(({ cols: [from, to], row }) => r === row && c >= from && c <= to);
// A kit's picture (full size, world px) shrunk to the preview's scale.
const kitPiece = async ({ input, left, top }) => {
  const { width } = await sharp(input).metadata();
  return { input: await sharp(input).resize(Math.max(1, Math.round(width * SCALE))).png().toBuffer(), left: Math.max(0, Math.round(left * SCALE)), top: Math.max(0, Math.round(top * SCALE)) };
};
const scaffolds = [];
for (const walkway of level.walkways ?? []) { const p = await scaffoldPictures(walkway, tiles, art, TILE); if (p) scaffolds.push(p); }
for (const { back } of scaffolds) comps.push(await kitPiece(back)); // behind the ground, as in the game
const firstTile = comps.length; // where the tiles start: a set piece's inside wall goes behind them
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (tiles[r][c] >= 0 && !hiddenTile(c, r)) comps.push({ input: tileImages[tiles[r][c]], left: c * CELL, top: r * CELL });
const solidCell = (c, r) => (tiles[r]?.[c] ?? -1) >= 0 && !ONE_WAY.has(tiles[r][c]);
for (const box of level.masonry ?? []) { const p = await brickPicture(box, solidCell, art, TILE); if (p) comps.push(await kitPiece(p)); }
for (const { front } of scaffolds) comps.push(await kitPiece(front));
for (const item of decor.filter((d) => !d.hang)) comps.push(await decorPiece(item));
// The water in the bottomless gaps (data/adventure/water.js), from its surface down.
if (level.water) {
  for (const { from, to } of waterRuns(layout, level.water.row)) {
    const w = (to - from + 1) * CELL, h = (rows - level.water.row) * CELL;
    comps.push({ input: await sharp('public/assets/adventure/fx/water/water.png').resize(Math.round(w), Math.round(h), { fit: 'fill' }).png().toBuffer(), left: Math.round(from * CELL), top: Math.round(level.water.row * CELL - 2) });
  }
}
// Pools (systems/adventure/pools.js) at their first water, see-through so what's under shows, with a
// line where each later stage's surface will be; the Grand Dam (data/adventure/dam.js), its doors
// shut; and the levers.
if (level.dam && existsSync(art(DAM_ART.wall))) {
  const { width: w, height: h } = await sharp(art(DAM_ART.wall)).metadata();
  const dam = damLayout(level.dam, { w, h }, TILE);
  for (const gate of dam.gates) comps.push(await at(await scaled(art(DAM_ART.closed), 1), gate.x, dam.foot, 0.5, 1));
  comps.push({ input: await scaled(art(DAM_ART.wall), 1), left: Math.round(dam.left * SCALE), top: Math.round(dam.top * SCALE) });
}
// Rocks in front of the dam (a rock's front: data/adventure/rocks.js), as in the game.
for (const rock of millArt ? (level.rocks ?? []).filter((r) => r.front) : []) {
  const comp = await rockComp(rock);
  if (comp) comps.push(comp);
}
// Each pool part by part, as the game draws it (poolSegments): from its surface where that's open,
// from under the ground where ground covers it (a flooded cave), see-through.
const POOL_SEE = 0.6; // how solid the preview's water is
const solidForPool = (c, r) => (tiles[r]?.[c] ?? -1) >= 0 && !ONE_WAY.has(tiles[r][c]);
for (const pool of level.pools ?? []) {
  const w = Math.round((pool.cols[1] - pool.cols[0] + 1) * CELL);
  for (const { from, to, top } of poolSegments(pool, pool.surface, solidForPool)) {
    const pw = Math.round((to - from + 1) * CELL), ph = Math.round((pool.bottom - top + 1) * CELL);
    const body = await sharp('public/assets/adventure/fx/water/water.png').resize(pw, ph, { fit: 'fill' }).ensureAlpha().png().toBuffer();
    const see = await sharp(body).composite([{ input: Buffer.from([255, 255, 255, Math.round(255 * POOL_SEE)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();
    comps.push({ input: see, left: Math.round(from * CELL), top: Math.round(top * CELL) });
  }
  for (const row of pool.stages ?? []) {
    comps.push({ input: Buffer.from(`<svg width="${w}" height="3"><rect width="${w}" height="3" fill="#7fe3dc" fill-opacity="0.9" stroke-dasharray="6 4"/></svg>`), left: Math.round(pool.cols[0] * CELL), top: Math.round(row * CELL) });
  }
}
// The Rising Shaft (data/adventure/risingShaft.js): its tower, as in the game (the wall and its
// decorations behind the tiles, the rest in front), Rocco on his beam (a purple mark: his stand-in),
// its raft at the foot, and a dotted line where the water stops.
if (level.shaft) {
  const { cols: [c0, c1], top, beamRow } = level.shaft;
  const px = (v) => Math.round(v * CELL);
  const svg = (inner) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}">${inner}</svg>`), left: 0, top: 0 });
  if (shaftLook) {
    // A picture repeated over w x h world px (a tile sprite), at the preview's scale.
    const tiled = async (name, x, y, w, h) => {
      const W = Math.max(1, Math.round(w * SCALE)), H = Math.max(1, Math.round(h * SCALE));
      // A piece shorter than its picture shows the picture's start (sharp tiles only what fits).
      let tile = await scaled(art(name), 1);
      const own = await sharp(tile).metadata();
      if (own.width > W || own.height > H) tile = await sharp(tile).extract({ left: 0, top: 0, width: Math.min(W, own.width), height: Math.min(H, own.height) }).toBuffer();
      const input = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: tile, tile: true, left: 0, top: 0 }]).png().toBuffer();
      return { input, left: Math.round(x * SCALE), top: Math.round(y * SCALE) };
    };
    const { wall, pillars, beam, shelves, decor } = shaftLook;
    const piece = async (name, x, y, ox, oy, flip = false) => {
      let input = await scaled(art(name), 1);
      if (flip) input = await sharp(input).flop().toBuffer();
      return at(input, x, y, ox, oy);
    };
    const behind = [await tiled('shaft-wall', wall.x, wall.y, wall.w, wall.h)];
    for (const d of decor.filter((d) => !d.front)) behind.push(await piece(d.name, d.x, d.y, 0.5, 0, d.flip));
    if (frontLook) {
      const f = frontLook;
      behind.push(await tiled('shaft-wall', f.wall.x, f.wall.y, f.wall.w, f.wall.h));
      for (const d of f.decor.filter((d) => !d.front)) behind.push(await piece(d.name, d.x, d.y, 0.5, 0, d.flip));
      const w = (await sizeOf('shaft-pillar')).w;
      for (const p of f.pillars) {
        behind.push(await tiled('shaft-pillar', p.x - w / 2, p.top, w, p.bottom - p.footH - p.top));
        behind.push(await piece('shaft-pillar-foot', p.x, p.bottom, 0.5, 1));
      }
      if (existsSync(art('shaft-door-arch'))) for (const name of ['shaft-door-dark', 'shaft-door-arch']) behind.push(await piece(name, f.door.x, f.door.bottom, 0.5, 1));
      for (const d of f.decor.filter((d) => d.front)) behind.push(await piece(d.name, d.x, d.y, 0.5, 0, d.flip));
    }
    comps.splice(firstTile, 0, ...behind);
    const pillarW = (await sizeOf('shaft-pillar')).w;
    comps.push(await tiled('shaft-beam-middle', beam.middle.x, beam.y, beam.middle.w, (await sizeOf('shaft-beam-middle')).h));
    comps.push(await piece('shaft-beam-left', beam.left, beam.y, 0, 0), await piece('shaft-beam-right', beam.right, beam.y, 0, 0));
    for (const p of pillars) {
      comps.push(await tiled('shaft-pillar', p.x - pillarW / 2, p.top, pillarW, p.bottom - p.footH - p.top));
      comps.push(await piece('shaft-pillar-foot', p.x, p.bottom, 0.5, 1));
    }
    for (const shelf of shelves) comps.push(await piece('shaft-shelf', shelf.x + shelf.w / 2, shelf.y, 0.5, 0));
    for (const d of decor.filter((d) => d.front)) comps.push(await piece(d.name, d.x, d.y, 0.5, 0, d.flip));
    const raft = level.floats.find((f) => f.pool === level.shaft.pool && f.steer);
    const deckTop = Math.min(level.pools[level.shaft.pool].surface * TILE, raft.aground !== undefined ? (raft.aground - 1) * TILE : Infinity);
    comps.push(await piece('shaft-raft', (raft.from + raft.to + 1) / 2 * TILE, deckTop - 2, 0.5, 0));
    // The door, shut (as it is once he's in), and the pipe: the owner's, or stand-ins.
    const { door, pipe } = level.shaft;
    if (door && existsSync(art('shaft-door-arch'))) {
      const x = (door.cols[0] + door.cols[1] + 1) / 2 * TILE, bottom = (door.rows[1] + 1) * TILE;
      for (const name of ['shaft-door-leaf', 'shaft-door-arch']) comps.push(await piece(name, x, bottom, 0.5, 1));
    } else if (door && existsSync(art('gate-door'))) {
      const h = (door.rows[1] - door.rows[0] + 1) * TILE;
      const own = (await sizeOf('gate-door')).h;
      comps.push(await at(await scaled(art('gate-door'), Math.min(1, h / own)), (door.cols[0] + door.cols[1] + 1) / 2 * TILE, (door.rows[1] + 1) * TILE, 0.5, 1));
    }
    // Rocco's and his helpers' way (as AdventureRisingShaft.makeWay draws it): the stone pile on
    // their balcony.
    if (level.shaft.ratsBalcony) {
      const way = shaftWay(level.shaft, TILE, (await sizeOf('shaft-pillar')).w);
      for (const [dx, big] of [[-34, true], [16, true], [-8, false]]) comps.push(await piece(big ? 'shaft-stone-big' : 'shaft-stone-small', way.pile.x + dx, way.pile.y, 0.5, 1));
    }
    // The balconies, Pix's and Rocco's (as AdventureRisingShaft.makeBalcony lays them): the pillar's
    // foot stones, side by side; their corbels are left out here.
    const block = await sizeOf('shaft-pillar-foot');
    for (const deck of [level.shaft.balcony, level.shaft.ratsBalcony]) {
      const stones = deck && shaftBalcony(level.shaft, TILE, (await sizeOf('shaft-pillar')).w, block.w, deck);
      if (stones) for (const x of stones.blocks) comps.push(await piece('shaft-pillar-foot', x, stones.y, 0, 0));
    }
    // Rocco's balloon, tied off his balcony's end (as AdventureRoccoBalloon lays it): its rope left out here.
    const { balloon } = level.shaft;
    if (balloon && existsSync(art('rocco-balloon'))) comps.push(await piece('rocco-balloon', balloon.col * TILE - SHAFT_FIT.balloon.rimX, balloon.row * TILE - SHAFT_FIT.balloon.rimY, 0, 0));
    if (pipe && existsSync(art('shaft-pipe-bend'))) {
      // As the game lays it (AdventureRisingShaft.makePipe): one piece, the bend, out of the pillar.
      const at = shaftPipe(level.shaft, { 'shaft-pillar': await sizeOf('shaft-pillar'), 'shaft-pipe-bend': await sizeOf('shaft-pipe-bend') }, TILE, SHAFT_FIT);
      comps.push(await piece('shaft-pipe-bend', at.bend.x, at.bend.y, 0, 0, at.flip));
      // Sidi's lever, as AdventureSidiJobs draws it (its bracket left out here): on its cell's floor.
      const lever = (level.sidi?.jobs ?? []).find((j) => j.kind === 'lever' && j.starts === 'shaft');
      if (lever && existsSync(art('lever-off'))) comps.push(await piece('lever-off', (lever.col + 0.5) * TILE, (lever.row + 1) * TILE, 0.5, 1));
    } else if (pipe) {
      const mx = (pipe.col + 0.5) * TILE, y = pipe.row * TILE, from = level.shaft.pillars.right.cols[0] * TILE + 20;
      comps.push(svg(`<path d="M${px(from / TILE)} ${px(y / TILE)} H${px(mx / TILE)} V${px((y + 40) / TILE)}" fill="none" stroke="#4a4f57" stroke-width="${Math.max(3, 28 * SCALE)}"/>`));
    }
  }
  comps.push(svg(`<rect x="${px((c0 + c1) / 2)}" y="${px(beamRow - 1.5)}" width="${px(1)}" height="${px(1.5)}" rx="4" fill="#5d2f7a"/>`
    + `<line x1="${px(c0)}" y1="${px(top)}" x2="${px(c1 + 1)}" y2="${px(top)}" stroke="#7fe3dc" stroke-width="3" stroke-dasharray="6 4"/>`));
}
for (const lever of level.levers ?? []) {
  if (existsSync(art('lever-off'))) comps.push(await at(await scaled(art('lever-off'), 1), lever.col * TILE + TILE / 2, (lever.row + 1) * TILE, 0.5, 1));
}
const ladder = await sharp(art('ladder')).resize(CELL, CELL).toBuffer();
// A climbing vine, in a level that has them (a world without its picture has none).
const vine = level.vines?.length ? await sharp(art('vine')).resize(CELL, CELL).toBuffer() : null;
const vineCells = new Set((level.vines ?? []).map(({ col, row }) => `${col},${row}`));
for (const { col, row } of ladders) comps.push({ input: vineCells.has(`${col},${row}`) ? vine : ladder, left: col * CELL, top: row * CELL });
// Drawbridges (systems/adventure/drawbridges.js): the switch, and the bridge drawn faint, as it's not
// there until the switch is hit.
for (const bridge of level.drawbridges ?? []) {
  const pictureOf = existsSync(art(bridge.look ?? 'drawbridge')) ? art(bridge.look ?? 'drawbridge') : art('bridge');
  const plank = await sharp(pictureOf).resize(CELL, null).ensureAlpha(0.45).png().toBuffer();
  const faint = await sharp(plank).composite([{ input: Buffer.from([255, 255, 255, 115]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]).png().toBuffer();
  for (const { col, row } of drawbridgeCells(bridge)) comps.push({ input: bridge.switch ? faint : plank, left: col * CELL, top: row * CELL });
  if (bridge.switch) comps.push({ input: await sharp(art('switch-off')).resize(CELL, CELL).toBuffer(), left: bridge.switch.col * CELL, top: bridge.switch.row * CELL });
}
// Ropes (data/adventure/ropes.js): each post at its size in the game, and the rope between them
// resting, in the rope's colours, in pieces where it's broken; its obstacles marked: a thorny knot (a
// spiked ring), a low branch (a brown bough down to its tip over the rope).
for (const rope of level.ropes ?? []) {
  const span = ropeSpan(rope, level.world);
  for (const [i, [col, row, kind]] of [rope.from, rope.to].sort((a, b) => a[0] - b[0]).entries()) {
    const post = ropePost(level.world, kind);
    if (!post) continue;
    const picture = await sharp(art(post.picture)).resize({ height: Math.round(post.h * SCALE) }).flop(i === 1 && !post.wrap).png().toBuffer();
    const { width, height } = await sharp(picture).metadata();
    comps.push({ input: picture, left: Math.round((col + 0.5) * CELL - width / 2), top: Math.round((row + 1) * CELL - height) });
  }
  const obstacles = ropeObstacles(rope);
  const path = ropePieces(span, obstacles).map((piece) => piecePoints(span, 0, 0, piece, ROPE_OBSTACLES.gap).map(({ x, y }, i) => `${i ? 'L' : 'M'}${(x * SCALE).toFixed(1)} ${(y * SCALE).toFixed(1)}`).join(' ')).join(' ');
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
  const width = Math.max(2, ROPE.thickness * SCALE);
  const knots = obstacles.knots.map((x) => {
    const cx = x * SCALE, cy = restY(span, x) * SCALE, r = (ROPE_OBSTACLES.knot.size / 2) * SCALE;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#3a2414" stroke-width="${Math.max(2, r * 0.5)}" stroke-dasharray="${Math.max(1.5, r * 0.4)} ${Math.max(1, r * 0.25)}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="${hex(ROPE.colours.base)}" stroke="#3a2414"/>`;
  }).join('');
  const B = ROPE_OBSTACLES.branch;
  const branches = obstacles.branches.map((x) => {
    const tip = (restY(span, x) - B.clear) * SCALE;
    return `<path d="M${x * SCALE} ${tip} L${(x - 6) * SCALE} ${tip - B.tall * SCALE}" stroke="#5a3418" stroke-width="${Math.max(3, 28 * SCALE)}" stroke-linecap="round"/><circle cx="${x * SCALE}" cy="${tip}" r="${Math.max(2, 8 * SCALE)}" fill="#c4462a"/>`;
  }).join('');
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}">${branches}<path d="${path}" fill="none" stroke="${hex(ROPE.colours.outline)}" stroke-width="${width + 1.5}" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${hex(ROPE.colours.base)}" stroke-width="${width}" stroke-linecap="round"/>${knots}</svg>`), left: 0, top: 0 });
}
// Crystal ray puzzles (data/adventure/rays.js), the light as it starts, solid,
// and dotted, the track that solves it.
for (const def of level.rays ?? []) {
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
  const px = (cells) => cells * TILE;
  const drawn = (name, x, y, degrees = 0) => {
    const { box: [left, top, w, h], pivot, scale } = RAY_ART.parts[name];
    const picture = readFileSync(join('public', RAY_ART.path, `${name}.png`)).toString('base64');
    return `<image href="data:image/png;base64,${picture}" transform="translate(${x} ${y}) rotate(${degrees})" x="${(left - pivot[0]) * scale}" y="${(top - pivot[1]) * scale}" width="${w * scale}" height="${h * scale}"/>`;
  };
  const stood = (name, { col, row }) => drawn(name, px(col + 0.5), px(row + RAY_LOOK.standUnder));
  const size = { cols, rows };
  const start = def.crystals.map((k) => k.start ?? 0);
  const line = (at, style, solid = stopsRay(level.map)) => traceLight(def, at, solid, size).map(({ a, b }) => `<path d="M${px(a.x)} ${px(a.y)} L${px(b.x)} ${px(b.y)}" stroke="${hex(RAY_LOOK.colour)}" ${style}/>`).join('');
  const split = (x, y, degrees) => { // a split crystal, about its hub
    const w = Math.round(2 * RAY_SPLIT.half * RAY_ART.parts.crystal.scale), [ox, oy] = rayOrigin('split');
    return `<image href="data:image/png;base64,${readFileSync(join('public', RAY_ART.path, 'split.png')).toString('base64')}" transform="translate(${x} ${y}) rotate(${degrees})" x="${-ox * w}" y="${-oy * w}" width="${w}" height="${w}"/>`;
  };
  const hatch = ({ col, hatch: { row, socket } }) => { // its glass lying down, its ends, and its cup on the roof
    const s = RAY_HATCH.scale, { glass, 'glass-top': top, 'glass-bottom': bottom } = RAY_GLASS.art;
    return `<g transform="translate(${px(col)} ${px(row) + glass.w * s}) rotate(-90) scale(${s})">${plain('glass', 0, 0)}${plain('glass-top', (glass.w - top.w) / 2, -RAY_GLASS.cover)}${plain('glass-bottom', (glass.w - bottom.w) / 2, glass.h + RAY_GLASS.cover - bottom.h)}</g>`
      + drawn('socket', px(socket.col + 0.5), px(socket.row + 1 - RAY_LOOK.standUnder), 180);
  };
  const plain = (name, x, y, opacity = 1) => { // a lift's or the glass's picture, its top left at (x, y)
    const { w, h } = RAY_GLASS.art[name] ?? { w: RAY_ART.parts[name].box[2] * RAY_ART.parts[name].scale, h: RAY_ART.parts[name].box[3] * RAY_ART.parts[name].scale };
    return `<image href="data:image/png;base64,${readFileSync(join('public', RAY_ART.path, `${name}.png`)).toString('base64')}" x="${x}" y="${y}" width="${w}" height="${h}" opacity="${opacity}"/>`;
  };
  const parts = [
    ...(def.glass ?? []).flatMap(({ cols: [c0, c1], rows: [r0, r1] }) => {
      const { glass, 'glass-top': top, 'glass-bottom': bottom } = RAY_GLASS.art, id = `glass-${c0}-${r0}`, middle = px((c0 + c1 + 1) / 2);
      return [`<pattern id="${id}" x="${px(c0)}" y="${px(r0)}" width="${glass.w}" height="${glass.h}" patternUnits="userSpaceOnUse">${plain('glass', 0, 0)}</pattern><rect x="${px(c0)}" y="${px(r0)}" width="${px(c1 + 1 - c0)}" height="${px(r1 + 1 - r0)}" fill="url(#${id})"/>`,
        plain('glass-top', middle - top.w / 2, px(r0) - RAY_GLASS.cover), plain('glass-bottom', middle - bottom.w / 2, px(r1 + 1) - bottom.h + RAY_GLASS.cover)];
    }),
    ...(def.lifts ?? []).flatMap(({ socket, col, row, up }) => [
      `<path d="M${px(col + 1)} ${px(row)} V${px(row - up)}" stroke="#ffe066" stroke-width="6" stroke-dasharray="14 12"/>`,
      plain('lift', px(col), px(row)), plain('lift-on', px(col), px(row - up), 0.5),
      stood('socket', socket),
    ]),
    ...(def.lifts ?? []).filter((lift) => lift.hatch).map(hatch),
    ...[def.door, def.entry].filter(Boolean).flatMap(({ cols: [c0, c1], rows: [, r1] }) => ['door', 'frame'].map((name) => drawn(name, px((c0 + c1 + 1) / 2), px(r1 + 1)))),
    ...(def.blocks ?? []).map(({ col, row }) => drawn('block', px(col + RAY_BLOCK.cols / 2), px(row + RAY_BLOCK.rows))),
    ...[...(def.mirrors ?? []), ...(level.golem?.glimpse && def === level.rays[level.golem.puzzle] ? [level.golem.glimpse] : [])].map(({ col, row }) => `<image href="data:image/png;base64,${readFileSync(join('public', MIRROR_ART.path, 'whole.png')).toString('base64')}" x="${px(col + RAY_MIRROR.cols / 2) - MIRROR_ART.size.w / 2}" y="${px(row + 1) - MIRROR_ART.size.h}" width="${MIRROR_ART.size.w}" height="${MIRROR_ART.size.h}"/>`),
    ...raySolutions(def, level.map).map((at) => line(at, 'stroke-width="8" stroke-dasharray="20 20"')), line(start, 'stroke-width="16"', withMirrors(stopsRay(level.map), def)),
    stood('lamp', def.lamp), ...rayLocks(def).map((k) => stood('lock', k)),
    ...def.crystals.map((k, i) => {
      const { dc, dr } = RAY_AIMS[k.aims[start[i]]];
      const [x, y, degrees] = [px(k.col + 0.5), px(k.row + 0.5), (Math.atan2(dr, dc) * 180) / Math.PI];
      return stood('stand', k) + (k.split ? split(x, y, degrees) : drawn('crystal', x, y, degrees));
    }),
  ];
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}" viewBox="0 0 ${px(cols)} ${px(rows)}">${parts.join('')}</svg>`), left: 0, top: 0 });
}
// Resonance crystals, ringing, with a wave half way along its floor to each side (data/adventure/resonance.js).
for (const def of level.resonators ?? []) {
  const picture = (name) => scaled(join('public', RESONANCE_ART.path, `${name}.png`), 1), x = (def.col + 0.5) * TILE, floor = (def.row + 1) * TILE;
  comps.push(await at(await picture('ringing'), x, floor, 0.5, 1));
  for (const dir of [-1, 1]) {
    const run = Math.abs(waveEnd(level.map, def, dir) - x);
    if (run < 260) continue;
    const wave = await picture('wave-0');
    comps.push(await at(dir < 0 ? await sharp(wave).flop().png().toBuffer() : wave, x + dir * run * 0.6, floor + 2, dir < 0 ? 0 : 1, 1));
  }
}
// Geode mines, asleep, and cracked walls (data/adventure/geode.js).
for (const [picture, list, wide] of [['asleep', level.mines ?? [], 1], [GEODE_ART.wall, level.crackedWalls ?? [], WALL.cols]]) {
  for (const { col, row } of list) comps.push(await at(await scaled(join('public', GEODE_ART.path, `${picture}.png`), 1), (col + wide / 2) * TILE, (row + 1) * TILE, 0.5, 1));
}
// Crystal eruptions (data/adventure/eruption.js): every crystal up, cut off at the floor, with its glowing cracks.
for (const { row, patches } of level.eruptions ?? []) {
  for (const { col, kind } of patches) {
    const picture = (name) => join('public', ERUPTION_ART.path, `${name}.png`), x = (col + 0.5) * TILE, floor = (row + 1) * TILE;
    const file = picture(kind === 'flat' ? ERUPTION_ART.flat : ERUPTION_ART.sharp[col % ERUPTION_ART.sharp.length]);
    const out = await sharp(file).extract({ left: 0, top: 0, width: ERUPTION_ART.crystal.w, height: ERUPTION[kind].tall }).png().toBuffer();
    comps.push(await at(await scaled(out, 1), x, floor, 0.5, 1), await at(await scaled(picture(ERUPTION_ART.warnings[kind]), 1), x, floor + 12, 0.5, 1));
  }
}
// Swinging ropes (data/adventure/swings.js): each beam, its rope hanging straight down, faint copies
// at both ends of its swing, and the arc its end swings through.
for (const def of level.swings ?? []) {
  const sw = swingOf(def, TILE);
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
  const p = (pt) => `${(pt.x * SCALE).toFixed(1)} ${(pt.y * SCALE).toFixed(1)}`;
  const line = (a, alpha) => `<path d="M${p(sw)} L${p(pointOn(sw, a, sw.length))}" stroke="${hex(ROPE.colours.base)}" stroke-opacity="${alpha}" stroke-width="${Math.max(2, ROPE.thickness * SCALE)}" stroke-linecap="round"/>`;
  const arc = Array.from({ length: 31 }, (_, i) => pointOn(sw, -sw.amplitude + (2 * sw.amplitude * i) / 30, sw.length)).map((pt, i) => `${i ? 'L' : 'M'}${p(pt)}`).join(' ');
  const { beam } = SWING;
  const beamSvg = `<rect x="${(sw.x - beam.w / 2) * SCALE}" y="${(sw.y - beam.h) * SCALE}" width="${beam.w * SCALE}" height="${beam.h * SCALE}" rx="${4 * SCALE}" fill="${hex(beam.wood)}" stroke="${hex(beam.bark)}"/>`;
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}"><path d="${arc}" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="${Math.max(1.5, 4 * SCALE)}" stroke-dasharray="${6 * SCALE} ${5 * SCALE}"/>${line(-sw.amplitude, 0.35)}${line(sw.amplitude, 0.35)}${line(0, 1)}${beamSvg}</svg>`), left: 0, top: 0 });
}
// The owl's fight places (data/adventure/owl.js, OWL_FIGHT): the screen the camera holds while it
// fights, outlined (dashed), as nothing in the level marks it.
for (const { left, right } of level.owl?.fights ?? []) {
  const floor = level.map.findIndex((row) => row[Math.floor((left + right) / 2)] === '#');
  const top = floor * CELL - OWL_FIGHT.frame.above * SCALE, h = (OWL_FIGHT.frame.above + OWL_FIGHT.frame.below) * SCALE;
  const frame = `<rect x="${left * CELL}" y="${Math.max(0, top)}" width="${(right - left + 1) * CELL}" height="${h}" fill="none" stroke="#3a3f48" stroke-width="2" stroke-dasharray="6 4"/>`;
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}">${frame}</svg>`), left: 0, top: 0 });
}

const ICON = {
  coin: 'coin-1', gem: 'gem', heart: 'heart', key: 'key', weapon: 'minigun',
  'ammo-standard': 'ammo-standard', 'ammo-explosive': 'ammo-explosive', 'ammo-laser': 'ammo-laser', 'ammo-freeze': 'ammo-freeze', 'ammo-fire': 'ammo-fire',
  bonus: 'bonus', box: 'box', stone: 'stone', spike: 'spike', chest: 'chest-locked', checkpoint: 'lantern', portal: 'portal',
  'silver-key': 'silver-key', 'silver-chest': 'chest-silver-locked', leaves: 'leaves', cracked: 'cracked',
};
// The gates (data/adventure/gates.js), each put together into one picture at its size in the game:
// a gate with its swirl in its hole, and the flag post with its flag raised.
const gates = GATES[level.world];
const tall = async (name, height) => sharp(art(name)).resize({ height: Math.round(height * SCALE) }).png().toBuffer();
const size = async (input) => sharp(input).metadata();
async function gateWithSwirl({ hole, height }, frameName, swirlName) {
  const frame = await tall(frameName, height);
  const { width: w, height: h } = await size(frame);
  const across = Math.round(hole.size * w);
  const swirl = await sharp(art(swirlName)).resize(across, across).toBuffer();
  const left = Math.round(hole.x * w - across / 2), top = Math.round(hole.y * h - across / 2);
  return sharp({ create: { width: w, height: h, channels: 4, background: '#0000' } })
    .composite([{ input: swirl, left: Math.max(0, left), top: Math.max(0, top) }, { input: frame, left: 0, top: 0 }]).png().toBuffer();
}
async function flagPost({ height, up, pole, flag }) {
  const poleImage = await tall(pole, height);
  const { width: w, height: h, } = await size(poleImage);
  const flagImage = await sharp(art(up)).resize({ width: Math.round((await size(art(up))).width * h / (await size(art(pole))).height) }).toBuffer();
  const fw = (await size(flagImage)).width, fx = Math.round(flag.x * w);
  const half = Math.ceil(Math.max(w / 2, fx + fw - w / 2)), poleLeft = Math.round(half - w / 2);
  return sharp({ create: { width: half * 2, height: h, channels: 4, background: '#0000' } })
    .composite([{ input: poleImage, left: poleLeft, top: 0 }, { input: flagImage, left: poleLeft + fx, top: Math.round(flag.upY * h) }]).png().toBuffer();
}
const GATE_PICTURES = gates && {
  start: await gateWithSwirl(gates.start, gates.start.ring, gates.start.swirl),
  checkpoint: await flagPost(gates.checkpoint),
  portal: await gateWithSwirl(gates.portal, gates.portal.arch, gates.portal.swirl),
  post: await tall(gates.portal.post, gates.portal.postHeight),
};
const placeAt = async (input, x, row) => {
  const { width, height } = await size(input);
  comps.push({ input, left: Math.max(0, Math.round(x * SCALE - width / 2)), top: Math.max(0, Math.round((row + 1) * CELL - height)) });
};
const standing = async (folder, { kind, col, row }, { frameW, frameH, feet }, frame = 'idle-0') => // a character, its feet on its floor, as in the game
  comps.push(await at(await atlasFrame(folder, kind, frame, frameW), (col + 0.5) * TILE, (row + 1) * TILE, 0.5, feet / frameH));
const place = async (input, col, row, bottom = false) => {
  const { width, height } = await sharp(input).metadata();
  const left = Math.round(col * CELL + CELL / 2 - width / 2);
  const top = bottom ? Math.round((row + 1) * CELL - height) : Math.round(row * CELL + CELL / 2 - height / 2);
  comps.push({ input, left: Math.max(0, left), top: Math.max(0, top) });
};
for (const o of objects) {
  if (level.crystalDoors && ['start', 'portal'].includes(o.type)) continue; // crystal doors instead, drawn with the rays
  if (GATE_PICTURES?.[o.type]) {
    await placeAt(GATE_PICTURES[o.type], o.col * TILE + TILE / 2, o.row);
    if (o.type === 'portal') for (const x of portalPosts(layout, o, gates.portal)) await placeAt(GATE_PICTURES.post, x, o.row);
  } else if (o.type === 'enemy') await standing('enemies', o, enemyLayout(o.kind), o.kind === 'mimic' ? 'wake-0' : undefined);
  else if (o.type === 'gunner') await standing('gunners', o, gunnerLayout(o.kind));
  else if (o.type === 'start') await place(await sharp({ create: { width: CELL, height: CELL * 1.5, channels: 4, background: '#3a7bff' } }).png().toBuffer(), o.col, o.row, true);
  else if (o.type === 'roof-spike') {
    const picture = await image(art(spikePicture(level.world, o.col, o.row, (c, r) => cellRandom(c, r, SPIKE_SEED), true)));
    comps.push(await at(picture, o.col * TILE + TILE / 2, o.row * TILE - spikesOf(level.world).roof.up, 0.5, 0));
  } else if (o.type === 'spike') {
    // The world's spike picture for this cell, as the game picks it (data/adventure/spikes.js), on its floor.
    const picture = spikePicture(level.world, o.col, o.row, (c, r) => cellRandom(c, r, SPIKE_SEED));
    await placeAt(await image(art(existsSync(art(picture)) ? picture : 'spike')), o.col * TILE + TILE / 2, o.row);
  } else if (ICON[o.type]) await place(await image(art(ICON[o.type])), o.col, o.row, ['spike', 'chest', 'silver-chest', 'checkpoint', 'portal'].includes(o.type));
}
// The moving traps (data/adventure/traps.js), drawn as they are at rest: the mace hanging straight
// down, the crusher at the top with a dotted line to where it slams, each idol with a dotted line
// along its darts' path.
const trapRules = TRAPS[level.world];
const dots = async (x0, y0, x1, y1, colour) => {
  const len = Math.hypot(x1 - x0, y1 - y0) * SCALE;
  for (let d = 0; d < len; d += 8) {
    const t = d / len;
    comps.push({ input: await sharp({ create: { width: 3, height: 3, channels: 4, background: colour } }).png().toBuffer(), left: Math.round((x0 + (x1 - x0) * t) * SCALE), top: Math.round((y0 + (y1 - y0) * t) * SCALE) });
  }
};
for (const trap of level.traps ?? []) {
  const r = trapRules[trap.kind];
  const x = trap.col * TILE + TILE / 2, feet = (trap.row + 1) * TILE;
  const flip = async (input) => ((trap.facing ?? 1) < 0 ? sharp(input).flop().toBuffer() : input);
  if (trap.kind === 'mace') {
    if (!trap.hanging) await placeAt(await flip(await image(art(r.gallows))), x, trap.row);
    const hook = maceHook(trap, r);
    const chain = trap.chain ?? r.chain;
    const link = await image(art(r.link));
    const { width: lw, height: lh } = await size(link);
    for (let y = 0; y < chain; y += lh / SCALE * 0.9) comps.push({ input: link, left: Math.round(hook.x * SCALE - lw / 2), top: Math.round((hook.y + y) * SCALE) });
    const ball = await image(art(r.ball));
    comps.push({ input: ball, left: Math.round(hook.x * SCALE - (await size(ball)).width / 2), top: Math.round((hook.y + chain) * SCALE) });
  } else if (trap.kind === 'crusher') {
    const block = await image(art(r.calm));
    const { width, height } = await size(block);
    const top = trap.row * TILE;
    const floor = floorRow(tiles, trap.col, trap.row) * TILE;
    await dots(x, top + height / SCALE, x, floor, '#ff4040');
    comps.push({ input: block, left: Math.round(x * SCALE - width / 2), top: Math.round(top * SCALE) });
  } else if (trap.kind === 'idol') {
    const idol = await flip(await image(art(r.calm)));
    await placeAt(idol, x, trap.row);
    const facing = trap.facing ?? 1;
    const mouthY = feet - r.height + r.mouth.y * r.height;
    await dots(x + facing * r.height * 0.4, mouthY, x + facing * (r.height * 0.4 + r.dartRange), mouthY, '#ffe040');
  } else if (trap.kind === 'mushroom') {
    await placeAt(await image(art(r.calm)), x, trap.row);
  } else if (r.frames) {
    // A biting trap (the angry flower, the angry mushroom): its first calm frame.
    await placeAt(await image(art(r.frames[r.order.calm[0]])), x, trap.row);
  } else if (trap.kind === 'guardian') {
    // His body awake, and each arm turned to hang its chain straight down, with its chain and ball.
    const geo = guardianGeometry(trap, r);
    const body = await image(art(r.awake));
    const { width: bw, height: bh } = await size(body);
    comps.push({ input: body, left: Math.round(geo.x * SCALE - bw / 2), top: Math.round(geo.feet * SCALE - bh) });
    for (const [i, arm] of geo.arms.entries()) {
      const link = await image(art(r.link));
      const { width: lw, height: lh } = await size(link);
      const end = { x: arm.socket.x, y: arm.socket.y + arm.armLength };
      for (let d = 0; d < geo.chain; d += (lh / SCALE) * 0.9) comps.push({ input: link, left: Math.round(end.x * SCALE - lw / 2), top: Math.round((end.y + d) * SCALE) });
      const ball = await image(art(r.ball));
      comps.push({ input: ball, left: Math.round(end.x * SCALE - (await size(ball)).width / 2), top: Math.round((end.y + geo.chain) * SCALE) });
      // The arm, turned about its middle; then placed so its shoulder lands on the socket.
      const pic = await image(art(r.arms[i]));
      const { width: w, height: h } = await size(pic);
      const turned = await sharp(pic).rotate((arm.restTurn * 180) / Math.PI, { background: '#0000' }).png().toBuffer();
      const { width: tw, height: th } = await size(turned);
      const { shoulder } = r.armJoints[i];
      const px = (shoulder.x - 0.5) * w, py = (shoulder.y - 0.5) * h, c = Math.cos(arm.restTurn), sn = Math.sin(arm.restTurn);
      const sx = tw / 2 + px * c - py * sn, sy = th / 2 + px * sn + py * c;
      comps.push({ input: turned, left: Math.round(arm.socket.x * SCALE - sx), top: Math.round(arm.socket.y * SCALE - sy) });
      if (i === 0) {
        // His fire's column, from his mouth down to the path, in orange dots.
        const mouthCol = Math.floor((geo.left + r.fire.mouth.x * r.bodySize.w) / TILE);
        const column = guardianFireColumn(trap, r, (floorRow(tiles, mouthCol, trap.row + 2) ?? rows) * TILE);
        await dots(column.left, column.top, column.left, column.bottom, '#ff9a20');
        await dots(column.right, column.top, column.right, column.bottom, '#ff9a20');
      }
      // A dotted arc where the ball swings, out to its widest.
      for (let a = 0; a <= r.swingDeg; a += 5) {
        const at = guardianBall(arm, (a * Math.PI) / 180);
        comps.push({ input: await sharp({ create: { width: 3, height: 3, channels: 4, background: '#ff4040' } }).png().toBuffer(), left: Math.round(at.x * SCALE), top: Math.round(at.y * SCALE) });
      }
    }
  }
}
// The boss, standing on the floor at his column, in his first idle frame.
if (level.boss) {
  const { kind, col } = level.boss;
  const L = bossLayout(kind);
  const atlas = JSON.parse(readFileSync(`public/${bossPath(kind)}.json`, 'utf8'));
  const page = atlas.textures.find((t) => t.frames.some((f) => f.filename === 'idle-0'));
  const f = page.frames.find((fr) => fr.filename === 'idle-0').frame;
  const frame = await sharp(`public/assets/adventure/bosses/${page.image}`).extract({ left: f.x, top: f.y, width: f.w, height: f.h })
    .resize({ width: Math.round(L.frameW * SCALE) }).toBuffer();
  let floor = rows - 1; // the top of the ground at the bottom of his column, under any islands
  while (floor > 0 && tiles[floor - 1][col] >= 0) floor -= 1;
  comps.push({ input: frame, left: Math.round(col * CELL + CELL / 2 - L.feetX * SCALE), top: Math.max(0, Math.round(floor * CELL - L.feetY * SCALE)) });
}
// Moving logs: where each starts, and a dotted line along its path.
const plank = await sharp(art('bridge')).resize(CELL, CELL).toBuffer();
for (const { col, row, width = 3, across = 0, up = 0, picture } of level.movers ?? []) {
  // A log with its own picture (the moving stone block), or planks.
  if (picture) comps.push({ input: await sharp(art(picture)).resize(Math.round(width * CELL), Math.round(CELL), { fit: 'fill' }).png().toBuffer(), left: Math.round(col * CELL), top: Math.round(row * CELL) });
  else for (let w = 0; w < width; w++) comps.push({ input: plank, left: Math.round((col + w) * CELL), top: Math.round(row * CELL) });
  const x0 = (col + width / 2) * CELL, y0 = (row + 0.5) * CELL, x1 = x0 + across * CELL, y1 = y0 - up * CELL;
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}"><path d="M${x0} ${y0} L${x1} ${y1}" stroke="#ffe066" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${x1}" cy="${y1}" r="3" fill="#ffe066"/></svg>`), left: 0, top: 0 });
}
// Floating bridges (systems/adventure/pools.js floats): planks on their pool's first water, and faint
// at each later stage's, where the levers lift them.
// A raft (a float with rocks) is drawn where it starts, solid, and faint where it stops at each stage,
// a dotted line along its way.
for (const float of (level.floats ?? []).filter((f) => f.rocks)) {
  const def = level.pools[float.pool], w = float.to - float.from + 1;
  [def.surface, ...(def.stages ?? [])].forEach((surface, i) => {
    const { to } = raftReach(float, surface, TILE);
    const deck = (alpha) => Buffer.from(`<svg width="${Math.round(w * CELL)}" height="${Math.round(CELL / 3)}"><rect width="100%" height="100%" fill="#9a6233" fill-opacity="${alpha}" stroke="#5a3417" stroke-width="1"/></svg>`);
    const y = Math.round(surface * CELL);
    if (i === 0) comps.push({ input: deck(1), left: Math.round(float.from * CELL), top: y });
    comps.push({ input: deck(0.45), left: Math.round((to - w + 1) * CELL), top: y });
    comps.push({ input: Buffer.from(`<svg width="${Math.round((to - float.from + 1) * CELL)}" height="3"><line x1="0" y1="1.5" x2="100%" y2="1.5" stroke="#ffe066" stroke-width="2" stroke-dasharray="4 3"/></svg>`), left: Math.round(float.from * CELL), top: y - 4 });
  });
}
for (const { from, to, pool } of (level.floats ?? []).filter((f) => !f.rocks && !(f.steer && shaftLook))) {
  const def = level.pools[pool];
  [def.surface, ...(def.stages ?? [])].forEach((surface, i) => {
    const deck = Buffer.from(`<svg width="${Math.round((to - from + 1) * CELL)}" height="${Math.round(CELL / 3)}"><rect width="100%" height="100%" fill="#9a6233" fill-opacity="${i ? 0.35 : 1}" stroke="#5a3417" stroke-width="1"/></svg>`);
    comps.push({ input: deck, left: Math.round(from * CELL), top: Math.round(surface * CELL) }); // its deck on the surface row's top (FLOAT)
  });
}
// Water wheels: the rim, spokes to the seats, and each seat where it starts, its top on the rim.
for (const options of millArt ? [] : level.wheels ?? []) {
  const wheel = wheelWith(options);
  const hub = wheelHub(wheel);
  const seats = Array.from({ length: wheel.seats }, (_, i) => seatPlace(wheel, i, 0));
  const r = wheel.radius * TILE * SCALE, hx = hub.x * SCALE, hy = hub.y * SCALE;
  const spokes = seats.map(({ x, y }) => `<path d="M${hx} ${hy} L${x * SCALE} ${y * SCALE}" stroke="#8a5a2b" stroke-width="3"/>`).join('');
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}"><circle cx="${hx}" cy="${hy}" r="${r}" fill="none" stroke="#6b4423" stroke-width="4"/>${spokes}<circle cx="${hx}" cy="${hy}" r="8" fill="#8b8f86"/><circle cx="${hx}" cy="${hy}" r="3" fill="#7dff6a"/></svg>`), left: 0, top: 0 });
  for (const { x, y } of seats) {
    for (let w = 0; w < wheel.seatWidth; w++) {
      comps.push({ input: plank, left: Math.round((x / TILE - wheel.seatWidth / 2 + w) * CELL), top: Math.round((y / TILE) * CELL) });
    }
  }
}
// The wheels' seats, where each starts (Mill Falls' art), and the props, then what's in front.
if (millArt) {
  const seat = await scaled(art('mill-seat'), 1);
  for (const options of level.wheels ?? []) {
    const wheel = wheelWith(options);
    for (let i = 0; i < wheel.seats; i++) {
      const { x, y } = seatPlace(wheel, i, 0);
      comps.push(await at(seat, x, y - MILL_SEAT.top, 0.5, 0));
    }
  }
  for (const { picture, col, row, hang, front, width, spinMs, glow, stack, fromWater, dx = 0, dy = 0 } of level.props ?? []) {
    if (fromWater) continue; // drawn behind the falls
    // A stacked picture (a pier's post): repeated up `stack` rows, at its own width.
    if (stack) {
      const piece = await scaled(art(picture), 1);
      const { width: pw } = await sharp(piece).metadata();
      const h = Math.round(stack * CELL);
      const column = await sharp({ create: { width: pw, height: h, channels: 4, background: '#0000' } }).composite([{ input: await fitTile(piece, pw, h), tile: true, left: 0, top: 0 }]).png().toBuffer();
      comps.push({ input: column, left: Math.round((col * TILE + TILE / 2) * SCALE - pw / 2), top: Math.round((row + 1) * CELL - h) });
      continue;
    }
    const { width: own, height: ownH } = await sharp(art(picture)).metadata();
    // A lantern's warm glow (AdventureScenery's LANTERN_GLOW), under it.
    if (glow) {
      const r = Math.round(150 * SCALE), cy = (hang ? row * TILE + ownH * 0.72 : (row + 1) * TILE - ownH * 0.8) * SCALE;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${r * 2}" height="${r * 2}"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffa63d" stop-opacity="0.6"/><stop offset="0.35" stop-color="#ffa63d" stop-opacity="0.27"/><stop offset="1" stop-color="#ffa63d" stop-opacity="0"/></radialGradient></defs><circle cx="${r}" cy="${r}" r="${r}" fill="url(#g)"/></svg>`;
      comps.push({ input: Buffer.from(svg), left: Math.max(0, Math.round((col * TILE + TILE / 2) * SCALE - r)), top: Math.max(0, Math.round(cy - r)), blend: 'screen' });
    }
    const scaledPicture = await scaled(art(picture), width ? width / own : 1);
    const piece = spinMs
      ? await at(scaledPicture, col * TILE + TILE / 2, row * TILE + TILE / 2, 0.5, 0.5)
      : await at(scaledPicture, col * TILE + TILE / 2 + dx, (hang ? row * TILE : (row + 1) * TILE) + dy, 0.5, hang ? 0 : 1);
    (front ? fronts : comps).push(piece);
  }
  comps.push(...fronts);
}
// Leaping fish (data/adventure/fish.js): each one's leap dotted, and the fish at its top.
if (level.fish?.length && level.water) {
  const surfaceY = level.water.row * TILE;
  for (const fish of level.fish) {
    const points = Array.from({ length: 17 }, (_, i) => fishAt({ ...fish, phaseMs: 0 }, (FISH.leapMs * i) / 16 * 0.999, surfaceY, TILE));
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${(p.x * SCALE).toFixed(1)} ${(p.y * SCALE).toFixed(1)}`).join(' ');
    comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}"><path d="${path}" stroke="#ff9a3c" stroke-width="2" stroke-dasharray="4 3" fill="none"/></svg>`), left: 0, top: 0 });
    const top = fishAt({ ...fish, phaseMs: 0 }, FISH.leapMs / 2, surfaceY, TILE);
    comps.push(await at(await scaled(art('fish-1'), 1), top.x, top.y, 0.5, 0.5));
  }
}
// Pterodactyls: where each waits, and a patrolling one's beat dotted.
if (existsSync(art('ptero-fly-0'))) {
  // Each bird in its own look (data/adventure/birds.js, PTERO_LOOKS): the owl, or a pterodactyl.
  const lookOf = async (look) => scaled(art(`${PTERO_LOOKS[look] ?? PTERO_LOOKS.orange}-fly-0`), 1);
  for (const bird of level.birds ?? []) {
    const home = birdHome(bird);
    if (bird.patrol) {
      const x0 = (home.x - bird.patrol * TILE) * SCALE, x1 = (home.x + bird.patrol * TILE) * SCALE, y = home.y * SCALE;
      comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * CELL}" height="${rows * CELL}"><path d="M${x0} ${y} L${x1} ${y}" stroke="#ff7a3c" stroke-width="2" stroke-dasharray="5 4"/></svg>`), left: 0, top: 0 });
    }
    comps.push(await at_(await lookOf(bird.look), home));
  }
}

if (routes) {
  const { reached, unreachable } = adventureRoutes(level);
  const dot = await sharp({ create: { width: 4, height: 4, channels: 4, background: '#1e7bff' } }).png().toBuffer();
  for (const cell of reached) {
    const [c, r] = cell.split(',').map(Number);
    comps.push({ input: dot, left: c * CELL + CELL / 2 - 2, top: r * CELL + CELL - 6 });
  }
  const ring = Buffer.from(`<svg width="${CELL * 2}" height="${CELL * 2}"><circle cx="${CELL}" cy="${CELL}" r="${CELL - 3}" fill="none" stroke="#ff2020" stroke-width="3"/></svg>`);
  for (const o of unreachable) comps.push({ input: ring, left: Math.max(0, o.col * CELL - CELL / 2), top: Math.max(0, o.row * CELL - CELL / 2) });
}

const W = cols * CELL, H = rows * CELL;
// The world's backmost backdrop layer (data/adventure/backdrop.js), stretched behind the whole level.
const back = await sharp(art((BACKDROPS[level.world] ?? BACKDROPS.wood).layers[0].picture)).resize({ height: H, width: W, fit: 'cover' }).toBuffer();
await sharp({ create: { width: W, height: H, channels: 4, background: level.sky ?? '#8fd18f' } })
  .composite([{ input: back, left: 0, top: 0 }, ...comps]).png().toFile(out);
console.log(`${level.title}: ${cols} x ${rows} cells, drawn to ${out}`);
