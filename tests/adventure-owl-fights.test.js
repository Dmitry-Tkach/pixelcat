// The Storm Owl's fights in its chase (data/adventure/owl.js OWL_FIGHT, systems/adventure/owlFights.js,
// data/adventure/autumn3.js), and the fight's own owl (systems/adventure/owlFlight.js).
import { describe, expect, it } from 'vitest';
import { OWL_FIGHT } from '../src/data/adventure/owl.js';
import { OwlFights, owlFightProblems, placeStones } from '../src/systems/adventure/owlFights.js';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { checkAdventureLevel } from '../src/systems/adventureMap.js';

const SPOTS = [{ left: 10, right: 29 }, { left: 50, right: 69 }, { left: 90, right: 109 }];

describe('the owl\'s fights: the rules', () => {
  it('starts a place\'s fight once he\'s a few cells inside it, on the ground', () => {
    const fights = new OwlFights(SPOTS);
    expect(fights.starting(5, true)).toBe(-1); // before it
    expect(fights.starting(11 + OWL_FIGHT.wake - 0.5, true)).toBe(-1); // only just in
    expect(fights.starting(11 + OWL_FIGHT.wake, false)).toBe(-1); // in the air
    expect(fights.starting(11 + OWL_FIGHT.wake, true)).toBe(0);
    expect(fights.starting(60, true)).toBe(1);
  });

  it('is won with enough hits, one fight at a time, the third beating it', () => {
    const fights = new OwlFights(SPOTS);
    expect(fights.hit()).toBe(null); // no fight on
    for (const [i, end] of [[0, 'won'], [1, 'won'], [2, 'beaten']]) {
      fights.start(i);
      expect(fights.starting(60, true)).toBe(-1); // never two at once
      for (let n = 1; n < OWL_FIGHT.hits; n++) expect(fights.hit()).toBe('hit');
      expect(fights.hit()).toBe(end);
      expect(fights.fighting).toBe(false);
    }
    expect(fights.beaten).toBe(true);
    expect(fights.starting(100, true)).toBe(-1); // won places stay open
  });

  it('counts its health over all three fights together', () => {
    const fights = new OwlFights(SPOTS);
    expect(fights.health).toBe(1);
    fights.start(0);
    fights.hit();
    expect(fights.health).toBeCloseTo(1 - 1 / 9);
    fights.hit(); fights.hit();
    expect(fights.health).toBeCloseTo(2 / 3);
  });

  it('calls a fight off when he loses a heart back to a checkpoint: it starts again from scratch', () => {
    const fights = new OwlFights(SPOTS);
    fights.start(0);
    fights.hit();
    fights.cancel();
    expect(fights.fighting).toBe(false);
    expect(fights.health).toBe(1);
    expect(fights.starting(15, true)).toBe(0);
  });

  it('counts the places behind a checkpoint he starts at as won', () => {
    const fights = new OwlFights(SPOTS, { startCol: 75 });
    expect(fights.won).toEqual([true, true, false]);
    expect(fights.health).toBeCloseTo(1 / 3);
  });
});

