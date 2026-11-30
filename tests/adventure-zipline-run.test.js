// The zip-line run (the owner's wish, 2026-11-29): zip lines with obstacles (data/adventure/ropes.js,
// ROPE_OBSTACLES; their rules in systems/adventure/ropes.js): thorny knots to hop over, low branches not
// to hop under, gaps where the rope is broken to hop across. And mapBuilder's shifted(), which made room
// for it in Wings of the Storm.
import { describe, expect, it } from 'vitest';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { HANG, ROPE, ROPE_OBSTACLES } from '../src/data/adventure/ropes.js';
import { branchHit, crosses, hangCells, inGap, knotAt, piecePoints, ropeObstacles, ropePieces, ropeSpan, ropeY } from '../src/systems/adventure/ropes.js';
import { ROPE_GRIP } from '../src/data/adventure/heroes.js';
import { ADVENTURE_HERO } from '../src/data/adventure/index.js';
import { MOVEMENT } from '../src/config/gameConfig.js';
import { HERO_JUMP } from '../src/data/adventure/heroJump.js';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { TILE } from '../src/systems/adventureMap.js';

const DEF = { from: [10, 5, 'tall'], to: [30, 7, 'tall'], knots: [15], branches: [20], gaps: [[24, 25]] };
const span = ropeSpan(DEF, 'autumn'), obstacles = ropeObstacles(DEF);

describe('a zip line\'s obstacles', () => {
  it('are where the level puts them, by column', () => {
    expect(obstacles.knots).toEqual([15 * TILE + TILE / 2]);
    expect(obstacles.branches).toEqual([20 * TILE + TILE / 2]);
    expect(obstacles.gaps).toEqual([[24 * TILE, 26 * TILE]]);
  });

  it('a knot pricks his paws only as he reaches it', () => {
    const k = obstacles.knots[0];
    expect(knotAt(obstacles, k)).toBe(k);
    expect(knotAt(obstacles, k + ROPE_OBSTACLES.knot.reach - 1)).toBe(k);
    expect(knotAt(obstacles, k + ROPE_OBSTACLES.knot.reach + 5)).toBeNull();
  });

  it('a branch misses him hanging under it, and hits him if he hops there', () => {
    const x = obstacles.branches[0], rope = (at) => ropeY(span, at, at, ROPE.loadDip);
    const scale = ADVENTURE_HERO.scale, hang = { top: 42, h: 124 }; // his hanging body (heroes.js)
    const hanging = { left: x - 20, right: x + 20, top: rope(x) + (hang.top - ROPE_GRIP) * scale, bottom: rope(x) + (hang.top - ROPE_GRIP + hang.h) * scale };
    expect(branchHit(obstacles, hanging, rope)).toBeNull();
    // A hop off: up as far as his hop's speed carries him.
    const g = MOVEMENT.GRAVITY * HERO_JUMP.airSpeed ** 2, v = MOVEMENT.JUMP_VELOCITY * HERO_JUMP.airSpeed * Math.sqrt(HERO_JUMP.height) * HANG.hopShare;
    const rise = v ** 2 / (2 * g);
    const hopped = { ...hanging, top: hanging.top - rise, bottom: hanging.bottom - rise };
    expect(branchHit(obstacles, hopped, rope)).toEqual({ x });
    // Beside it, a hop is safe.
    const beside = { ...hopped, left: x + 80, right: x + 120 };
    expect(branchHit(obstacles, beside, rope)).toBeNull();
  });

  it('a gap: he can\'t catch the rope there, nor hang there, but can either side', () => {
    const [a, b] = obstacles.gaps[0], mid = (a + b) / 2, y = ropeY(span, mid, mid, 0);
    expect(inGap(obstacles, mid)).toBe(true);
    const catchAt = (x) => crosses(span, x, ropeY(span, x, x, 0) - 5, ropeY(span, x, x, 0) + 5, { inset: HANG.endInset, margin: HANG.catchMargin, obstacles });
    expect(catchAt(mid)).toBe(false);
    expect(catchAt(b + 30)).toBe(true);
    expect(catchAt(a - 30)).toBe(true);
    expect(y).toBeGreaterThan(0);
    const cols = hangCells(span, { inset: HANG.endInset, hangDepth: 120, obstacles }).map((c) => c.col);
    expect(cols).not.toContain(24);
    expect(cols).not.toContain(25);
    expect(cols).toContain(23);
    expect(cols).toContain(26);
  });

  it('is drawn in pieces between its gaps, their broken ends drooping', () => {
    const pieces = ropePieces(span, obstacles);
    expect(pieces).toEqual([[span.x1, 24 * TILE], [26 * TILE, span.x2]]);
    const left = piecePoints(span, 0, 0, pieces[0], ROPE_OBSTACLES.gap);
    expect(left[0].y).toBeCloseTo(ropeY(span, span.x1, 0, 0)); // at its post: tied, no droop
    expect(left.at(-1).y - ropeY(span, left.at(-1).x, 0, 0)).toBeCloseTo(ROPE_OBSTACLES.gap.droop); // its broken end
  });

  it('the level must put them between the posts', () => {
    expect(() => mapBuilder(40, 10).rope([2, 3], [12, 3], { knots: [20] })).toThrow(/between its posts/);
  });
});

