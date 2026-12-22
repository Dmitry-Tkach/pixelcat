import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { TRAPS } from '../src/data/adventure/traps.js';
import { adventurePath } from '../src/data/adventure/index.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { flowerAt, flowerBite, flowerFacing, flowerPeriod, flowerStand } from '../src/systems/adventure/flowerLogic.js';
import { trapProblems } from '../src/systems/adventure/trapLogic.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';

const r = TRAPS.wood.flower;

describe('the angry flower', () => {
  it('is closed and safe, then shakes, then bites, then closes, round and round', () => {
    expect(flowerAt(0, r)).toMatchObject({ phase: 'closed', solid: true, bites: false });
    expect(flowerAt(r.closedMs + 1, r)).toMatchObject({ phase: 'warn', solid: true, bites: false, shakes: true });
    expect(flowerAt(r.closedMs + r.warnMs + 1, r)).toMatchObject({ phase: 'open', solid: false, bites: true });
    expect(flowerAt(r.closedMs + r.warnMs + r.openMs + 1, r)).toMatchObject({ phase: 'closing', solid: true, bites: false });
    expect(flowerAt(flowerPeriod(r) + 1, r).phase).toBe('closed');
    expect(flowerAt(-1, r).phase).toBe('closing'); // a time before its start wraps round
  });

  it('breathes through the bud frames while closed, and bites with the mouth frames', () => {
    const breathing = new Set();
    for (let t = 0; t < r.closedMs; t += 50) breathing.add(flowerAt(t, r).frame);
    expect([...breathing].sort()).toEqual([0, 1, 2, 3]);
    const biting = new Set();
    for (let t = 0; t < r.openMs; t += 20) biting.add(flowerAt(r.closedMs + r.warnMs + t, r).frame);
    expect([...biting].sort()).toEqual([5, 6, 7]);
    expect(flowerAt(r.closedMs, r).frame).toBe(4);
  });

  it('gives a fair warning, long enough to jump off', () => {
    expect(r.warnMs).toBeGreaterThanOrEqual(500);
  });

  it('turns toward the cat', () => {
    expect(flowerFacing(100, 200)).toBe(-1);
    expect(flowerFacing(300, 200)).toBe(1);
  });

  it('has its bud top where the cat stands, and it rises and falls as it breathes', () => {
    const tops = [0, 1, 2, 3].map((f) => flowerStand(500, 1000, f, r).top);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0);
    for (const top of tops) expect(1000 - top).toBeGreaterThan(100); // about as tall as Pix
    const stand = flowerStand(500, 1000, 0, r);
    expect(stand.left).toBeLessThan(500);
    expect(stand.right).toBeGreaterThan(500);
  });

  it('bites in front of its head, on the side it faces, not down at its leaves', () => {
    const right = flowerBite(500, 1000, 6, 1, r);
    const left = flowerBite(500, 1000, 6, -1, r);
    expect(right.right).toBeGreaterThan(500 + r.size.w / 3);
    expect(left.left).toBeLessThan(500 - r.size.w / 3);
    expect(right.left + left.right).toBeCloseTo(1000); // mirrored round its middle
    expect(right.bottom).toBe(1000 - r.biteBottom);
    expect(right.top).toBe(1000 - r.tops[6]);
    expect(r.biteBottom).toBeGreaterThan(30); // the leaves don't bite
  });

  it('has its 8 frames prepared, all one size, and the tops the cutting tool measured', async () => {
    expect(r.frames).toHaveLength(8);
    expect(r.tops).toHaveLength(8);
    for (const frame of r.frames) {
      const file = `public/${adventurePath('wood', frame)}`;
      expect(existsSync(file), frame).toBe(true);
      const { width, height } = await sharp(file).metadata();
      expect({ w: width, h: height }).toEqual(r.size);
    }
  });

  it('must stand on the ground', () => {
    const floating = mapBuilder(20, 10).ground(0, 19, 9).trap('flower', 5, 4).traps();
    const standing = mapBuilder(20, 10).ground(0, 19, 9).trap('flower', 5, 8).traps();
    const level = (traps) => ({ world: 'wood', map: mapBuilder(20, 10).ground(0, 19, 9).rows(), traps });
    expect(trapProblems(level(floating), readAdventureMap(level(floating).map)).join()).toMatch(/isn't standing on anything/);
    expect(trapProblems(level(standing), readAdventureMap(level(standing).map))).toEqual([]);
  });
});

describe("the angry flower's test level", () => {
  it('has its flowers placed sensibly', async () => {
    const { FLOWER_TEST } = await import('../src/data/adventure/flowerTest.js');
    expect(FLOWER_TEST.traps.filter((t) => t.kind === 'flower')).toHaveLength(6);
    expect(trapProblems(FLOWER_TEST, readAdventureMap(FLOWER_TEST.map))).toEqual([]);
  });
});
