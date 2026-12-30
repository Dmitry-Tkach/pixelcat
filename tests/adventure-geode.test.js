import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import PhaserMath from '../node_modules/phaser/src/math/index.js';
import { GEODE_ART, MINE, WALL, geodeKey, geodePictures } from '../src/data/adventure/geode.js';
import { GEODE_TEST as LEVEL } from '../src/data/adventure/geodeTest.js';
import { ADVENTURE_EFFECTS } from '../src/data/adventure/recordings.js';
import { SOUNDS } from '../src/data/sounds.js';
import { GeodeMines, blastReaches, byGeodes, geodeProblems, mineAt, minesFor, wallBox } from '../src/systems/adventure/geodeLogic.js';
import { TILE, checkAdventureLevel } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

vi.mock('phaser', () => ({ default: { Math: PhaserMath, BlendModes: { ADD: 1 } } }));

// The geode mines and cracked walls (data/adventure/geode.js) and their test level (geodeTest.js).
const FRAME = 1000 / 60, RUN = LEVEL.cat.speed, STAND = 13;
const X = (col) => (col + 0.5) * TILE;
const FLOOR = (STAND + 1) * TILE;
const boxAt = (x) => ({ left: x - 25, right: x + 25, top: FLOOR - 90, bottom: FLOOR });

// He comes at some mines from the left, running; `then(x, ms since the first woke)` is his speed from there. The blasts that hit him.
function hits(cols, then) {
  const field = new GeodeMines(cols.map((col) => ({ col, row: STAND })));
  let x = X(cols[0]) - 500, woke = null, count = 0;
  for (let t = 0; t < 6000; t += FRAME) {
    x += ((woke === null ? RUN : then(x, t - woke)) * FRAME) / 1000;
    for (const event of field.update(FRAME, { x, y: FLOOR - 45 })) {
      if (event.wakes !== undefined) woke ??= t;
      if (event.explodes !== undefined && blastReaches(field.mines[event.explodes], boxAt(x))) count += 1;
    }
  }
  return { count, states: field.mines.map((m) => m.state) };
}
const runOn = () => RUN;
const stepBack = (late) => (x, ms) => (ms < late ? 0 : ms < late + 600 ? -RUN : 0);

describe('a geode mine', () => {
  it('sleeps till he is near, opens, and explodes once', () => {
    const field = new GeodeMines([{ col: 10, row: STAND }]), at = (x) => ({ x, y: FLOOR - 45 });
    for (let t = 0; t < 3000; t += FRAME) expect(field.update(FRAME, at(X(10) - 200))).toEqual([]);
    expect(field.update(FRAME, at(X(10) - 100))).toEqual([{ wakes: 0 }]);
    const seen = [], events = [];
    for (let t = 0; t < 5000; t += FRAME) {
      events.push(...field.update(FRAME, at(X(10))));
      if (seen.at(-1) !== field.mines[0].state) seen.push(field.mines[0].state);
    }
    expect(seen).toEqual(['awake', 'ready', 'after']);
    expect(events).toEqual([{ explodes: 0 }]);
    expect(field.wake(0)).toBe(false);
  });

  it('misses him if he runs on, or steps back within a third of a second, and hits him if he stands there', () => {
    expect(hits([10], runOn).count).toBe(0);
    expect(hits([10], stepBack(330)).count).toBe(0);
    expect(hits([10], () => 0).count).toBe(1);
    expect(hits([10, 16], runOn).count).toBe(0);
  });

  it('sets off those beside it, quickly: running past a row of them hurts, stepping back does not', () => {
    const row = [10, 12, 14];
    expect(hits(row, runOn).count).toBeGreaterThan(0);
    expect(hits(row, stepBack(330))).toEqual({ count: 0, states: ['after', 'after', 'after'] });
  });
});

describe('the test level', () => {
  it('passes the level checks, its mines on floors and its walls shutting their ways', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    expect(geodeProblems(LEVEL)).toEqual([]);
    expect(geodeProblems({ ...LEVEL, mines: [{ col: 5, row: 8 }] })).toHaveLength(3);
    expect(geodeProblems({ ...LEVEL, crackedWalls: [{ col: 44, row: STAND }] }).join()).toMatch(/floor to roof.*no mine near/);
  });

  it('can be finished, star crystal and all, but only with the mines by the walls', () => {
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    const without = (wall) => adventureRoutes({ ...LEVEL, mines: LEVEL.mines.filter((m) => !minesFor(LEVEL, wall).includes(m)) });
    expect(without(LEVEL.crackedWalls[0]).portal).toBe(false);
    const second = without(LEVEL.crackedWalls[1]);
    expect(second.portal).toBe(true);
    expect(second.unreachable.map((o) => o.type)).toContain('gem');
  });

  it('grows nothing on a mine or in a wall', () => {
    expect([12, 13, 70].map((col) => byGeodes(LEVEL, col, STAND))).toEqual([true, true, true]);
    expect(byGeodes(LEVEL, 15, STAND)).toBe(false);
  });
});