describe('the owl\'s fights: its own owl', () => {
  const view = { w: 1280, h: 720 };
  it('goes through its fight\'s behaviours only', () => {
    const order = OWL_FIGHT.stages[0].order;
    const owl = new OwlFlight({ view, ground: 600, order, random: () => 0.5 });
    const seen = new Set();
    for (let t = 0; t < 120; t += 0.05) { owl.update(0.05, { catX: 400, catY: 560 }); seen.add(owl.state.name); }
    for (const name of seen) expect([...order, 'react', 'hurt']).toContain(name);
    expect(seen.has('swoop')).toBe(true);
  });

  it('misses with every swoop in the first fight, so the player can learn it, and can be hit then', () => {
    const owl = new OwlFlight({ view, ground: 600, order: ['swoop', 'hover'], patterns: OWL_FIGHT.stages[0].patterns, random: () => 0.5 });
    let open = 0, hits = 0;
    for (let t = 0; t < 60; t += 0.05) {
      const f = owl.update(0.05, { catX: 400, catY: 560 });
      if (f.open) { open++; if (owl.hit()) hits++; }
    }
    expect(open).toBeGreaterThan(0);
    expect(hits).toBeGreaterThanOrEqual(3);
  });

  it('fires its feather rockets in the second fight too', () => {
    const S = OWL_FIGHT.stages[1];
    const owl = new OwlFlight({ view, ground: 600, order: S.order, patterns: S.patterns, random: () => 0.5 });
    let fired = 0;
    for (let t = 0; t < 90; t += 0.05) fired += owl.update(0.05, { catX: 400, catY: 560 }).events.filter((e) => e.type === 'fire').length;
    expect(fired).toBeGreaterThan(0);
  });

  it('is enraged from the start in the last fight, and stays so', () => {
    const S = OWL_FIGHT.stages.at(-1);
    const owl = new OwlFlight({ view, ground: 600, order: S.order, patterns: S.patterns, enraged: S.enraged });
    expect(owl.enraged).toBe(true);
    expect(owl.tuned('ram').speed).toBeGreaterThan(FLIGHT.ram.speed);
  });

  it('has a stage for each fight, using only behaviours it has', () => {
    const known = new Set([...FLIGHT.order, 'guns', 'storm']);
    for (const { order } of OWL_FIGHT.stages) for (const name of order) expect(known).toContain(name);
  });
});

