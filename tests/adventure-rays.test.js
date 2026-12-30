import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { RAY, RAY_ART, RAY_DOOR, RAY_LIFT, RAY_GLASS, RAY_LIFT_WIDTH, rayOrigin } from '../src/data/adventure/rays.js';
import { RAYS_TEST } from '../src/data/adventure/raysTest.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { CLAW, clawArea, overlaps } from '../src/systems/adventure/clawSwipe.js';
import { RayPuzzle, newLift, playRays, rayClawable, rayProblems, raySolutions, stepLift, stopsRay, traceLight } from '../src/systems/adventure/rayTrack.js';
import { tourPlan } from '../src/systems/adventure/sidiPlan.js';
import { GAME } from '../src/config/gameConfig.js';
import { checkAdventureLevel, TILE } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

// A plain puzzle, with no lifts: four crystals, one after another, a rock in the first light's way.
const SIMPLE = (() => {
  const level = mapBuilder(48, 16).ground(0, 47, 13).fill(15, 16, 11, 12).island(17, 20, 9).island(23, 26, 9)
    .fill(38, 39, 0, 9).put(3, 12, '@').put(44, 12, 'E');
  return {
    world: 'caves', map: level.rows(), hiddenTiles: [11, 12].map((row) => ({ cols: [15, 16], row })),
    rays: [{
      lamp: { col: 7, row: 11, aim: 'right' },
      crystals: [
        { col: 13, row: 11, aims: ['right', 'upRight'] }, { col: 17, row: 7, aims: ['upRight', 'downRight', 'right'] },
        { col: 25, row: 7, aims: ['right', 'downRight'] }, { col: 29, row: 11, aims: ['up', 'upRight', 'right'] },
      ],
      lock: { col: 35, row: 11 }, door: { cols: [38, 39], rows: [10, 12] }, blocks: [{ col: 15, row: 11 }],
    }],
  };
})();
const [PUZZLE] = SIMPLE.rays;
const { map } = SIMPLE;
const [SOLUTION] = raySolutions(PUZZLE, map);
const starts = PUZZLE.crystals.map((k) => k.start ?? 0);
const trace = (at) => traceLight(PUZZLE, at, stopsRay(map), { cols: map[0].length, rows: map.length });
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
    expect(start.map((p) => p.crystal)).toEqual([0, undefined]);
    expect(start.at(-1).job).toBe(undefined);
    expect(start.at(-1).b).toEqual({ x: 15, y: 11.5 }); // the rock's near side
    expect(trace(SOLUTION).map((p) => p.crystal)).toEqual([0, 1, 2, 3, undefined]);
    expect(trace(SOLUTION).at(-1).job).toEqual({ kind: 'lock', i: 0 });
  });

  it('stops in a crystal that is turning, and ends if it comes round to one it has been through', () => {
    expect(trace([null, 0, 0, 0]).map((p) => p.crystal)).toEqual([0]);
    const loop = { lamp: { col: 0, row: 1, aim: 'right' }, crystals: [{ col: 2, row: 1, aims: ['right'] }, { col: 5, row: 1, aims: ['left'] }], lock: { col: 9, row: 9 }, door: { cols: [9, 9], rows: [0, 0] } };
    expect(traceLight(loop, [0, 0], () => false, { cols: 10, rows: 10 }).map((p) => p.crystal)).toEqual([0, 1, 0]);
  });

  it('keeps the light that is the same after a crystal turns', () => {
    const puzzle = made();
    puzzle.crystals.forEach((k, i) => { k.at = SOLUTION[i]; });
    puzzle.retrace();
    run(puzzle, 600); // on its way along the track, past the second crystal
    const before = [...puzzle.run];
    expect([...puzzle.lit]).toEqual([0, 1, 2]);
    puzzle.hit(2);
    expect(puzzle.run).toEqual(before.slice(0, 3)); // as far as the crystal that turns, still lit
    puzzle.hit(0);
    expect(puzzle.run).toEqual(before.slice(0, 1));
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

describe('a plain ray puzzle', () => {
  it('has one way to solve it, and its door is the only way to the portal', () => {
    expect(raySolutions(PUZZLE, map)).toHaveLength(1);
    const routes = adventureRoutes(SIMPLE);
    expect(routes.portal).toBe(true);
    // With its third crystal's island out of reach, the door stays shut.
    expect(adventureRoutes(SIMPLE, { closed: [{ cols: [23, 26], rows: [5, 8] }] }).portal).toBe(false);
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

  it('tells a lift that runs into something, and glass in the rock', () => {
    const [def] = RAYS_TEST.rays;
    const told = (change) => rayProblems({ ...RAYS_TEST, rays: [{ ...def, ...change }] }).join('\n');
    expect(told({})).toBe('');
    expect(told({ lifts: [{ ...def.lifts[0], up: 12 }, def.lifts[1]] })).toMatch(/lift 1 runs into something/);
    expect(told({ lifts: [{ ...def.lifts[0], width: 3 }, def.lifts[1]] })).toMatch(/2 cells wide/);
    expect(told({ glass: [{ cols: [23, 23], rows: [0, 4] }] })).toMatch(/glass must be in empty cells/);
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

describe('a lift worked by the light', () => {
  const run = (lift, on, ms) => { let moves = false; for (let t = 0; t < ms; t += 16) moves = stepLift(lift, on, 16); return moves; };

  it('goes up only lit and ridden, and goes back down to wait for him', () => {
    const lift = newLift();
    run(lift, { lit: true, ridden: false }, 2000);
    expect(lift.to).toBe(0);
    expect(run(lift, { lit: true, ridden: true }, RAY_LIFT.boardMs - 32)).toBe(false);
    expect(run(lift, { lit: true, ridden: true }, 64)).toBe(true);
    expect(lift.to).toBe(1);
    expect(run(lift, { lit: true, ridden: false }, RAY_LIFT.backMs - 32)).toBe(false); // off it: it waits a little
    expect(run(lift, { lit: true, ridden: false }, 64)).toBe(true);
    expect(lift.to).toBe(0);
    run(lift, { lit: false, ridden: true }, 2000);
    expect(lift.to).toBe(0);
  });

  it('is powered once the light has run to its socket, and not while a crystal turns', () => {
    const [def] = RAYS_TEST.rays;
    const puzzle = new RayPuzzle(def, RAYS_TEST.map, TILE);
    puzzle.hit(0); // up to upRight
    for (let t = 0; t < 600; t += 16) puzzle.update(16);
    puzzle.hit(0); // to the right: lift 1's socket
    expect([...puzzle.lifting]).toEqual([]);
    for (let t = 0; t < 1500; t += 16) puzzle.update(16);
    expect([...puzzle.lifting]).toEqual([0]);
    puzzle.hit(0);
    expect([...puzzle.lifting]).toEqual([]);
  });
});

describe("the ray puzzle's test level: one light, two lifts and a door", () => {
  const [def] = RAYS_TEST.rays;
  // What he can claw, as the route checker finds it: with no lift, or with one working.
  const claws = (lift) => rayClawable(def, adventureRoutes(
    { ...RAYS_TEST, rays: [], movers: lift === null ? [] : [def.lifts[lift]] }, { closed: [...def.glass, def.door] }).reached);

  it('has no mistakes, and everything in it can be reached', () => {
    expect(checkAdventureLevel(RAYS_TEST)).toEqual([]);
    const routes = adventureRoutes(RAYS_TEST);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
  });

  it('has a crystal door at each end, no gate or portal: he starts in one, and ends in the other, rock behind it', () => {
    expect(RAYS_TEST.crystalDoors).toBe(true);
    const at = (letter) => { const row = RAYS_TEST.map.findIndex((r) => r.includes(letter)); return { col: RAYS_TEST.map[row].indexOf(letter), row }; };
    expect(def.entry.cols).toContain(at('@').col);
    expect(at('E')).toEqual({ col: def.door.cols[1], row: def.door.rows[1] });
    for (let row = def.door.rows[0]; row <= def.door.rows[1]; row++) expect(RAYS_TEST.map[row][def.door.cols[1] + 1]).toBe('#');
    // With the last door shut, there's no way to it.
    expect(adventureRoutes({ ...RAYS_TEST, rays: [] }, { closed: [...def.glass, def.door] }).portal).toBe(false);
  });

  it('has Sidi show the near crystal and its lift, briefly, flying clear of the glass and the rock', () => {
    const [tour] = RAYS_TEST.sidi.tours;
    const start = { x: (tour.when.cols[0] + 0.5) * TILE, y: (tour.when.rows[0] - 1) * TILE };
    const { legs, done } = tourPlan(tour, start, TILE);
    const marked = tour.stops.flatMap((stop) => stop.mark);
    for (const { col, row } of [def.crystals[1], def.lifts[0].socket]) expect(marked).toContainEqual({ col, row });
    expect(done).toBeLessThan(3500); // short: he waits meanwhile
    expect(legs.at(-1).thereMs + tour.stops.at(-1).ms).toBe(done);
    let from = start;
    for (const to of legs.flatMap((leg) => leg.points)) {
      for (let i = 0; i <= 40; i++) {
        const col = Math.floor((from.x + ((to.x - from.x) * i) / 40) / TILE), row = Math.floor((from.y + ((to.y - from.y) * i) / 40) / TILE);
        expect(RAYS_TEST.map[row][col], `${col},${row}`).not.toBe('#');
        for (const { cols, rows } of def.glass) expect(col >= cols[0] && col <= cols[1] && row >= rows[0] && row <= rows[1], `${col},${row}`).toBe(false);
      }
      from = to;
    }
  });

  it('keeps the high crystals and the floor in the camera\'s view, wherever he is', () => {
    const [{ cols, rows, middleRow }] = RAYS_TEST.camera.zones;
    const half = GAME.HEIGHT / TILE / 2;
    for (const { col, row } of def.crystals) {
      expect(row).toBeGreaterThan(middleRow - half);
      expect(row + 1).toBeLessThan(middleRow + half);
      expect(col >= cols[0] && col <= cols[1] && row + 1 >= rows[0] && row + 1 <= rows[1]).toBe(true);
    }
    expect(def.lifts[0].row).toBeLessThan(middleRow + half);
  });

  it('puts each high crystal in reach of its own lift only', () => {
    expect([null, 0, 1].map((lift) => [...claws(lift)])).toEqual([[0], [0, 1], [0, 2]]);
    expect(playRays(def, RAYS_TEST.map, () => claws(null)).solved).toBe(false); // from the floor alone
  });

  it('is solved by three rides, in order, with no shorter way and no way to be stuck', () => {
    const { solved, steps, stuck } = playRays(def, RAYS_TEST.map, claws);
    expect(solved).toBe(true);
    expect(stuck).toBe(false);
    expect(steps.filter((s) => 'ride' in s).map((s) => s.ride)).toEqual([0, 1, 0]);
    expect(steps.filter((s) => 'hit' in s).length).toBe(12);
    // With either lift broken, it can't be done.
    for (const broken of [0, 1]) expect(playRays(def, RAYS_TEST.map, (lift) => claws(lift === broken ? null : lift)).solved).toBe(false);
  });

  it('has its glass drawn at its size, and see-through, meeting itself where it repeats', async () => {
    for (const [name, { w, h }] of Object.entries(RAY_GLASS.art)) {
      const { width, height } = await sharp(`public/${RAY_ART.path}/${name}.png`).metadata();
      expect([width, height], name).toEqual([w, h]);
    }
    const { data, info: { width, height } } = await sharp(`public/${RAY_ART.path}/glass.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let x = 0; x < width; x++) for (let c = 0; c < 4; c++) expect(Math.abs(data[x * 4 + c] - data[((height - 1) * width + x) * 4 + c])).toBeLessThan(12);
    for (let y = 0; y < height; y++) expect(data[(y * width + width / 2) * 4 + 3]).toBeLessThan(160);
  });

  it('has lifts as wide as their cells, the same size asleep and awake, and cups that hold their crystal in the light', () => {
    const { lift, 'lift-on': liftOn, socket, 'socket-on': socketOn } = RAY_ART.parts;
    expect(Math.round(lift.box[2] * lift.scale)).toBe(RAY_LIFT_WIDTH * TILE);
    expect([liftOn.box.slice(2), liftOn.scale]).toEqual([lift.box.slice(2), lift.scale]);
    for (const { box: [, top], pivot, scale } of [socket, socketOn]) {
      const light = pivot[1] - (1.5 * TILE) / scale; // the light's middle, on the sheet
      expect(light).toBeGreaterThan(top + 60); // well inside the crystal, which is about 200 tall
      expect(light).toBeLessThan(top + 140);
    }
  });
});
