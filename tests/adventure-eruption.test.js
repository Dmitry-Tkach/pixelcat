import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import PhaserMath from '../node_modules/phaser/src/math/index.js';
import { ERUPTION, ERUPTION_ART, SOIL_ROWS, eruptionKey, eruptionPictures } from '../src/data/adventure/eruption.js';
import { ERUPTION_TEST as LEVEL } from '../src/data/adventure/eruptionTest.js';
import { ADVENTURE_EFFECTS } from '../src/data/adventure/recordings.js';
import { SOUNDS } from '../src/data/sounds.js';
import { EruptionRow, eruptionProblems, hurtBox, isOut, onEruption, patchAt, patchMs, throwsHim } from '../src/systems/adventure/eruptionLogic.js';
import { TILE, checkAdventureLevel } from '../src/systems/adventureMap.js';
import { adventureRoutes, flatCrystalReach } from '../src/systems/adventureRoutes.js';

vi.mock('phaser', () => ({ default: { Math: PhaserMath, BlendModes: { ADD: 1 } } }));

// The crystal eruption (data/adventure/eruption.js) and its test level (eruptionTest.js).
const FRAME = 1000 / 60;
const RUN = LEVEL.cat.speed;
const wave = LEVEL.eruptions.find((e) => e.wave);
const X0 = (col) => (col + 0.5) * TILE;

describe('a patch of crystals', () => {
  it('glows first, comes up, stands, cracks and is gone', () => {
    const seen = [];
    for (let t = -10; t < patchMs(ERUPTION) + 50; t += 5) {
      const { state, out } = patchAt(t, ERUPTION);
      if (seen.at(-1) !== state) seen.push(state);
      expect(out > 0).toBe(isOut({ state }) && !(state === 'rise' && out === 0));
    }
    expect(seen).toEqual(['calm', 'warn', 'rise', 'up', 'cracked', 'calm']);
    expect(ERUPTION.warnMs).toBeGreaterThanOrEqual(600); // time to see it and move
  });

  it('hurts only when it is sharp and out of the floor', () => {
    const at = (kind, state) => hurtBox({ col: 5, kind, state, out: 1 }, 9, ERUPTION);
    expect(at('sharp', 'up')).toMatchObject({ bottom: 10 * TILE });
    for (const [kind, state] of [['sharp', 'warn'], ['sharp', 'calm'], ['flat', 'up']]) expect(at(kind, state)).toBe(null);
  });

  it('throws him, when flat, as it comes up under him or as he lands on it, but not as he walks by', () => {
    const floor = 10 * TILE, top = floor - ERUPTION.flat.tall;
    const thrown = (state, out, him) => throwsHim({ col: 5, kind: 'flat', state, out }, 9, ERUPTION, { x: X0(5), prevBottom: floor, bottom: floor, vy: 0, ...him });
    expect(thrown('rise', 0.4, {})).toBe(true);
    expect(thrown('up', 1, { prevBottom: top - 5, bottom: top + 6, vy: 300 })).toBe(true);
    expect(thrown('up', 1, {})).toBe(false);
    expect(thrown('warn', 0, {})).toBe(false);
    expect(thrown('rise', 0.4, { x: X0(5) + 100 })).toBe(false);
  });

  it('leaves no safe place between two sharp ones two columns apart', () => {
    expect(2 * TILE - 2 * ERUPTION.sharp.half).toBeLessThan(50); // about as wide as he is
  });
});

describe("the wave", () => {
  // He walks into it, and on `lateMs` after its first glow he runs, to stand on the flat crystal. What happens to him.
  const play = (lateMs) => {
    const row = new EruptionRow(wave, ERUPTION), end = X0(wave.patches.at(-1).col);
    let x = X0(wave.wave.cols[0] + 1), hits = 0, thrown = false;
    for (let t = 0; t < 12000 && !thrown; t += FRAME) {
      row.update(FRAME, { col: Math.floor(x / TILE), row: wave.row });
      if (t > lateMs) x = Math.min(end, x + (RUN * FRAME) / 1000);
      const floor = (wave.row + 1) * TILE;
      for (const patch of row.patches) {
        const box = hurtBox(patch, wave.row, ERUPTION);
        if (box && x + 25 > box.left && x - 25 < box.right) hits += 1;
        thrown ||= throwsHim(patch, wave.row, ERUPTION, { x, prevBottom: floor, bottom: floor, vy: 0 });
      }
    }
    return { hits, thrown };
  };

  it('waits for him, and comes again while he is there', () => {
    const row = new EruptionRow(wave, ERUPTION);
    row.update(5000, { col: 10, row: wave.row });
    expect(row.clock).toBe(null);
    row.update(FRAME, { col: wave.wave.cols[0], row: wave.row });
    expect(row.clock).toBe(0);
    let starts = 1;
    for (let t = 0, last = 0; t < 20000; t += FRAME) { row.update(FRAME, { col: 70, row: wave.row }); if (row.clock < last) starts += 1; last = row.clock; }
    expect(starts).toBeGreaterThan(2);
  });

  it('can be outrun by a player who takes a moment to see it, and the flat one throws him clear', () => {
    for (const late of [0, 300, 500]) expect(play(late), `${late} ms late`).toEqual({ hits: 0, thrown: true });
  });

  it('catches one who stands about', () => {
    expect(play(2500).hits).toBeGreaterThan(0);
  });
});

