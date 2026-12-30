import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import PhaserMath from '../node_modules/phaser/src/math/index.js';
import { MOVEMENT } from '../src/config/gameConfig.js';
import { RESONANCE, RESONANCE_ART, resonanceKey, resonancePictures } from '../src/data/adventure/resonance.js';
import { RESONANCE_TEST as LEVEL } from '../src/data/adventure/resonanceTest.js';
import { SOUNDS } from '../src/data/sounds.js';
import { Resonator, byResonators, resonanceProblems, waveEnd } from '../src/systems/adventure/resonanceLogic.js';
import { TILE, checkAdventureLevel } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

vi.mock('phaser', () => ({ default: { Math: PhaserMath, BlendModes: { ADD: 1 } } }));

// The resonance crystal (data/adventure/resonance.js) and its test level (resonanceTest.js).
const FRAME = 1000 / 60;
const FLAT = ['.'.repeat(60), '.'.repeat(60), '#'.repeat(60)];
const ringing = (def = {}) => new Resonator({ col: 30, row: 1, ...def }, FLAT);
const touches = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Pix stands `away` px to the right of a crystal, and jumps when a wave's front is `ahead` px from him, twice if `twice`, the second
// time at the top of the first. How many frames of its first ring's waves touch him.
function jumped(def, ahead, twice = false) {
  const crystal = ringing(def), x = crystal.x + 420, { GRAVITY, JUMP_VELOCITY, AIR_JUMP_VELOCITY } = MOVEMENT;
  let up = 0, v = 0, jumps = 0, hits = 0;
  for (let t = 0; t < 4600; t += FRAME) {
    crystal.update(FRAME);
    const first = crystal.waves.find((w) => w.dir > 0);
    if (jumps === 0 && first && x - 25 - first.x <= ahead) { v = -JUMP_VELOCITY; jumps = 1; }
    if (twice && jumps === 1 && v <= 0 && up > 0) { v = -AIR_JUMP_VELOCITY; jumps = 2; }
    if (up > 0 || v > 0) { up = Math.max(0, up + (v * FRAME) / 1000); v = up > 0 ? v - (GRAVITY * FRAME) / 1000 : 0; }
    const him = { left: x - 25, right: x + 25, top: crystal.floor - up - 90, bottom: crystal.floor - up };
    hits += crystal.waves.filter((w) => { const box = crystal.hurtBox(w); return box && touches(box, him); }).length;
  }
  return hits;
}

describe('a resonance crystal', () => {
  it('fills, rings, and is quiet again, over and over', () => {
    const crystal = ringing(), seen = [], events = [];
    for (let t = 0; t < RESONANCE.periodMs * 2 + 100; t += FRAME) {
      events.push(...crystal.update(FRAME));
      if (seen.at(-1) !== crystal.state) seen.push(crystal.state);
    }
    expect(seen).toEqual(['quiet', 'filling', 'ringing', 'quiet', 'filling', 'ringing']);
    expect(events).toEqual([{ fills: true }, { rings: true }, { fills: true }, { rings: true }]);
  });

  it('sends a wave each way, which fades out at the end of its floor', () => {
    const crystal = ringing();
    let most = 0, furthest = 0;
    for (let t = 0; t < 12000; t += FRAME) {
      crystal.update(FRAME);
      most = Math.max(most, crystal.waves.length);
      for (const w of crystal.waves) furthest = Math.max(furthest, Math.abs(w.x - crystal.x));
    }
    expect(most).toBeLessThanOrEqual(4);
    expect(furthest).toBeLessThanOrEqual((RESONANCE.wave.cells + 1) * TILE);
    expect(furthest).toBeGreaterThan(8 * TILE);
  });

  it('stops its waves at a wall and at an edge', () => {
    const map = ['..........', '..#.......', '#######...'];
    expect(waveEnd(map, { col: 5, row: 1 }, -1)).toBe(3 * TILE);
    expect(waveEnd(map, { col: 5, row: 1 }, 1)).toBe(7 * TILE);
  });

  it('is safe right beside the crystal, and hurts one who stands in the way', () => {
    const crystal = ringing(), at = (x) => ({ left: x - 25, right: x + 25, top: crystal.floor - 90, bottom: crystal.floor });
    const hits = [0, 0];
    for (let t = 0; t < 6000; t += FRAME) {
      crystal.update(FRAME);
      for (const w of crystal.waves) { const box = crystal.hurtBox(w); if (box) [crystal.x, crystal.x + 400].forEach((x, i) => { if (touches(box, at(x))) hits[i] += 1; }); }
    }
    expect(hits[0]).toBe(0);
    expect(hits[1]).toBeGreaterThan(0);
  });

  it('is cleared by one jump, with a wide time to press it in; two close waves by a double jump', () => {
    for (const ahead of [30, 60, 90]) expect(jumped({}, ahead), `${ahead} px ahead`).toBe(0);
    expect(jumped({}, -1000)).toBeGreaterThan(0);
    for (const ahead of [30, 50]) expect(jumped({ rings: 2 }, ahead, true), `${ahead} px ahead`).toBe(0);
    expect(RESONANCE.wave.speed).toBeLessThan(LEVEL.cat.speed); // he can run from it, too
  });
});

