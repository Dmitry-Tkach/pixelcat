import { describe, expect, it } from 'vitest';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { MOVEMENT } from '../src/config/gameConfig.js';
import { TILE, readAdventureMap } from '../src/systems/adventureMap.js';
import { HERO_JUMP } from '../src/data/adventure/heroJump.js';
import { DAM_PUZZLE } from '../src/data/adventure/autumn2.js';
import { DAM_ART, damLayout } from '../src/data/adventure/dam.js';
import { poolSurface, raftLimit, raftReach } from '../src/systems/adventure/pools.js';
import { sidiWatchMiddle } from '../src/systems/adventure/sidiPlan.js';
import { floorOf } from '../src/systems/adventure/towerRace.js';

// The Hidden Dam's puzzle (the owner's raft): the raft drifts while he rides it, to a rock sticking
// out of the water; there Sidi pulls a lever on the dam's top, the water rises a stage, and the raft
// rises over the rock, on to the next. (At stage s, s levers have been pulled.)
const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
const routesByStage = new Map(); // each stage worked out once: the search is slow
const at = (stage) => routesByStage.get(stage) ?? routesByStage.set(stage, adventureRoutes(dam, { stage })).get(stage);
const reaches = (routes, { col, row }) => routes.nearReached(col, row, 1);
const CLIFF = DAM_PUZZLE.farTower; // the far tower's checkpoint
const raft = dam.floats[0];
const valley = dam.pools[raft.pool];
const surfaceAt = (stage) => poolSurface(valley, stage);
// Where he must be for Sidi to pull lever i: her job's scene spot.
const spotOf = (i) => dam.sidi.jobs.find((job) => job.pulls === i).auto.when;
const inSpot = (routes, { cols, rows }) => {
  for (let c = cols[0]; c <= cols[1]; c++) for (let r = rows[0]; r <= rows[1]; r++) if (routes.reached.has(`${c},${r}`)) return true;
  return false;
};

describe("The Hidden Dam's raft and Sidi's levers", () => {
  it("leaves the levers to Sidi: on the dam's top, each over the gate it opens", () => {
    const { gates } = damLayout(dam.dam, { w: DAM_ART.width, h: 0 }, TILE);
    dam.levers.forEach((lever, i) => {
      expect(lever.sidi).toBe(true);
      const x = lever.col * TILE + TILE / 2;
      expect(Math.abs(x - gates[i].x), `lever ${i + 1}`).toBeLessThan(gates[i].width / 2);
    });
  });

  it("brings him to each of Sidi's spots at its own stage, and to the far tower only at the last", () => {
    dam.levers.forEach((_, i) => {
      for (let stage = 0; stage <= 3; stage++) expect(inSpot(at(stage), spotOf(i)), `lever ${i + 1} at stage ${stage}`).toBe(stage === i);
    });
    for (const stage of [0, 1, 2]) expect(reaches(at(stage), CLIFF), `stage ${stage}`).toBe(false);
    expect(reaches(at(3), CLIFF)).toBe(true);
    expect(adventureRoutes(dam).stage).toBe(3); // and the checker, pulling them as he gets there, ends there
  });

  it('stops at each rock until its lever, and passes it once the water has risen', () => {
    DAM_PUZZLE.rocks.forEach((rock, i) => {
      expect(raftReach(raft, surfaceAt(i), TILE).to, `rock ${i + 1} stops it`).toBe(rock.col - 1);
      expect(raftReach(raft, surfaceAt(i + 1), TILE).to, `rock ${i + 1} passed`).toBeGreaterThan(rock.col);
    });
    expect(raftReach(raft, surfaceAt(3), TILE).to).toBe(raft.end); // on to the far tower
    expect(surfaceAt(3)).toBe(CLIFF.row + 1); // its deck level with the tower's top, to walk off
  });

  it("shows each rock out of the water before its lever, and sinks it too deep to stand on after", () => {
    DAM_PUZZLE.rocks.forEach((rock, i) => {
      expect(rock.top, `rock ${i + 1} out`).toBeLessThan(surfaceAt(i)); // a row or more out
      expect(rock.top - surfaceAt(i + 1), `rock ${i + 1} under`).toBeGreaterThanOrEqual(2); // his feet past WATER.wadePx
    });
  });

  it("doesn't stop the game for Sidi, and keeps her in view with him as she pulls each lever", () => {
    const VIEW_H = 720, SIDI_OVER_FEET = 120; // the view's height; her top over her feet (AdventureSidi)
    dam.sidi.jobs.forEach((job, i) => {
      expect(job.scene).toBeUndefined(); // no camera scene: the game goes on
      const top = (job.row + 1) * TILE - SIDI_OVER_FEET, feet = surfaceAt(i) * TILE;
      const middle = sidiWatchMiddle(top, feet, VIEW_H);
      expect(top, `lever ${i + 1}: her top in view`).toBeGreaterThanOrEqual(middle - VIEW_H / 2);
      expect(feet, `lever ${i + 1}: his feet in view`).toBeLessThanOrEqual(middle + VIEW_H / 2);
    });
  });

  it("can't be crossed without the raft: the valley's water costs a heart", () => {
    expect(reaches(adventureRoutes({ ...dam, floats: [] }, { stage: 3 }), CLIFF)).toBe(false);
  });
});

