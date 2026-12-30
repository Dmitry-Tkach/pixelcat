import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { CAVES_ART } from '../src/data/adventure/cavesArt.js';
import { RAY, RAY_ART, RAY_GLASS, RAY_HATCH, RAY_LIFT_WIDTH, RAY_LOOK, RAY_SPLIT } from '../src/data/adventure/rays.js';
import { RAYS_SPLIT_TEST } from '../src/data/adventure/raysSplitTest.js';
import { RayPuzzle, crystalWays, litJobs, playRays, rayClawable, rayProblems, raySolutions, stopsRay, traceLight } from '../src/systems/adventure/rayTrack.js';
import { tourPlan } from '../src/systems/adventure/sidiPlan.js';
import { GAME } from '../src/config/gameConfig.js';
import { checkAdventureLevel, TILE } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

// The split crystal, which cuts the light in two, and its test level (data/adventure/raysSplitTest.js).
const { map, rays: [def] } = RAYS_SPLIT_TEST;
const S = 0, F = 1, Q = 2, T = 3; // its crystals, as the level's notes name them
const size = { cols: map[0].length, rows: map.length };
const starts = def.crystals.map((k) => k.start ?? 0);
const jobs = (at) => { const lit = litJobs(traceLight(def, at, stopsRay(map), size)); return { lock: [...lit.lock].sort(), lift: [...lit.lift], hatch: [...lit.hatch] }; };
const aimed = (aims) => def.crystals.map(({ aims: own }, i) => (aims[i] ? own.indexOf(aims[i]) : starts[i]));
const run = (puzzle, ms) => { let solved = 0; for (let t = 0; t < ms; t += 16) solved += puzzle.update(16).solved ? 1 : 0; return solved; };
const turnTo = (puzzle, i, aim) => { while (def.crystals[i].aims[puzzle.crystals[i].at] !== aim) { puzzle.hit(i); run(puzzle, RAY.turnMs + 16); } };

describe('a split crystal', () => {
  it('sends light out of both its tips, one step to each side of the way it points', () => {
    expect(crystalWays({ split: true }, 'right')).toEqual(['upRight', 'downRight']);
    expect(crystalWays({ split: true }, 'up')).toEqual(['upLeft', 'upRight']);
    expect(crystalWays({ split: true }, 'upRight')).toEqual(['up', 'right']);
    expect(crystalWays({}, 'up')).toEqual(['up']);
  });

  it('lights two things at once', () => {
    expect(jobs(aimed({ [S]: 'up' }))).toEqual({ lock: [], lift: [0], hatch: [0] });
    expect(jobs(aimed({ [S]: 'upRight', [F]: 'upRight', [Q]: 'downRight' }))).toEqual({ lock: [], lift: [1], hatch: [1] });
  });

  it('runs its light along both ways at the same time, each as far as it has had time for', () => {
    const puzzle = new RayPuzzle(def, map, TILE);
    turnTo(puzzle, S, 'up');
    run(puzzle, 160);
    const halves = puzzle.pieces().filter(({ tip }) => tip);
    expect(halves).toHaveLength(2);
    expect(halves[0].length).toBeCloseTo(halves[1].length);
    expect(halves[0].length).toBeGreaterThan(0);
  });

  it('keeps the light that did not change as another crystal turns', () => {
    const puzzle = new RayPuzzle(def, map, TILE);
    turnTo(puzzle, S, 'upRight');
    run(puzzle, 3000);
    expect([...puzzle.working.hatch]).toEqual([1]);
    puzzle.hit(F);
    expect([...puzzle.working.hatch]).toEqual([1]); // the half that goes up the other way is as it was
  });
});

describe('a lift with a hatch', () => {
  it('takes him up only while both its lights are on', () => {
    const puzzle = new RayPuzzle(def, map, TILE);
    run(puzzle, 3000);
    expect([...puzzle.working.hatch]).toEqual([0]); // as the level starts, one half has its hatch open already
    expect([...puzzle.lifting]).toEqual([]);
    turnTo(puzzle, S, 'up');
    run(puzzle, 3000);
    expect([...puzzle.lifting]).toEqual([0]);
    puzzle.hit(S);
    expect([...puzzle.lifting]).toEqual([]);
  });

  it('is told when it is in the wrong place, or its socket has no roof', () => {
    const told = (hatch) => rayProblems({ ...RAYS_SPLIT_TEST, rays: [{ ...def, lifts: [{ ...def.lifts[0], hatch: { ...def.lifts[0].hatch, ...hatch } }, def.lifts[1]] }] }).join('\n');
    expect(told({})).toBe('');
    expect(told({ row: 9 })).toMatch(/hatch 1 must be level/);
    expect(told({ socket: { col: 24, row: 6 } })).toMatch(/hang from a roof/);
  });

  it('has its glass just fill its way, no bigger than drawn', () => {
    expect(RAY_GLASS.art.glass.h * RAY_HATCH.scale).toBe(RAY_LIFT_WIDTH * TILE);
    expect(RAY_HATCH.scale).toBeLessThanOrEqual(1);
  });
});