describe('the test level', () => {
  it('passes the level checks, its crystals on floors their waves can run on', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    expect(resonanceProblems(LEVEL)).toEqual([]);
    expect(resonanceProblems({ map: LEVEL.map, resonators: [{ col: 5, row: 5 }, { col: 30, row: 13, periodMs: 900 }] })).toHaveLength(2);
  });

  it('can be finished, every coin and all, with no blind drops', () => {
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
  });

  it('starts him, and lets him out, clear of every wave, and grows nothing on a crystal', () => {
    for (const [col, row] of [[3, 13], [102, 7]]) {
      for (const def of LEVEL.resonators.filter((r) => r.row === row)) {
        const x = (col + 0.5) * TILE, dir = Math.sign(col - def.col), crystal = new Resonator(def, LEVEL.map);
        const reach = Math.abs(crystal.ends[dir] - crystal.x) - RESONANCE.wave.fadePx / 2;
        if (col === 3) expect(Math.abs(x - crystal.x) - 25, `crystal ${def.col}`).toBeGreaterThan(reach);
      }
    }
    expect(byResonators(LEVEL.resonators, 18, 13)).toBe(true);
    expect(byResonators(LEVEL.resonators, 20, 13)).toBe(false);
  });
});

describe('the crystals as they are shown', () => {
  it('has every picture, at its size, and its sounds', async () => {
    for (const name of resonancePictures()) {
      expect(existsSync(`public/${RESONANCE_ART.path}/${name}.png`), name).toBe(true);
      const { width, height } = await sharp(`public/${RESONANCE_ART.path}/${name}.png`).metadata();
      expect({ w: width, h: height }, name).toEqual(name.startsWith('wave') ? RESONANCE_ART.wave : RESONANCE_ART.crystal);
    }
    for (const name of ['resonanceFill', 'resonanceRing']) expect(SOUNDS[name], name).toBeTruthy();
  });

  it('shows the waves with a few pictures used again, and hurts him in their way', async () => {
    const { AdventureResonance } = await import('../src/systems/adventure/AdventureResonance.js');
    const known = new Set([...resonancePictures().map(resonanceKey), 'fx-dot']), heard = new Set();
    let made = 0, hurts = 0;
    const image = (x, y, key) => {
      expect(known, key).toContain(key);
      made += 1;
      const o = { x, y };
      for (const k of ['setOrigin', 'setDepth', 'setScale', 'setTint', 'setBlendMode', 'setAlpha', 'setVisible', 'setFlipX', 'setPosition', 'setX']) o[k] = () => o;
      o.setTexture = (k) => { if (!known.has(k)) throw new Error(`no picture ${k}`); return o; };
      return o;
    };
    const scene = { level: LEVEL, add: { image }, effects: { dust() {} }, audio: { playSfx: (name, volume) => { heard.add(name); expect(volume).toBeGreaterThan(0); expect(volume).toBeLessThanOrEqual(1); } } };
    const crystals = new AdventureResonance(scene, LEVEL.resonators, { hurt: () => { hurts += 1; } });
    const stand = (col, ms) => { const x = (col + 0.5) * TILE, floor = 14 * TILE; for (let t = 0; t < ms; t += FRAME) crystals.update(FRAME, { body: { left: x - 25, right: x + 25, top: floor - 90, bottom: floor, center: { x } } }); };
    stand(3, 8000);
    expect(hurts).toBe(0);
    stand(22, 8000);
    expect(hurts).toBeGreaterThan(0);
    expect([...heard].sort()).toEqual(['resonanceFill', 'resonanceRing']);
    const before = made;
    stand(22, 20000);
    expect(made).toBe(before);
  });
});
