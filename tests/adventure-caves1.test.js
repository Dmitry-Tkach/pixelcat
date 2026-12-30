import { describe, expect, it, vi } from 'vitest';
import { CAVES_ART } from '../src/data/adventure/cavesArt.js';
import { CAVES_DEEP_LEVEL as LEVEL } from '../src/data/adventure/caves1.js';
import { ERUPTION } from '../src/data/adventure/eruption.js';
import { GOLEM } from '../src/data/adventure/golem.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { ADVENTURE_ROADMAP } from '../src/data/adventure/roadmap.js';
import { RAYS_GOLEM_TEST } from '../src/data/adventure/raysGolemTest.js';
import { RESONANCE } from '../src/data/adventure/resonance.js';
import { fromCheckpoint } from '../src/systems/adventure/bossRetry.js';
import { draftPlace } from '../src/systems/adventure/devPlaces.js';
import { eruptionProblems } from '../src/systems/adventure/eruptionLogic.js';
import { geodeProblems } from '../src/systems/adventure/geodeLogic.js';
import { raySolutions } from '../src/systems/adventure/rayTrack.js';
import { Resonator, resonanceProblems } from '../src/systems/adventure/resonanceLogic.js';
import { TILE, checkAdventureLevel, readAdventureMap } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

vi.mock('phaser', () => ({ default: {} }));

// The Crystal Cavern's first level, "Glittering Deep" (data/adventure/caves1.js).
const { objects, tiles } = readAdventureMap(LEVEL.map);
const routes = adventureRoutes(LEVEL);
const flags = objects.filter((o) => o.type === 'checkpoint');

describe('Glittering Deep', () => {
  it('has no mistakes, in its map or its traps', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    expect(geodeProblems(LEVEL)).toEqual([]);
    expect(resonanceProblems(LEVEL)).toEqual([]);
    expect(eruptionProblems(LEVEL, ERUPTION)).toEqual([]);
    for (const { picture } of LEVEL.props) expect(CAVES_ART).toContain(picture);
    for (const { col, row } of LEVEL.birds) expect(tiles[row][col]).toBe(-1);
  });

  it('can be finished, with every coin and all three stars, and has no blind drops', () => {
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(objects.filter((o) => o.type === 'gem')).toHaveLength(3);
  });

  it('is on the road map as this level, but not in the game until it is done', () => {
    expect(ADVENTURE_ROADMAP.find((stop) => stop.id === LEVEL.id).title).toBe(LEVEL.title);
    expect(ADVENTURE_LEVELS.some((level) => level.id === LEVEL.id)).toBe(!LEVEL.draft);
  });

  it('starts each part after the first at a checkpoint, where nothing reaches him', () => {
    expect(flags).toHaveLength(5);
    for (const { col, row } of Object.values(LEVEL.places)) {
      expect(flags.some((f) => f.col === col && f.row === row)).toBe(true);
      expect(routes.reached.has(`${col},${row}`)).toBe(true);
      const x = (col + 0.5) * TILE;
      for (const def of LEVEL.resonators.filter((r) => r.row === row)) {
        const crystal = new Resonator(def, LEVEL.map), dir = Math.sign(col - def.col);
        expect(Math.abs(x - crystal.x) - 25, `${def.col}`).toBeGreaterThan(Math.abs(crystal.ends[dir] - crystal.x) - RESONANCE.wave.fadePx / 2);
      }
      for (const { col: c } of LEVEL.mines.filter((m) => m.row === row)) expect(Math.abs(c - col)).toBeGreaterThan(4);
      for (const { patches } of LEVEL.eruptions.filter((e) => e.row === row)) for (const p of patches) expect(Math.abs(p.col - col)).toBeGreaterThan(3);
      for (const o of objects.filter((e) => e.type === 'enemy' && e.row === row)) expect(Math.abs(o.col - col)).toBeGreaterThan(10);
    }
  });

  it('has the golem\'s room just as it was tried, with its one way to solve it', () => {
    const [was] = RAYS_GOLEM_TEST.rays, now = LEVEL.rays[1];
    const dc = now.lamp.col - was.lamp.col, dr = now.lamp.row - was.lamp.row;
    const moved = ({ col, row, ...rest }) => ({ ...rest, col: col + dc, row: row + dr });
    expect(now.crystals).toEqual(was.crystals.map(moved));
    expect(now.mirrors).toEqual(was.mirrors.map(moved));
    expect(now.locks).toEqual(was.locks.map(moved));
    expect(raySolutions(now, LEVEL.map)).toEqual(raySolutions(was, RAYS_GOLEM_TEST.map));
    expect(raySolutions(now, LEVEL.map)).toHaveLength(1);
    const [from, to] = LEVEL.golem.cols;
    for (const row of [LEVEL.golem.top - 1]) for (let c = from; c < to; c++) expect(LEVEL.map[row][c]).toBe('#'); // his roof
    expect(LEVEL.map[LEVEL.golem.top][from]).toBe('.');
  });

  it('opens its first door with one hit', () => {
    expect(raySolutions(LEVEL.rays[0], LEVEL.map)).toEqual([[1]]);
  });

  it('starts again at his last checkpoint, though it is still being built, and at a part a link names', () => {
    const scene = (level) => ({ level, lit: new Set(['60,13']), bossFights: [] });
    expect(fromCheckpoint(scene(LEVEL))).toBe(true);
    expect(fromCheckpoint(scene({ test: true }))).toBe(false);
    expect(draftPlace(LEVEL, '?cave1=hall')).toEqual(LEVEL.places.hall);
    expect(draftPlace(LEVEL, '?cave1')).toBeNull();
    expect(draftPlace({ places: LEVEL.places }, '?cave1=hall')).toBeNull();
  });
});

describe('the golem in the hall\'s mirror', () => {
  it('strikes the glass once, as Pix comes near on its floor, and is gone', async () => {
    const { AdventureGolemGlimpse } = await import('../src/systems/adventure/AdventureGolemGlimpse.js');
    const played = [], looks = [];
    let gone = false;
    const thing = () => {
      const o = {};
      for (const k of ['setOrigin', 'setDepth', 'setAlpha', 'setCrop', 'setFlipX']) o[k] = () => o;
      return Object.assign(o, { play: (k) => played.push(k), setTexture: (k) => looks.push(k), destroy: () => { gone = true; } });
    };
    const sounds = [];
    const scene = {
      add: { image: thing, sprite: thing }, tweens: { add: ({ onComplete }) => onComplete?.() },
      audio: { playSfx: (s) => sounds.push(s) }, cameras: { main: { shake() {} } }, effects: { dust() {} },
    };
    const { col, row } = LEVEL.golem.glimpse, floor = (row + 1) * TILE;
    const glimpse = new AdventureGolemGlimpse(scene, { col, row });
    const stay = (x, bottom, ms) => { for (let t = 0; t < ms; t += 16) glimpse.update(16, { body: { center: { x }, bottom } }); };
    stay((col + 1) * TILE, floor - 16 * TILE, 3000); // on the floor over it
    stay((col - 8) * TILE, floor, 3000);
    expect(played).toEqual([]);
    stay((col - 2) * TILE, floor, 500 + GOLEM.punch.ms + 100);
    expect(looks).toEqual(['adventure-mirror-cracked']);
    expect(sounds).toHaveLength(2);
    expect(gone).toBe(true);
    stay((col - 2) * TILE, floor, 4000);
    expect(looks).toHaveLength(1);
  });
});