describe("the split crystal's test level", () => {
  const hatches = def.lifts.map(({ col, width, hatch }) => ({ cols: [col, col + width - 1], rows: [hatch.row, hatch.row] }));
  // What he can claw with no lift (null) or with one working; shut: hatches still shut, which he may stand on.
  const claws = (lift, shut = []) => rayClawable(def, adventureRoutes(
    { ...RAYS_SPLIT_TEST, rays: [], movers: lift === null ? [] : [def.lifts[lift]] }, { closed: [...def.glass, ...shut, def.door] }).reached);

  it('has no mistakes, and everything in it can be reached', () => {
    expect(checkAdventureLevel(RAYS_SPLIT_TEST)).toEqual([]);
    const routes = adventureRoutes(RAYS_SPLIT_TEST);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(adventureRoutes({ ...RAYS_SPLIT_TEST, rays: [] }, { closed: [...def.glass, def.door] }).portal).toBe(false);
    for (const { picture } of RAYS_SPLIT_TEST.props) expect(CAVES_ART).toContain(picture);
  });

  it('puts each high crystal in reach of its own lift only, whether the hatches are open or shut', () => {
    expect([...claws(null)]).toEqual([S, F]);
    expect([...claws(null, hatches)]).toEqual([S, F]);
    for (const [lift, high] of [[0, Q], [1, T]]) {
      expect([...claws(lift)]).toEqual([S, F, high]);
      expect([...claws(lift, [hatches[1 - lift]])]).toEqual([S, F, high]);
    }
  });

  it('is solved in one way, by three rides, and he can never be stuck', () => {
    expect(raySolutions(def, map)).toHaveLength(1);
    const { solved, stuck, steps } = playRays(def, map, claws);
    expect([solved, stuck]).toEqual([true, false]);
    expect(steps.filter((s) => 'ride' in s).map((s) => s.ride)).toEqual([0, 1, 0]);
    expect(steps.filter((s) => 'hit' in s)).toHaveLength(15);
    for (const broken of [0, 1]) expect(playRays(def, map, (lift) => claws(lift === broken ? null : lift)).solved).toBe(false);
  });

  it('needs the split: with plain crystals in its place, nothing can be done', () => {
    const plain = { ...def, crystals: def.crystals.map((k) => ({ ...k, split: false })) };
    expect(playRays(plain, map, claws)).toMatchObject({ solved: false, lifts: new Set() });
  });

  it('opens its door with both locks lit, not one, once, for good', () => {
    const [solution] = raySolutions(def, map);
    expect(jobs(solution).lock).toEqual([0, 1]);
    const puzzle = new RayPuzzle(def, map, TILE);
    puzzle.crystals.forEach((k, i) => { k.at = solution[i]; });
    puzzle.retrace();
    expect(run(puzzle, 6000)).toBe(1);
    expect(puzzle.hit(S)).toBe(false);
    expect(puzzle.working.lock).toEqual(new Set([0, 1]));
    const oneOnly = { ...def, locks: [def.locks[0], { col: 24, row: 12 }] };
    expect(raySolutions(oneOnly, map)).toEqual([]);
  });

  it('keeps every crystal, cup and the floor in the camera\'s view, wherever he is', () => {
    const [{ cols, middleRow }] = RAYS_SPLIT_TEST.camera.zones;
    const half = GAME.HEIGHT / TILE / 2;
    for (const { col, row } of [...def.crystals, ...def.locks, ...def.lifts.flatMap((lift) => [lift.socket, lift.hatch.socket])]) {
      expect(row).toBeGreaterThan(middleRow - half);
      expect(row + RAY_LOOK.standUnder).toBeLessThan(middleRow + half);
      expect(col >= cols[0] && col <= cols[1]).toBe(true);
    }
  });

  it('has Sidi show the split crystal, briefly', () => {
    const [tour] = RAYS_SPLIT_TEST.sidi.tours;
    const { done } = tourPlan(tour, { x: (tour.when.cols[0] + 0.5) * TILE, y: (tour.when.rows[0] - 1) * TILE }, TILE);
    expect(done).toBeLessThan(3500);
    expect(tour.stops.flatMap((stop) => stop.mark)).toEqual([{ col: def.crystals[S].col, row: def.crystals[S].row }]);
  });

  it('has its picture, its hub in the middle, not cut off at its edges', async () => {
    const wide = Math.round(2 * RAY_SPLIT.half * RAY_ART.parts.crystal.scale);
    for (const name of Object.keys(RAY_SPLIT.parts)) {
      const { data, info } = await sharp(`public/${RAY_ART.path}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height], name).toEqual([wide, wide]);
      const alpha = (x, y) => data[(y * wide + x) * 4 + 3];
      expect(alpha(wide / 2 | 0, wide / 2 | 0)).toBeGreaterThan(250);
      for (let i = 0; i < wide; i++) for (const [x, y] of [[i, 0], [i, wide - 1], [0, i], [wide - 1, i]]) expect(alpha(x, y)).toBe(0);
    }
  });
});
