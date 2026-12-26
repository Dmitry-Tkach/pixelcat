import { describe, expect, it } from 'vitest';
import { SWING } from '../src/data/adventure/swings.js';
import { catchAt, catchBody, crossAt, holdAlong, jumpOff, nearestOn, pointOn, ropeVelocity, swingAt, swingFeetCells, swingOf, swingProblems } from '../src/systems/adventure/swings.js';
import { AdventureGrips } from '../src/systems/adventure/AdventureGrips.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { PAWS_FRAME, ROPE_GRIP } from '../src/data/adventure/heroes.js';
import { ADVENTURE_HERO } from '../src/data/adventure/index.js';
import { SWINGS_TEST } from '../src/data/adventure/swingsTest.js';
import { checkAdventureLevel } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

const TILE = 64;
const rope = swingOf({ col: 10, row: 2, length: 4, swingDeg: 40, periodMs: 2000, phaseMs: 0 }, TILE);

describe('a swinging rope', () => {
  it('hangs from its beam, at the top middle of its cell (right under what holds it), its defaults filled in', () => {
    expect(rope).toMatchObject({ x: 10 * TILE + TILE / 2, y: 2 * TILE + SWING.beam.h, length: 4 * TILE });
    expect(swingOf({ col: 1, row: 1 }, TILE)).toMatchObject({ ...SWING.defaults, length: SWING.defaults.length * TILE });
  });

  it('swings left and right and back, as far as its swingDeg, once each period', () => {
    const quarter = swingAt(rope, 500);
    expect(quarter.angle).toBeCloseTo(rope.amplitude); // a quarter in: right out at its edge
    expect(quarter.turn).toBeCloseTo(0); // still there, as it turns back
    expect(swingAt(rope, 1500).angle).toBeCloseTo(-rope.amplitude);
    expect(swingAt(rope, 0).angle).toBeCloseTo(0);
    expect(swingAt(rope, 0).turn).toBeGreaterThan(0); // through the middle, fastest, going right
    expect(swingAt(rope, 2000).angle).toBeCloseTo(0);
    // Out of step: half a period on, the other way.
    const other = { ...rope, phaseMs: 1000 };
    expect(swingAt(other, 500).angle).toBeCloseTo(-rope.amplitude);
  });

  it('finds points on it, and how far a point is from it', () => {
    const end = pointOn(rope, 0, rope.length);
    expect(end).toEqual({ x: rope.x, y: rope.y + rope.length });
    const tilted = pointOn(rope, Math.PI / 2, 100);
    expect(tilted.x).toBeCloseTo(rope.x + 100);
    expect(tilted.y).toBeCloseTo(rope.y);
    expect(nearestOn(rope, 0, { x: rope.x + 10, y: rope.y + 150 })).toEqual({ along: 150, off: 10 });
    expect(nearestOn(rope, 0, { x: rope.x, y: rope.y + rope.length + 30 }).along).toBe(rope.length); // past its end
  });

  it('is caught by paws touching it low enough down it', () => {
    const low = { x: rope.x + 5, y: rope.y + rope.length * 0.8 };
    expect(catchAt(rope, 0, low)).toBeCloseTo(rope.length * 0.8);
    expect(catchAt(rope, 0, { x: rope.x + SWING.catchMargin + 5, y: low.y })).toBe(null); // too far to the side
    expect(catchAt(rope, 0, { x: rope.x, y: rope.y + rope.length * (SWING.minGrip / 2) })).toBe(null); // too near the beam
    expect(catchAt(rope, 0, { x: rope.x, y: rope.y + rope.length })).toBe(holdAlong(rope)); // at its very end: his place on it
  });

  it('throws him off with its speed where his paws are, and his jump up', () => {
    const along = holdAlong(rope);
    const { turn } = swingAt(rope, 0); // through the middle, going right, fastest
    const v = ropeVelocity(0, turn, along);
    expect(v.x).toBeCloseTo(along * turn);
    expect(v.y).toBeCloseTo(0);
    const off = jumpOff(0, turn, along, -1000);
    expect(off.x).toBeCloseTo(v.x * SWING.fling);
    expect(off.y).toBeCloseTo(-1000 * SWING.jumpShare);
    // Swinging up at its edge, it adds to his jump up; swinging down, it doesn't pull him down.
    const rising = jumpOff(0.5, 1, along, -1000);
    expect(rising.y).toBeLessThan(-1000 * SWING.jumpShare);
    const falling = jumpOff(-0.5, 1, along, -1000);
    expect(falling.y).toBeCloseTo(-1000 * SWING.jumpShare);
  });

  it('is caught by a fast dash that crosses it between two frames, the rope swinging toward him', () => {
    // A dash: 950 px a second, at 20 frames a second (a slow computer): 47 px a frame. The rope's
    // lower part moves about as fast the other way.
    const y = rope.y + rope.length * 0.75;
    const before = 0.08, now = -0.08; // the rope swings left, toward him, as he dashes right
    const from = { x: pointOn(rope, before, rope.length * 0.75).x - 30, y };
    const to = { x: from.x + 47, y };
    // Near it in neither frame: the old check missed it.
    expect(catchAt(rope, before, from)).toBe(null);
    expect(catchAt(rope, now, to)).toBe(null);
    // He crossed it between them: caught.
    const along = crossAt(rope, before, from, now, to);
    expect(along).not.toBe(null);
    expect(along).toBeGreaterThan(rope.length * 0.6);
    expect(along).toBeLessThanOrEqual(holdAlong(rope));
  });

  it("isn't caught crossing too near its beam, past its end, or not crossing at all", () => {
    const at = (along) => rope.y + along;
    const pass = (y) => crossAt(rope, 0, { x: rope.x - 20, y }, 0, { x: rope.x + 20, y });
    expect(pass(at(rope.length * SWING.minGrip * 0.5))).toBe(null); // too near the beam
    expect(pass(at(rope.length + SWING.catchMargin + 10))).toBe(null); // under its end
    expect(pass(at(rope.length * 0.8))).not.toBe(null);
    expect(crossAt(rope, 0, { x: rope.x - 40, y: at(200) }, 0, { x: rope.x - 10, y: at(200) })).toBe(null); // stops short of it
  });

  it('is caught by his body going through its middle, his paws over his head near its beam', () => {
    const reach = SWING.hangDepth * SWING.catchReach;
    // His paws pass just under the beam (too near it to catch); his chest passes the rope's middle.
    const y = rope.y + 15;
    const from = { x: rope.x - 30, y }, to = { x: rope.x + 30, y };
    expect(crossAt(rope, 0, from, 0, to)).toBe(null); // his paws alone: through it, as the owner saw
    const along = catchBody(rope, 0, from, 0, to, reach);
    expect(along).not.toBe(null);
    expect(along).toBeGreaterThanOrEqual(rope.length * SWING.minGrip); // his paws take hold on it, not over the beam
    // Lower down: where his paws are on it, not where his chest touched it.
    const low = rope.y + 100;
    expect(catchBody(rope, 0, { x: rope.x - 30, y: low }, 0, { x: rope.x + 30, y: low }, reach)).toBeCloseTo(100);
    // Under its end, his body clear of it: no catch.
    const under = rope.y + rope.length + SWING.catchMargin + 5;
    expect(catchBody(rope, 0, { x: rope.x - 30, y: under }, 0, { x: rope.x + 30, y: under }, reach)).toBe(null);
  });

    it("knows how far his feet hang under his paws, from his frame and size", () => {
    expect(SWING.hangDepth).toBeCloseTo((PAWS_FRAME.feet - ROPE_GRIP) * ADVENTURE_HERO.scale, 0);
  });

  it('lists the cells his feet swing through, left to right', () => {
    const cells = swingFeetCells(rope, TILE);
    expect(cells.length).toBeGreaterThan(5);
    expect(cells[0].col).toBeLessThan(10);
    expect(cells.at(-1).col).toBeGreaterThan(10);
    const lowest = Math.max(...cells.map((c) => c.row));
    expect(lowest).toBe(Math.floor((rope.y + holdAlong(rope) + SWING.hangDepth - 1) / TILE)); // hanging straight down
  });

  it('is checked: its beam out of the ground, and nothing in its way as it swings', () => {
    const roof = (c, r) => r === 1; // what it hangs from
    const one = { swings: [{ col: 10, row: 2 }] };
    expect(swingProblems(one, TILE, (c, r) => r >= 20, SWING, roof)).toEqual([]);
    expect(swingProblems(one, TILE, (c, r) => r === 2 && c === 10, SWING, roof)[0]).toMatch(/beam is inside the ground/);
    const wall = (c, r) => c === 13 && r === 6; // a block where it swings
    expect(swingProblems(one, TILE, wall, SWING, roof)[0]).toMatch(/swings into the ground/);
    // Nothing over its beam: it would hang in the air (the owner saw a gap over them).
    expect(swingProblems(one, TILE, () => false)[0]).toMatch(/nothing over its beam/);
  });

  it('is placed by the map builder, in an empty cell', () => {
    const level = mapBuilder(20, 10).ground(0, 19, 9).swing(5, 1, { length: 3, phaseMs: 400 });
    expect(level.swings()).toEqual([{ col: 5, row: 1, length: 3, phaseMs: 400 }]);
    expect(() => mapBuilder(20, 10).ground(0, 19, 9).swing(5, 9)).toThrow(/can't go there/);
  });
});

describe("the swinging ropes' test level", () => {
  it('has no mistakes, and is crossed only on its ropes', () => {
    expect(checkAdventureLevel(SWINGS_TEST)).toEqual([]);
    const routes = adventureRoutes(SWINGS_TEST);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(adventureRoutes({ ...SWINGS_TEST, swings: [] }).portal).toBe(false);
    expect(adventureRoutes({ ...SWINGS_TEST, swings: SWINGS_TEST.swings.filter((s, i) => i !== 1) }).portal).toBe(false);
  });
});

describe('everything he hangs from, as one', () => {
  const grip = (hanging = false) => ({
    hanging, calls: [],
    update(ms, opts) { this.calls.push(['update', opts.canGrab]); },
    hop() { this.calls.push('hop'); },
    drop() { this.calls.push('drop'); },
    release() { this.calls.push('release'); this.hanging = false; },
  });

  it('hangs if any of them holds him, and passes Jump and Down to that one only', () => {
    const zip = grip(), swing = grip(true);
    const grips = new AdventureGrips([zip, swing]);
    expect(grips.hanging).toBe(true);
    grips.hop();
    grips.drop();
    expect(swing.calls).toEqual(['hop', 'drop']);
    expect(zip.calls).toEqual([]);
  });

  it('says when he has just caught one (his dash ends, his air dash comes back), once', () => {
    const swing = grip();
    let caught = 0;
    const grips = new AdventureGrips([swing], { onCatch: () => { caught += 1; } });
    grips.update(16, { canGrab: true });
    expect(caught).toBe(0);
    swing.update = function update() { this.hanging = true; }; // he catches it this frame
    grips.update(16, { canGrab: true });
    grips.update(16, { canGrab: true }); // still hanging: not caught again
    expect(caught).toBe(1);
  });

  it("lets none catch him while he's holding on to one, and lets go of all", () => {
    const zip = grip(), swing = grip(true);
    const grips = new AdventureGrips([zip, swing]);
    grips.update(16, { canGrab: true });
    expect(zip.calls).toEqual([['update', false]]);
    grips.release();
    expect(grips.hanging).toBe(false);
    grips.update(16, { canGrab: true });
    expect(zip.calls.at(-1)).toEqual(['update', true]);
  });
});

describe("level 1's Rope Run, over the maces", () => {
  it('has three swinging ropes, each one reached, and a pterodactyl hovering in each gap', async () => {
    const { WOOD_LEVEL } = await import('../src/data/adventure/wood.js');
    expect(WOOD_LEVEL.swings).toHaveLength(3);
    const routes = adventureRoutes(WOOD_LEVEL);
    for (const def of WOOD_LEVEL.swings) {
      const cells = swingFeetCells(swingOf(def, TILE), TILE).map(({ col, row }) => `${col},${row},h`);
      expect(cells.some((k) => routes.reached.has(k)), `rope at column ${def.col}`).toBe(true);
    }
    const hovers = WOOD_LEVEL.birds.filter((b) => b.kind === 'hover');
    expect(hovers).toHaveLength(2);
    // Each between two ropes' swings, at his height on them.
    const ropes = WOOD_LEVEL.swings.map((d) => d.col).sort((a, b) => a - b);
    hovers.forEach((bird, i) => {
      expect(bird.col).toBeGreaterThan(ropes[i]);
      expect(bird.col).toBeLessThan(ropes[i + 1]);
    });
  });

  it("has thorns on the root roof, so a fall from the ropes isn't a safe way past the maces", async () => {
    const { WOOD_LEVEL } = await import('../src/data/adventure/wood.js');
    const roofRow = 19;
    for (let col = 57; col <= 64; col++) expect(WOOD_LEVEL.map[roofRow - 1][col], `column ${col}`).toBe('^');
  });
});

describe("level 3's River Ropes, over the water before the boss", () => {
  it('has three ropes, all timed differently, with a pterodactyl flying its beat in each gap', async () => {
    const { WOOD_HEART_LEVEL: L } = await import('../src/data/adventure/wood3.js');
    expect(L.swings).toHaveLength(3);
    expect(new Set(L.swings.map((d) => d.periodMs)).size).toBe(3); // no two jumps timed alike
    const cols = L.swings.map((d) => d.col).sort((a, b) => a - b);
    const beats = L.birds.filter((b) => b.patrol && b.col > cols[0] && b.col < cols[2]);
    expect(beats).toHaveLength(2);
    beats.forEach((bird, i) => {
      expect(bird.col).toBeGreaterThan(cols[i]);
      expect(bird.col).toBeLessThan(cols[i + 1]);
    });
  });

  it('crosses the river on its own: with the islands over the water taken away, the ropes get him over', async () => {
    const { WOOD_HEART_LEVEL: L } = await import('../src/data/adventure/wood3.js');
    const river = (x) => x >= 155 && x <= 185;
    const map = L.map.map((row) => [...row].map((ch, x) => (ch === '=' && river(x) ? '.' : ch)).join(''));
    const traps = L.traps.filter((t) => !river(t.col));
    const bank = '187,33'; // the far bank, before the boss
    expect(adventureRoutes({ ...L, map, traps }).reached.has(bank)).toBe(true);
    // And only by all three: without any one, he can't.
    for (const skip of L.swings) {
      const swings = L.swings.filter((d) => d !== skip);
      expect(adventureRoutes({ ...L, map, traps, swings }).reached.has(bank), `without the rope at ${skip.col}`).toBe(false);
    }
  });
});