describe('the test level', () => {
  it('passes the level checks, and its eruptions stand where they can', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    expect(eruptionProblems(LEVEL, ERUPTION)).toEqual([]);
    expect(eruptionProblems({ ...LEVEL, eruptions: [{ row: 15, patches: [{ col: 0, kind: 'blue' }], beat: { periodMs: 100 } }] }, ERUPTION)).toHaveLength(3);
    expect(SOIL_ROWS * TILE).toBeGreaterThanOrEqual(ERUPTION_ART.crystal.h);
  });

  it('can be finished, with no blind drops, and only with every flat crystal', () => {
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(flatCrystalReach().up).toBeGreaterThanOrEqual(7);
    for (const without of LEVEL.eruptions.filter((e) => e.patches.some((p) => p.kind === 'flat'))) {
      const eruptions = LEVEL.eruptions.map((e) => (e === without ? { ...e, patches: e.patches.filter((p) => p.kind !== 'flat') } : e));
      expect(adventureRoutes({ ...LEVEL, eruptions }).portal).toBe(false);
    }
  });

  it('always leaves him a time to run past each beat, and floor to stand on between the pairs that take turns', () => {
    for (const { patches, beat } of LEVEL.eruptions.filter((e) => e.beat && e.patches[0].kind === 'sharp')) {
      const across = (patches.at(-1).col - patches[0].col) * TILE + 2 * ERUPTION.sharp.half + 50;
      const free = beat.periodMs - ERUPTION.riseMs - ERUPTION.upMs;
      expect(free - (across / RUN) * 1000).toBeGreaterThan(600);
    }
    const [a, b] = LEVEL.eruptions.filter((e) => e.beat?.periodMs === 3800 && e.patches.length === 2).map((e) => new EruptionRow(e, ERUPTION));
    for (let t = 0; t < 8000; t += FRAME) {
      a.update(FRAME, {}); b.update(FRAME, {});
      expect(a.patches.some(isOut) && b.patches.some(isOut)).toBe(false);
    }
  });

  it('grows nothing on a patch', () => {
    expect(onEruption(LEVEL.eruptions, 10, 15)).toBe(true);
    expect(onEruption(LEVEL.eruptions, 13, 15)).toBe(false);
  });
});

describe('the eruptions as they are shown', () => {
  it('has every picture, at its size', async () => {
    for (const name of eruptionPictures()) expect(existsSync(`public/${ERUPTION_ART.path}/${name}.png`), name).toBe(true);
    for (const name of [...ERUPTION_ART.sharp, ERUPTION_ART.flat, ERUPTION_ART.cracked]) {
      const { width, height } = await sharp(`public/${ERUPTION_ART.path}/${name}.png`).metadata();
      expect({ w: width, h: height }, name).toEqual(ERUPTION_ART.crystal);
    }
  });

  it('shows them, hurts him, throws him, and clears its pieces away', async () => {
    const { AdventureEruptions } = await import('../src/systems/adventure/AdventureEruptions.js');
    const known = new Set([...eruptionPictures().map(eruptionKey), 'fx-dot']), alive = new Set();
    const image = (x, y, key) => {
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
    const heard = new Set();
    const scene = {
      add: { image }, tweens: { add: (t) => t.onComplete() }, cameras: { main: { shake() {} } }, effects: { dust() {} },
      audio: { playSfx(name) { expect(Boolean(SOUNDS[name] ?? ADVENTURE_EFFECTS[name]), name).toBe(true); heard.add(name); } },
    };
    let hurts = 0, throws = 0;
    const eruptions = new AdventureEruptions(scene, LEVEL.eruptions, { hurt: () => { hurts += 1; }, canThrow: () => true });
    const before = alive.size, floor = 16 * TILE;
    const stand = (col, ms) => {
      const x = X0(col);
      const cat = { bounce: (v) => { expect(v).toBe(ERUPTION.flat.throwUp); throws += 1; }, body: { left: x - 25, right: x + 25, top: floor - 90, bottom: floor, center: { x }, velocity: { y: 0 } } };
      for (let t = 0; t < ms; t += FRAME) eruptions.update(FRAME, cat);
    };
    stand(13, 4000);
    expect([hurts, throws]).toEqual([0, 0]); // between them, he's safe
    stand(10, 4000);
    expect(hurts).toBeGreaterThan(0);
    hurts = 0;
    stand(29, 2700);
    expect(hurts).toBe(0);
    expect(throws).toBeGreaterThan(0);
    stand(26, 4000);
    expect(heard.size).toBe(4);
    stand(-60, 3000); // far off: nothing new flies, and what flew has gone
    expect(eruptions.pieces.list).toEqual([]);
    expect(alive.size).toBe(before);
  });
});