describe('Rafts (pools.js raftLimit)', () => {
  const float = { from: 0, to: 2, end: 20, rocks: [{ col: 6, top: 10 }, { col: 12, top: 7 }] };
  it('stops at the first rock ahead that sticks up past its underside', () => {
    expect(raftLimit(float, 11 * TILE, 3 * TILE, TILE)).toBe(6 * TILE);
    expect(raftLimit(float, 9 * TILE, 3 * TILE, TILE)).toBe(12 * TILE); // risen over the first
    expect(raftLimit(float, 6 * TILE, 3 * TILE, TILE)).toBe(21 * TILE); // over both: its end
  });
  it("doesn't look back at a rock it has passed", () => {
    expect(raftLimit(float, 11 * TILE, 9 * TILE, TILE)).toBe(12 * TILE);
  });
});

// The real reach, from the physics (not the route checker's safe share): his jump with the double
// jump, as the adventure's hero jumps (data/adventure/heroJump.js).
const k = HERO_JUMP.airSpeed, lift = Math.sqrt(HERO_JUMP.height);
const v1 = -MOVEMENT.JUMP_VELOCITY * k * lift, v2 = -MOVEMENT.AIR_JUMP_VELOCITY * k * lift, g = MOVEMENT.GRAVITY * k * k;
// How far across he goes, at his top speed, jumping, jumping again at the top, and landing `up` px
// over where he left; plus an air dash's (950 px/s for 220 ms, systems/AdventureMoves.js, rounded up).
const AIR_DASH = 250;
const realRows = (v1 * v1 + v2 * v2) / (2 * g) / TILE; // how many rows his feet rise, with the double jump
const realAcross = (up) => {
  const peak = (v1 * v1 + v2 * v2) / (2 * g);
  return dam.cat.speed * (v1 / g + v2 / g + Math.sqrt((2 * (peak - up)) / g)) + AIR_DASH;
};

describe('The Hidden Dam, by the real jump', () => {
  it('keeps the far tower out of a leap from the last rock, before the last lever', () => {
    const last = DAM_PUZZLE.rocks.at(-1);
    const gap = ((raft.end + 1) - (last.col + 2)) * TILE; // from its far side to the far tower, past the raft's end
    expect(gap).toBeGreaterThan(realAcross((last.top - 1 - CLIFF.row) * TILE));
  });
});

// The Pressure Tower (data/adventure/pressureTower.js), in place of the flood: the exit is only
// reached by riding Pix's lift up, floor by floor.
describe("The Hidden Dam's Pressure Tower", () => {
  const { tower } = dam;
  it('has no flood any more', () => {
    expect(dam.pools.some((pool) => pool.flood)).toBe(false);
  });

  it('reaches the exit only by the lift, and every valve on the way', () => {
    const exit = readAdventureMap(dam.map).objects.find((o) => o.type === 'portal');
    const routes = adventureRoutes(dam);
    expect(routes.nearReached(exit.col, exit.row, 1)).toBe(true);
    tower.levers.forEach((valve, k) => expect(routes.nearReached(valve.col, valve.row, 1), `valve ${k + 1}`).toBe(true));
    expect(adventureRoutes({ ...dam, tower: undefined }).nearReached(exit.col, exit.row, 1)).toBe(false);
  });

  it('puts each valve on its own floor, and the floors out of a jump from each other', () => {
    tower.levers.forEach((valve, k) => expect(floorOf(tower.floors, valve.row), `valve ${k + 1}`).toBe(k));
    for (let k = 1; k < tower.floors.length; k++) expect(tower.floors[k - 1] - tower.floors[k]).toBeGreaterThan(realRows);
  });
});

