import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { AMBIENCE } from '../src/data/adventure/ambience.js';
import { BACKDROPS } from '../src/data/adventure/backdrop.js';
import { CAVES_ART } from '../src/data/adventure/cavesArt.js';
import { DECOR } from '../src/data/adventure/decor.js';
import { GATES } from '../src/data/adventure/gates.js';
import { ADVENTURE_LEVELS, PLAYED_WORLDS, adventurePath } from '../src/data/adventure/index.js';
import { RAY_ART } from '../src/data/adventure/rays.js';
import { RAYS_TEST } from '../src/data/adventure/raysTest.js';
import { TILE_STRIP_LENGTH } from '../src/data/adventure/tileVariants.js';
import { TRAPS } from '../src/data/adventure/traps.js';
import { byRayThings } from '../src/systems/adventure/rayTrack.js';
import { TILE, TILES, checkAdventureLevel, readAdventureLevel, readAdventureMap } from '../src/systems/adventureMap.js';

describe('the Crystal Cavern world', () => {
  it('has every picture it lists, and a full strip of tiles', async () => {
    for (const name of CAVES_ART) expect(existsSync(`public/${adventurePath('caves', name)}`), name).toBe(true);
    const { width, height } = await sharp(`public/${adventurePath('caves', 'tiles')}`).metadata();
    expect([width, height]).toEqual([TILE_STRIP_LENGTH * TILE, TILE]);
  });

  it('has its look in every list, made of its own pictures', () => {
    for (const list of [AMBIENCE, BACKDROPS, DECOR, GATES, TRAPS]) expect(list.caves).toBeTruthy();
    const { tops, under } = DECOR.caves;
    for (const name of [...tops.pictures, ...under.pictures, ...BACKDROPS.caves.layers.map((l) => l.picture)]) expect(CAVES_ART).toContain(name);
    for (const { picture } of RAYS_TEST.props) expect(CAVES_ART).toContain(picture);
  });

  it("has small crystals whose shine fades out before their pictures' edges", async () => {
    for (const file of [...DECOR.caves.tops.pictures.filter((n) => n.startsWith('decor-crystal')).map((n) => adventurePath('caves', n)), `${RAY_ART.path}/glow.png`]) {
      const { data, info: { width, height } } = await sharp(`public/${file}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const alpha = (x, y) => data[(y * width + x) * 4 + 3];
      for (let y = 0; y < height; y++) expect(Math.max(alpha(0, y), alpha(width - 1, y)), file).toBeLessThan(8);
      for (let x = 0; x < width; x++) expect(alpha(x, 0), file).toBeLessThan(8);
    }
  });

  it('is loaded for players only once it has a level', () => {
    expect(PLAYED_WORLDS.has('caves')).toBe(ADVENTURE_LEVELS.some((level) => level.world === 'caves'));
  });

  it("has backdrop layers whose edges meet, so they repeat with no line", async () => {
    for (const { picture } of BACKDROPS.caves.layers) {
      const { data, info } = await sharp(`public/${adventurePath('caves', picture)}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let worst = 0;
      for (let y = 0; y < info.height; y++) {
        const a = y * info.width * 4, b = a + (info.width - 1) * 4;
        for (let c = 0; c < 4; c++) worst = Math.max(worst, data[a + 3] || data[b + 3] ? Math.abs(data[a + c] - data[b + c]) : 0);
      }
      expect(worst, picture).toBeLessThan(24);
    }
  });
});

describe('a cave level', () => {
  it('has rock going on past its edges', () => {
    const map = ['####', '#..#', '####'];
    expect(readAdventureMap(map).tiles[0][1]).toBe(TILES.groundTop);
    const { tiles } = readAdventureMap(map, { cave: true });
    expect(tiles[0][0]).toBe(TILES.soil);
    expect(tiles[0][1]).toBe(TILES.under); // the roof over the open cells
    expect(tiles[1][0]).toBe(TILES.soilRight);
    expect(tiles[2][1]).toBe(TILES.groundTop);
  });

  it("draws the floor on under a ray puzzle's rock", () => {
    const map = ['......', '......', '.##...', '.##...', '######', '######'];
    const { tiles } = readAdventureLevel({ map, rays: [{ blocks: [{ col: 1, row: 2 }] }] });
    expect(tiles[4].slice(1, 5)).toEqual(Array(4).fill(TILES.groundTop));
  });

  it('is a good level, with nothing growing where the puzzle stands', () => {
    expect(checkAdventureLevel(RAYS_TEST)).toEqual([]);
    const { rays } = RAYS_TEST;
    const { lamp, lock, door } = rays[0];
    expect(byRayThings(rays, lamp.col, lamp.row + 1)).toBe(true);
    expect(byRayThings(rays, lock.col + 1, lock.row + 1)).toBe(true);
    expect(byRayThings(rays, door.cols[0], door.rows[1])).toBe(true);
    expect(byRayThings(rays, lamp.col + 3, lamp.row + 1)).toBe(false);
  });
});
