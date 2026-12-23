import { describe, expect, it } from 'vitest';
import { TOWER, towerLifts, towerProblems } from '../src/data/adventure/pressureTower.js';
import { floorOf, liftTarget, newRace, pixReached, pullValve, startRace, stepRocco } from '../src/systems/adventure/towerRace.js';

// The Pressure Tower's race (systems/adventure/towerRace.js): Pix's valves charge his lift a floor at a
// time and set Rocco's back; Rocco's lift creeps up on its own; first to the top wins.
const TOP = 3;
const racing = () => { const race = newRace(); startRace(race); race.waitMs = 0; return race; };

describe('The Pressure Tower race', () => {
  it("doesn't start, nor take a valve, until he comes in", () => {
    const race = newRace();
    expect(pullValve(race, 0)).toBe('notYet');
    expect(stepRocco(race, 60000, TOP)).toBe('waiting');
    expect(startRace(race)).toBe(true);
    expect(startRace(race)).toBe(false);
  });

  it('charges his lift a floor a valve, in order, taking the water from Rocco', () => {
    const race = racing();
    race.rocco = 1;
    expect(pullValve(race, 1)).toBe('notYet'); // floor 1's valve before floor 0's
    expect(pullValve(race, 0)).toBe('charged');
    expect(race.earned).toBe(1);
    expect(race.rocco).toBeCloseTo(1 - TOWER.rocco.steal);
    expect(pullValve(race, 0)).toBe('done');
  });

  it("lets Rocco set off after a moment, and win if he's at the top first", () => {
    const race = newRace();
    startRace(race);
    stepRocco(race, TOWER.rocco.delayMs - 1, TOP);
    expect(race.rocco).toBe(0);
    expect(stepRocco(race, 1 + (TOP / TOWER.rocco.floorsPerSecond) * 1000, TOP)).toBe('lost');
  });

  it('is won as his lift reaches the top', () => {
    const race = racing();
    expect(pixReached(race, 2, TOP)).toBe('racing');
    expect(pixReached(race, TOP, TOP)).toBe('won');
    expect(stepRocco(race, 1e6, TOP)).toBe('won'); // over: Rocco can't win it after
  });

  it("keeps his lift where he is when he's off it, and takes it up when he's on", () => {
    const race = racing();
    race.earned = 2;
    expect(liftTarget(race, 1, false)).toBe(1); // he stepped off on floor 1: it waits there
    expect(liftTarget(race, 0, false)).toBe(0); // he fell to the foot: it comes down to him
    expect(liftTarget(race, 0, true)).toBe(2); // on it: up to the floor it has the water for
  });

  it('gives Pix time: Rocco alone takes more than half a minute to the top', () => {
    expect(TOWER.rocco.delayMs + (TOP / TOWER.rocco.floorsPerSecond) * 1000).toBeGreaterThan(30000);
  });
});

describe('Tower floors and problems', () => {
  const floors = [30, 23, 16, 9];
  it('finds the floor he stands on, ledges counting as their floor', () => {
    expect(floorOf(floors, 30)).toBe(0);
    expect(floorOf(floors, 23)).toBe(1);
    expect(floorOf(floors, 20)).toBe(1);
    expect(floorOf(floors, 9)).toBe(3);
  });

  it('gives the cat one lift, at the foot', () => {
    expect(towerLifts({ floors, pix: { col: 4, width: 3 }, rocco: { col: 9, width: 3 } })).toEqual([{ col: 4, width: 3, row: 31, speed: TOWER.liftSpeed }]);
    expect(towerLifts(undefined)).toEqual([]);
  });

  it('finds a valve missing, and a shaft not open', () => {
    const map = Array.from({ length: 33 }, () => '.'.repeat(14));
    const tower = { floors, pix: { col: 0, width: 3 }, rocco: { col: 9, width: 3 }, levers: [{ col: 5, row: 30 }, { col: 5, row: 23 }, { col: 5, row: 16 }] };
    expect(towerProblems({ map, tower })).toEqual([]);
    expect(towerProblems({ map, tower: { ...tower, levers: tower.levers.slice(1) } })).toHaveLength(1);
    const blocked = map.map((row, r) => (r === 20 ? '#' + row.slice(1) : row));
    expect(towerProblems({ map: blocked, tower })).toHaveLength(1);
  });
});
