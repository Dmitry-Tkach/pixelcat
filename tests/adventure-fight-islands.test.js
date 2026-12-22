// The floating islands in the Storm Owl's fights, which its rockets and storm feathers break
// (systems/adventure/fightIslands.js; the owner's wish, 2026-11-29).
import { describe, expect, it } from 'vitest';
import { FightIslands, placeIslands } from '../src/systems/adventure/fightIslands.js';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OWL_FIGHT } from '../src/data/adventure/owl.js';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { ONE_WAY, readAdventureMap } from '../src/systems/adventureMap.js';

import { rockLayout } from '../src/systems/adventure/rockLayout.js';

const { tiles } = readAdventureMap(AUTUMN_STORM_LEVEL.map);
const rockCells = new Set(AUTUMN_STORM_LEVEL.rocks.flatMap((rock) => rockLayout(rock).tops.flatMap(({ row, from, to }) => Array.from({ length: to - from + 1 }, (_, i) => `${from + i},${row}`))));
const isRock = (c, r) => rockCells.has(`${c},${r}`);
const places = AUTUMN_STORM_LEVEL.owl.fights.map((p) => placeIslands(tiles, p, ONE_WAY, isRock));

describe('the islands in the owl\'s fights', () => {
  it('are in every fight, inside its edges', () => {
    places.forEach((islands, i) => {
      const { left, right } = AUTUMN_STORM_LEVEL.owl.fights[i];
      expect(islands.length, `fight ${i + 1}`).toBeGreaterThanOrEqual(2);
      for (const s of islands) expect(s.left > left && s.right < right && s.right >= s.left).toBe(true);
    });
  });

  it('never counts a stone\'s top as an island to break', () => {
    const all = AUTUMN_STORM_LEVEL.owl.fights.flatMap((p) => placeIslands(tiles, p, ONE_WAY));
    const real = places.flat();
    expect(all.length).toBeGreaterThan(real.length); // the stones' tops were among them
    for (const s of real) for (let c = s.left; c <= s.right; c++) expect(isRock(c, s.row)).toBe(false);
  });

  it('finds each run of island tiles as one island', () => {
    const row = [-1, 7, 7, 7, -1, 6, 8, -1, 1, 1];
    expect(placeIslands([row], { left: 0, right: 9 }, ONE_WAY)).toEqual([{ row: 0, left: 1, right: 3 }, { row: 0, left: 5, right: 6 }]);
  });

  it('breaks an island on its third shot, only in its own fight, and mends it if the fight starts over', () => {
    const rules = new FightIslands(places, OWL_FIGHT.islands.hits);
    const [first] = places[2];
    expect(rules.hit(first.left, first.row)).toBeNull(); // no fight on
    rules.fight(0);
    expect(rules.hit(first.left, first.row)).toBeNull(); // another fight's island
    rules.fight(2);
    expect(rules.hit(first.left, first.row - 1)).toBeNull(); // the air over it
    expect(rules.hit(first.left, first.row)).toMatchObject({ hits: 1, broken: false });
    expect(rules.hit(first.right, first.row)).toMatchObject({ hits: 2, broken: false });
    expect(rules.hit(first.left, first.row)).toMatchObject({ hits: 3, broken: true });
    expect(rules.hit(first.left, first.row)).toBeNull(); // gone
    expect(rules.mend(2).map((s) => s.left)).toEqual([first.left]);
    expect(rules.hit(first.left, first.row)).toMatchObject({ hits: 1, broken: false });
  });

  it('lets the owl\'s feathers stuck in a broken island fall on to the ground below', () => {
    const island = 400; // its top (screen px); the ground lower
    let floorAt = island;
    const owl = new OwlFlight({ view: { w: 1280, h: 720 }, ground: () => floorAt, order: ['storm', 'hover'], random: () => 0.5 });
    for (let t = 0; t < 8 && !owl.shots.some((s) => s.stuck); t += 1 / 60) owl.update(1 / 60, { catX: 300, catY: 600 });
    const stuck = owl.shots.filter((s) => s.stuck);
    expect(stuck.length).toBeGreaterThan(0);
    floorAt = 680;
    owl.dropStuck(0, 1280, island);
    expect(stuck.every((s) => !s.stuck)).toBe(true);
    for (let t = 0; t < 2; t += 1 / 60) owl.update(1 / 60, { catX: 300, catY: 600 });
    const landed = stuck.filter((s) => s.stuck);
    expect(landed.length).toBeGreaterThan(0);
    for (const s of landed) expect(s.y + FLIGHT.feathers.tipReach).toBeGreaterThan(680);
  });
});