describe('a shifted part of a level', () => {
  it('places everything that many columns on, rows as they are', () => {
    const b = mapBuilder(60, 10).ground(0, 59, 8);
    const s = b.shifted(20);
    s.put(2, 7, 'o').coins(3, 4, 7).island(5, 6, 5).trap('crusher', 8, 2).bird('diver', 9, 3, { wake: 4 })
      .rope([10, 6], [18, 6], { knots: [12], branches: [14], gaps: [[16, 16]] }).rock([{ cols: [30, 31], rows: [6, 7] }]).gap(35, 36);
    const map = b.rows();
    expect(map[7][22]).toBe('o');
    expect(map[7].slice(23, 25)).toBe('oo');
    expect(map[5].slice(25, 27)).toBe('==');
    expect(b.traps()).toEqual([{ kind: 'crusher', col: 28, row: 2 }]);
    expect(b.birds()).toEqual([{ kind: 'diver', col: 29, row: 3, wake: 24 }]);
    expect(b.ropes()[0]).toMatchObject({ from: [30, 6], to: [38, 6], knots: [32], branches: [34], gaps: [[36, 36]] });
    expect(b.rocks()[0].parts[0].cols).toEqual([50, 51]);
    expect(map[8][55]).toBe('.');
  });
});

describe('Wings of the Storm\'s zip-line run', () => {
  const run = AUTUMN_STORM_LEVEL.ropes.filter((r) => r.knots || r.branches || r.gaps);
  it('has three zip lines in a row, with knots, a branch and a gap', () => {
    expect(run).toHaveLength(3);
    expect(run.flatMap((r) => r.knots ?? []).length).toBeGreaterThanOrEqual(2);
    expect(run.some((r) => r.branches?.length)).toBe(true);
    expect(run.some((r) => r.gaps?.length)).toBe(true);
    for (let i = 1; i < run.length; i++) expect(run[i].from[0]).toBeGreaterThan(run[i - 1].to[0] - 1);
  });

  it('has a checkpoint just before it', () => {
    const checkpoints = AUTUMN_STORM_LEVEL.map.flatMap((row) => [...row].flatMap((ch, c) => (ch === 'C' ? [c] : [])));
    expect(checkpoints.some((c) => c <= run[0].from[0] + 3 && c >= run[0].from[0] - 3)).toBe(true);
  });
});

describe('the zip lines\' fairness (the review, 2026-11-30)', () => {
  it('leaves room between a branch and a knot after it: time to pass under, then hop', () => {
    for (const rope of AUTUMN_STORM_LEVEL.ropes) {
      for (const b of rope.branches ?? []) for (const k of rope.knots ?? []) if (k > b) expect(k - b, `rope at ${rope.from[0]}`).toBeGreaterThanOrEqual(6);
    }
  });
});
