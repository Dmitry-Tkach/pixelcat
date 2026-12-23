import { describe, expect, it } from 'vitest';
import { SHAFT, shaftProblems } from '../src/data/adventure/risingShaft.js';
import { crackRaft, dropAllowed, helperAim, helpersAt, helperWait, roccoStep, shaftProgress, shaftWater, steerRaft, stoneFallMs, stonePace } from '../src/systems/adventure/risingShaft.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';

// The Rising Shaft (data/adventure/risingShaft.js): the water rises steadily, the raft is steered
// across the shaft, Rocco's stones come quicker as Pix rises but always with a warning he can dodge.
describe('The Rising Shaft rules', () => {
  it('fills steadily, and stops at the top', () => {
    expect(shaftWater(30, 10, 0)).toBe(30);
    expect(shaftWater(30, 10, 5000)).toBeCloseTo(30 - 5 * SHAFT.rowsPerSecond);
    expect(shaftWater(30, 10, 1e6)).toBe(10);
    expect(shaftProgress(30, 10, 20)).toBeCloseTo(0.5);
  });

  it('drops stones quicker, with less warning, nearer the top', () => {
    const low = stonePace(0), high = stonePace(1);
    expect(high.everyMs).toBeLessThan(low.everyMs);
    expect(high.warnMs).toBeLessThan(low.warnMs);
  });

  it('gives him time to steer clear of every stone: its warning and fall move the raft past it', () => {
    // At the top, the stone's shortest drop (from Rocco's hands to the raft, 4 rows): the raft must
    // cross a stone's width and his own in that time.
    const ms = stonePace(1).warnMs + stoneFallMs(4 * 64);
    expect((SHAFT.steer * ms) / 1000).toBeGreaterThan(SHAFT.stone.size + 46); // its width and his
  });

  it('steers the raft within the shaft, and Rocco after him no faster than his speed', () => {
    expect(steerRaft(100, 1, 1000, 0, 200)).toBe(200);
    expect(steerRaft(100, -1, 100, 0, 200)).toBeCloseTo(100 - SHAFT.steer / 10);
    expect(roccoStep(0, 1000, 1000)).toBe(SHAFT.rocco.speed);
    expect(roccoStep(0, 10, 1000)).toBe(10);
  });

  it('brings the helpers in partway up, quicker nearer the top, one each side of Pix', () => {
    expect(helpersAt(0)).toBe(0);
    expect(helpersAt(SHAFT.helpers.from)).toBe(SHAFT.helpers.count);
    expect(helperWait(1)).toBeLessThan(helperWait(SHAFT.helpers.from));
    expect(helperAim(500, 0, 0, 1000)).toBeLessThan(500);
    expect(helperAim(500, 1, 0, 1000)).toBeGreaterThan(500);
    expect(helperAim(20, 0, 32, 1000)).toBe(32);
  });

  it('never lets two stones go too close together', () => {
    expect(dropAllowed(Infinity)).toBe(true);
    expect(dropAllowed(SHAFT.stone.gapMs - 1)).toBe(false);
  });

  it('leaves room between a helper\'s stone and the next: Pix fits between two stones', () => {
    expect(2 * SHAFT.helpers.lead - SHAFT.stone.size).toBeGreaterThan(46 + 20); // his width, and a little
  });

  it('breaks the raft on its last hit', () => {
    let hits = SHAFT.raftHits;
    for (let i = 1; i < SHAFT.raftHits; i++) hits = crackRaft(hits);
    expect(hits).toBe(1);
    expect(crackRaft(hits)).toBe(0);
  });
});

describe("The Hidden Dam's Rising Shaft", () => {
  const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
  it('has no flood any more, and its shaft is sound', () => {
    expect(dam.pools.some((pool) => pool.flood)).toBe(false);
    expect(shaftProblems(dam)).toEqual([]);
  });

  it('reaches the exit only by riding the raft up', () => {
    const exit = readAdventureMap(dam.map).objects.find((o) => o.type === 'portal');
    expect(adventureRoutes(dam).nearReached(exit.col, exit.row, 1)).toBe(true);
    const noRaft = { ...dam, floats: dam.floats.filter((f) => !f.steer) };
    expect(adventureRoutes(noRaft).nearReached(exit.col, exit.row, 1)).toBe(false);
  });

  it("has Sidi start it, as he steps on the raft at the foot", () => {
    const job = dam.sidi.jobs.find((j) => j.starts === 'shaft');
    expect(job.auto.when.rows).toEqual([dam.pools[dam.shaft.pool].surface - 1, dam.pools[dam.shaft.pool].surface - 1]);
  });

  it("finds a shaft without a raft, or one that doesn't rise", () => {
    expect(shaftProblems({ ...dam, floats: [] })).toHaveLength(1);
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, top: 40 } })).toHaveLength(1);
  });
});