describe('the mines as they are shown', () => {
  it('has every picture, at its size', async () => {
    for (const name of geodePictures()) expect(existsSync(`public/${GEODE_ART.path}/${name}.png`), name).toBe(true);
    const size = async (name) => { const { width, height } = await sharp(`public/${GEODE_ART.path}/${name}.png`).metadata(); return { w: width, h: height }; };
    for (const name of GEODE_ART.looks) expect(await size(name), name).toEqual(GEODE_ART.mine);
    expect(await size(GEODE_ART.wall)).toEqual({ w: WALL.cols * TILE, h: WALL.rows * TILE });
    expect(await size(GEODE_ART.ring)).toEqual({ w: MINE.blast * 2, h: MINE.blast * 2 });
  });

  it('wakes by his claws or a round, explodes, hurts him, breaks the wall, and clears its pieces away', async () => {
    const { AdventureGeodes } = await import('../src/systems/adventure/AdventureGeodes.js');
    const known = new Set([...geodePictures().map(geodeKey), 'fx-dot']), alive = new Set(), solids = ['a box'], blasts = [];
    const picture = (x, y, key) => {
      expect(known, key).toContain(key);
      const o = { x, y, key, rotation: 0 };
      for (const k of ['setOrigin', 'setDepth', 'setScale', 'setTint', 'setBlendMode', 'setAlpha']) o[k] = () => o;
      o.setVisible = (v) => { o.visible = v; return o; };
      o.setX = (v) => { o.x = v; return o; };
      o.setPosition = (a, b) => { o.x = a; o.y = b; return o; };
      o.setTexture = (k) => { expect(known, k).toContain(k); o.key = k; return o; };
      o.destroy = () => alive.delete(o);
      alive.add(o);
      return o;
    };
    const scene = {
      add: { image: picture, zone: () => ({ destroy() {} }) }, physics: { add: { existing() {} } }, tweens: { add: (t) => t.onComplete() }, effects: { dust() {} },
      audio: { playSfx(name) { expect(Boolean(SOUNDS[name] ?? ADVENTURE_EFFECTS[name]), name).toBe(true); } },
    };
    let hurts = 0;
    const spent = [];
    const geodes = new AdventureGeodes(scene, LEVEL, { solids, hurt: () => { hurts += 1; }, explode: (...at) => blasts.push(at), spend: (b) => { spent.push(b); b.active = false; } });
    const before = alive.size, wall = LEVEL.crackedWalls[0], mine = mineAt(minesFor(LEVEL, wall)[0]);
    const stand = (x, ms, bullets) => { for (let t = 0; t < ms; t += FRAME) geodes.update(FRAME, { body: { ...boxAt(x), center: { x, y: FLOOR - 45 } } }, bullets); };
    expect(solids).toHaveLength(3);
    // His claws at the one by the wall; he waits well back.
    expect(geodes.strike({ left: mine.x - 80, right: mine.x - 30, top: FLOOR - 70, bottom: FLOOR - 30 })).toBe(true);
    stand(mine.x - 400, 3000);
    expect([blasts.length, hurts, solids.length]).toEqual([1, 0, 2]);
    expect(blasts[0]).toEqual([mine.x, mine.y, MINE.blast]);
    expect(geodes.strike({ left: mine.x - 80, right: mine.x - 30, top: FLOOR - 70, bottom: FLOOR - 30 })).toBe(false); // it's done
    // A round, at another.
    const bullet = { active: true, x: X(20), y: FLOOR - 40 };
    stand(X(15), 3000, [bullet]);
    expect([spent.length, blasts.length, hurts]).toEqual([1, 2, 0]);
    // Standing by a third.
    stand(X(12), 3000);
    expect(hurts).toBe(1);
    expect(geodes.pieces.list).toEqual([]);
    expect(alive.size).toBe(before - 1); // the wall's gone, and every piece
    expect(wallBox(wall).left).toBe(wall.col * TILE);
  });
});
