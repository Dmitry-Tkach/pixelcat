import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { RAY, RAY_ART, RAY_DOOR, rayOrigin } from '../src/data/adventure/rays.js';
import { RAYS_TEST } from '../src/data/adventure/raysTest.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { CLAW, clawArea, overlaps } from '../src/systems/adventure/clawSwipe.js';
import { RayPuzzle, rayProblems, raySolutions, sharedLength, stopsRay, traceRay } from '../src/systems/adventure/rayTrack.js';
import { checkAdventureLevel, TILE } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

const [PUZZLE] = RAYS_TEST.rays;
const { map } = RAYS_TEST;
const [SOLUTION] = raySolutions(PUZZLE, map);
const starts = PUZZLE.crystals.map((k) => k.start ?? 0);
const trace = (at) => traceRay(PUZZLE, at, stopsRay(map), { cols: map[0].length, rows: map.length });
const made = () => new RayPuzzle(PUZZLE, map, TILE);
const run = (puzzle, ms) => {
  const all = { lit: [], solved: 0 };
  for (let t = 0; t < ms; t += 16) {
    const { lit, solved } = puzzle.update(16);
    all.lit.push(...lit);
    all.solved += solved ? 1 : 0;
  }
  return all;
};
// Turns every crystal to where it solves the puzzle, one hit at a time.
const solve = (puzzle) => SOLUTION.forEach((want, i) => {
  while (puzzle.crystals[i].at !== want) { expect(puzzle.hit(i)).toBe(true); run(puzzle, RAY.turnMs + 16); }
});

describe('the ray of light', () => {
  it('leaves each crystal by its tip, and stops at what is in its way', () => {
    const start = trace(starts);
    expect(start.end).toBe('wall');
    expect(start.points.filter((p) => p.crystal !== undefined).map((p) => p.crystal)).toEqual([0]);
    expect(start.points.at(-1)).toEqual({ x: 15, y: 11.5 }); // the rock's near side
    expect(trace(SOLUTION).points.map((p) => p.crystal)).toEqual([undefined, 0, 1, 2, 3, undefined]);
  });

  it('stops in a crystal that is turning, and ends if it comes round to one it has been through', () => {
    expect(trace([null, 0, 0, 0])).toMatchObject({ end: 'crystal' });
    const loop = { lamp: { col: 0, row: 1, aim: 'right' }, crystals: [{ col: 2, row: 1, aims: ['right'] }, { col: 5, row: 1, aims: ['left'] }], lock: { col: 9, row: 9 }, door: { cols: [9, 9], rows: [0, 0] } };
    const { points, end } = traceRay(loop, [0, 0], () => false, { cols: 10, rows: 10 });
    expect(end).toBe('crystal');
    expect(points.map((p) => p.crystal)).toEqual([undefined, 0, 1, 0]);
  });

  it('keeps the light that is the same after a crystal turns', () => {
    const right = trace(SOLUTION).points;
    const wrongLast = trace([...SOLUTION.slice(0, 3), 0]).points;
    expect(sharedLength(right, wrongLast)).toBeCloseTo(6 + 4 * Math.SQRT2 + 8 + 4 * Math.SQRT2);
  });
});

