import { describe, expect, it } from 'vitest';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { MOVEMENT } from '../src/config/gameConfig.js';
import { TILE, readAdventureMap } from '../src/systems/adventureMap.js';
import { HERO_JUMP } from '../src/data/adventure/heroJump.js';
import { DAM_PUZZLE } from '../src/data/adventure/autumn2.js';

// The Hidden Dam's puzzle (the owner's floating bridge): each lever pulled raises the valley's water a
// stage, lifting the bridge on it; the far tower is reached only once all three have. (At stage s, s
// levers have been pulled, in any order.)
const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
const at = (stage) => adventureRoutes(dam, { stage });
const reaches = (routes, { col, row }) => routes.nearReached(col, row, 1);
const CLIFF = DAM_PUZZLE.farTower; // the far tower's checkpoint

describe("The Hidden Dam's levers and floating bridge", () => {
  it('gives lever 1 at once, and levers 2 and 3 only once the bridge has risen', () => {
    const [l1, l2, l3] = dam.levers;
    expect(reaches(at(0), l1)).toBe(true);
    expect(reaches(at(0), l2)).toBe(false);
    expect(reaches(at(0), l3)).toBe(false);
    expect(reaches(at(1), l2)).toBe(true);
    expect(reaches(at(1), l3)).toBe(true);
  });

  it('opens the way on, to the far tower, only with all three', () => {
    for (const stage of [0, 1, 2]) expect(reaches(at(stage), CLIFF), `stage ${stage}`).toBe(false);
    expect(reaches(at(3), CLIFF)).toBe(true);
  });

  it("floats on the valley's water, and its last stage is level with the towers' tops", () => {
    const valley = dam.pools[dam.floats[0].pool];
    expect(valley.stages).toEqual(DAM_PUZZLE.stages);
    expect(valley.stages.at(-1)).toBe(CLIFF.row + 1); // he stands on the bridge where he stands on the tower
    for (const { from, to } of dam.floats) {
      expect(from).toBeGreaterThanOrEqual(valley.cols[0]);
      expect(to).toBeLessThanOrEqual(valley.cols[1]);
    }
  });

  it('can be finished whatever order the levers are pulled in: none goes out of reach before its pull', () => {
    // Each lever pulled raises the water a stage, whichever it is. From every set of levers pulled,
    // one not yet pulled must still be in reach, until all three are.
    const reachAt = [0, 1, 2].map((stage) => dam.levers.map((lever) => reaches(at(stage), lever)));
    const walk = (pulled) => {
      if (pulled.length === dam.levers.length) return;
      const next = dam.levers.map((_, i) => i).filter((i) => !pulled.includes(i) && reachAt[pulled.length][i]);
      expect(next.length, `after pulling ${pulled.map((i) => i + 1).join(', ') || 'none'}`).toBeGreaterThan(0);
      for (const i of next) walk([...pulled, i]);
    };
    walk([]);
  });

  it('keeps every lever over the water until the last stage', () => {
    const lastBut = DAM_PUZZLE.stages.at(-2); // the water's surface before the last lever
    for (const lever of dam.levers) expect(lever.row, `lever at ${lever.col}`).toBeLessThan(lastBut);
  });

  it("can't be crossed without it: the valley's water costs a heart", () => {
    expect(reaches(adventureRoutes({ ...dam, floats: [] }, { stage: 3 }), CLIFF)).toBe(false);
  });
});

// The real reach, from the physics (not the route checker's safe share): his jump with the double
// jump, as the adventure's hero jumps (data/adventure/heroJump.js), in rows his feet rise.
const k = HERO_JUMP.airSpeed, lift = Math.sqrt(HERO_JUMP.height);
const realJump = ((MOVEMENT.JUMP_VELOCITY * k * lift) ** 2 + (MOVEMENT.AIR_JUMP_VELOCITY * k * lift) ** 2) / (2 * MOVEMENT.GRAVITY * k * k) / TILE;

describe('The Hidden Dam, by the real jump', () => {
  it("keeps the pillar's top (lever 2) out of a jump from the bridge before it rises", () => {
    const bridgeStand = DAM_PUZZLE.floor - 1; // the bridge's deck on the first water, a row over it
    expect(bridgeStand - (DAM_PUZZLE.pillar.top - 1)).toBeGreaterThan(realJump);
  });
});

// The dam bursting (the depths' flood): it starts as he stands on the exit cliff's foot, so every way
// up to the exit must pass there (the owner went round it by a high route, safe from the water).
describe('The Hidden Dam\'s flood', () => {
  it('can\'t be gone round: every way to the exit crosses its start below the water\'s top', () => {
    const flood = dam.pools.find((p) => p.flood).flood;
    const exit = readAdventureMap(dam.map).objects.find((o) => o.type === 'portal');
    expect(adventureRoutes(dam).nearReached(exit.col, exit.row, 1)).toBe(true);
    // It begins as he crosses column `from` (at any height over its floor); he must cross it where the
    // risen water reaches, or he'd be safe before it began. Without that crossing, no way to the exit.
    const crossing = { cols: [flood.from - 1, flood.from], rows: [flood.top, flood.above] };
    expect(adventureRoutes(dam, { closed: [crossing] }).nearReached(exit.col, exit.row, 1)).toBe(false);
  });
});