describe('the owl\'s fights in Wings of the Storm', () => {
  const { owl, map } = AUTUMN_STORM_LEVEL;
  it('has three fights, inside its chase, each wider than the screen, on flat open ground', () => {
    expect(owl.fights).toHaveLength(3);
    expect(owlFightProblems(AUTUMN_STORM_LEVEL)).toEqual([]);
    expect(checkAdventureLevel(AUTUMN_STORM_LEVEL)).toEqual([]);
    for (const { left, right } of owl.fights) {
      // At least one and a half screens (the owner's wish, 2026-11-29: room to fight; the camera slides
      // with him): the screen is 1280 px at the game's zoom, 0.9.
      expect((right - left - 1) * 64).toBeGreaterThanOrEqual(1.5 * 1280 / 0.9);
      const floor = map.findIndex((row) => row[left] === '#');
      for (let c = left; c <= right; c++) expect(map.findIndex((row) => row[c] === '#')).toBe(floor); // flat
      for (const c of [left, right]) for (let r = 0; r < floor; r++) expect(map[r][c]).toBe('.'); // its edges' columns clear
    }
  });
  it('has a checkpoint before each fight, so losing there starts it again', () => {
    for (const { left } of owl.fights) {
      const checkpoints = map.flatMap((row) => [...row].flatMap((ch, c) => (ch === 'C' && c < left ? [c] : [])));
      expect(left - Math.max(...checkpoints)).toBeLessThanOrEqual(10);
    }
  });
  it('ends with the last fight in the clearing, the portal just past it', () => {
    const portal = map.find((row) => row.includes('E')).indexOf('E');
    expect(owl.fights.at(-1).right).toBeLessThan(portal);
    expect(portal - owl.fights.at(-1).right).toBeLessThanOrEqual(6); // the portal's statue and arch between
  });
  it('catches level mistakes: too narrow, outside the chase, out of order', () => {
    const bad = { owl: { from: 10, to: 100, fights: [{ left: 50, right: 55 }, { left: 40, right: 60 }, { left: 90, right: 120 }] } };
    const errors = owlFightProblems(bad);
    expect(errors.some((e) => /at least/.test(e))).toBe(true);
    expect(errors.some((e) => /after owl fight 1/.test(e))).toBe(true);
    expect(errors.some((e) => /inside the owl's chase/.test(e))).toBe(true);
  });
  it('has a stone on each side of the fights whose rams go wrong, for it to crash into', () => {
    const { rocks, ...noStones } = AUTUMN_STORM_LEVEL;
    expect(owlFightProblems(noStones).filter((e) => /stone/.test(e))).toHaveLength(2); // fights 2 and 3
    const second = AUTUMN_STORM_LEVEL.owl.fights[1], at = (c) => c - second.left; // its stones, from its left edge
    expect(placeStones(rocks, second.left, second.right).map(([a, b]) => [at(a), at(b)])).toEqual([[3, 5], [19, 21], [35, 37]]);
    // In a place wider than the screen, a stone is never far from him: its ram crashes near him.
    for (const [i, { left, right }] of AUTUMN_STORM_LEVEL.owl.fights.entries()) {
      if (!OWL_FIGHT.stages[i].patterns.crash?.some(Boolean)) continue;
      const stones = placeStones(rocks, left, right);
      for (let k = 1; k < stones.length; k++) expect(stones[k][0] - stones[k - 1][1], `fight ${i + 1}`).toBeLessThanOrEqual(15);
    }
  });
});

describe('the owl\'s rockets when the cat runs under it', () => {
  it('turns and aims again at him on its other side, a moment later (the owner\'s bug)', () => {
    const view = { w: 1422, h: 800 };
    const owl = new OwlFlight({ view, ground: 680, order: ['guns', 'hover'], random: () => 0.5 });
    let catX = 300, turned = null, run = false;
    const fired = [];
    for (let t = 0; t < 10; t += 1 / 60) {
      const before = owl.facing, f = owl.update(1 / 60, { catX, catY: 630 });
      for (const e of f.events.filter((ev) => ev.type === 'fire')) fired.push({ t, angle: e.angle });
      if (fired.length >= 2) run = true; // after its second shot, he runs under it to its other side
      if (run && catX < owl.x + 450) catX += 900 / 60;
      if (turned === null && run && owl.facing !== before) turned = t;
    }
    expect(turned).not.toBeNull();
    const after = fired.filter((s) => s.t > turned);
    expect(after.length).toBeGreaterThan(0);
    // Every rocket after it turned flies his way (right, where he is now), not back where he was...
    for (const s of after) expect(Math.cos(s.angle)).toBeGreaterThan(0.3);
    // ...and not at once: it takes a moment to aim again.
    expect(after[0].t - turned).toBeGreaterThanOrEqual(FLIGHT.guns.reaimS - 1 / 60);
  });
});

describe('Wings of the Storm after its review (2026-11-30)', () => {
  const { owl, map } = AUTUMN_STORM_LEVEL;
  const cells = (ch) => map.flatMap((row, r) => [...row].flatMap((c, col) => (c === ch ? [{ col, row: r }] : [])));
  it('has no checkpoint inside a fight\'s place (a try again there would start the fight over)', () => {
    for (const { col } of cells('C')) for (const { left, right } of owl.fights) expect(col >= left && col <= right, `checkpoint at ${col}`).toBe(false);
  });
  it('puts no heart or crystal on a fight\'s breakable island (it would float when the island breaks)', () => {
    for (const ch of ['+', '*']) {
      for (const { col, row } of cells(ch)) {
        const inFight = owl.fights.some(({ left, right }) => col > left && col < right);
        const onIsland = map[row + 1]?.[col] === '=' && !AUTUMN_STORM_LEVEL.hiddenTiles.some((h) => h.row === row + 1 && col >= h.cols[0] && col <= h.cols[1]);
        expect(inFight && onIsland, `${ch} at ${col}`).toBe(false);
      }
    }
  });
  it('has a heart and ammo after fight 2, for the last fight', () => {
    const after = owl.fights[1].right;
    expect(cells('+').some(({ col }) => col > after)).toBe(true);
    expect(cells('a').some(({ col }) => col > after)).toBe(true);
  });
  it('ends its chase attacks well before the last dash', () => {
    const last = Math.max(...owl.attacks.map(([, b]) => b));
    expect(owl.fights[2].left - last).toBeGreaterThanOrEqual(25);
  });
});