describe('a ray puzzle as it is played', () => {
  it('runs its light along, turns with each claw, and is solved once, for good', () => {
    const puzzle = made();
    expect(run(puzzle, 1000).lit).toEqual([0]);
    solve(puzzle);
    expect(run(puzzle, 3000).solved).toBe(1);
    expect(puzzle.hit(0)).toBe(false);
    expect(run(puzzle, 500).solved).toBe(0);
    expect(puzzle.solved).toBe(true);
  });

  it('is not solved before the light has run all the way', () => {
    const puzzle = made();
    puzzle.crystals.forEach((k, i) => { k.at = SOLUTION[i]; });
    puzzle.retrace();
    expect(run(puzzle, 100).solved).toBe(0);
    expect(run(puzzle, 3000)).toMatchObject({ lit: [0, 1, 2, 3], solved: 1 });
  });

  it('turns once for a whole burst of rounds, and once for every claw', () => {
    const puzzle = made();
    let turns = 0;
    for (let i = 0; i < 12; i++) { turns += puzzle.hit(1, { round: true }) ? 1 : 0; run(puzzle, 96); }
    expect(turns).toBe(1);
    run(puzzle, RAY.quietMs + 16);
    expect(puzzle.hit(1, { round: true })).toBe(true);
    expect(CLAW.cooldownMs).toBeGreaterThan(RAY.turnMs);
  });

  it('puts a crystal within his claws as he stands beside it', () => {
    const { col, row } = PUZZLE.crystals[0];
    const feet = (row + 2) * TILE, x = col * TILE + TILE / 2;
    const at = { left: x - RAY.hit, right: x + RAY.hit, top: row * TILE + TILE / 2 - RAY.hit, bottom: row * TILE + TILE / 2 + RAY.hit };
    const body = { left: x - TILE - 20, right: x - TILE + 20, top: feet - 80, bottom: feet };
    expect(overlaps(clawArea(body, 1), at)).toBe(true);
  });
});

describe("the ray puzzle's test level", () => {
  it('has no mistakes, one way to solve it, and its door is the only way to the portal', () => {
    expect(checkAdventureLevel(RAYS_TEST)).toEqual([]);
    expect(raySolutions(PUZZLE, map)).toHaveLength(1);
    const routes = adventureRoutes(RAYS_TEST);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    // With its third crystal's island out of reach, the door stays shut.
    expect(adventureRoutes(RAYS_TEST, { closed: [{ cols: [23, 26], rows: [5, 8] }] }).portal).toBe(false);
  });

  it('every wrong puzzle is told', () => {
    const build = () => mapBuilder(20, 12).ground(0, 19, 10).fill(16, 17, 0, 6).put(1, 9, '@').put(18, 9, 'E');
    const puzzle = { lamp: { col: 3, row: 8, aim: 'right' }, crystals: [{ col: 7, row: 8, aims: ['up', 'right'] }], lock: { col: 13, row: 8 }, door: { cols: [16, 17], rows: [7, 9] } };
    const told = (change) => rayProblems({ map: build().rows(), rays: [{ ...puzzle, ...change }] }).join('\n');
    expect(told({})).toBe('');
    expect(told({ crystals: [{ col: 7, row: 8, aims: ['up', 'left'] }] })).toMatch(/can't be solved/);
    expect(told({ crystals: [{ col: 7, row: 8, aims: ['right', 'up'] }] })).toMatch(/solved from the start/);
    expect(told({ crystals: [{ col: 7, row: 6, aims: ['up', 'right'] }] })).toMatch(/floor 2 rows under/);
    expect(told({ crystals: [{ col: 7, row: 8, aims: ['sideways', 'right'] }] })).toMatch(/unknown aim/);
    expect(told({ door: { cols: [15, 16], rows: [7, 9] } })).toMatch(/ground over it/);
    expect(told({ door: { cols: [16, 16], rows: [7, 9] } })).toMatch(/2 cells wide and 3 high/);
    expect(told({ blocks: [{ col: 9, row: 8 }] })).toMatch(/on hidden ground/);
  });

  it('has every picture, cut at the size it is shown, never bigger than drawn', async () => {
    for (const [name, { box: [, , w, h], scale }] of Object.entries(RAY_ART.parts)) {
      const { width, height } = await sharp(`public/${RAY_ART.path}/${name}.png`).metadata();
      expect([width, height], name).toEqual([Math.round(w * scale), Math.round(h * scale)]);
      expect(scale).toBeLessThanOrEqual(1);
      for (const share of rayOrigin(name)) { expect(share).toBeGreaterThanOrEqual(0); expect(share).toBeLessThanOrEqual(1); }
    }
    // The slab fills its cells.
    const { box, scale } = RAY_ART.parts.door;
    expect(box[3] * scale).toBeGreaterThanOrEqual(RAY_DOOR.rows * TILE);
  });
});
