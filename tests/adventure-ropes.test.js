// Ropes the cat hangs from (data/adventure/ropes.js, systems/adventure/ropes.js), the route checker's
// ropes (systems/adventureRoutes.js), and Wings of the Storm's ropes (data/adventure/autumn3.js).
import { describe, expect, it } from 'vitest';
import { HANG, ROPE, ROPE_KNOT_HEIGHT, ROPE_POSTS } from '../src/data/adventure/ropes.js';
import { clampAlong, crosses, dropAt, give, hangCells, hopUpCells, restY, ropeLength, ropePoints, ropeProblems, ropeSpan, ropeY, settled, slideWay, stepDip, stepSlide, stepSwing, swungCentre, tieHeight } from '../src/systems/adventure/ropes.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { TILE, checkAdventureLevel, readAdventureMap } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { BATTLE_CATS, ROPE_GRIP } from '../src/data/adventure/heroes.js';
import { existsSync } from 'node:fs';

describe('a rope\'s shape', () => {
  const span = ropeSpan({ from: [10, 14], to: [20, 14] }, 'autumn');

  it('is tied to its posts at their tie points, the right post flipped', () => {
    const post = ROPE_POSTS.autumn.short;
    const lean = post.tie.x - post.w / 2;
    expect(span.x1).toBe(10 * TILE + TILE / 2 + lean);
    expect(span.x2).toBe(20 * TILE + TILE / 2 - lean);
    expect(span.y1).toBe(15 * TILE - tieHeight('autumn'));
    expect(span.y2).toBe(span.y1);
  });

  it('reads its ends either way round', () => {
    expect(ropeSpan({ from: [20, 14], to: [10, 14] }, 'autumn')).toEqual(span);
  });

  it('can be tied high, to a tall pole, its rope tied in the pole\'s middle', () => {
    const tall = ropeSpan({ from: [10, 14, 'tall'], to: [20, 14] }, 'autumn');
    const pole = ROPE_POSTS.autumn.tall;
    expect(tall.x1).toBe(10 * TILE + TILE / 2 + pole.tie.x - pole.w / 2);
    expect(tall.y1).toBe(15 * TILE - (pole.h - pole.tie.y));
    expect(tall.y1).toBeLessThan(span.y1 - 3 * TILE);
    expect(tall.y2).toBe(span.y2);
  });

  it('is tied with a knot, at a set height, in a world with no post picture', () => {
    expect(tieHeight('wood')).toBe(ROPE_KNOT_HEIGHT.short);
    expect(tieHeight('wood', 'tall')).toBe(ROPE_KNOT_HEIGHT.tall);
    const knotted = ropeSpan({ from: [10, 14], to: [20, 14] }, 'wood');
    expect(knotted.x1).toBe(10 * TILE + TILE / 2);
  });

  it('sags in the middle, a share of its span, never more than its most', () => {
    expect(span.sag).toBeCloseTo(ROPE.sagShare * (span.x2 - span.x1));
    expect(ropeSpan({ from: [0, 14], to: [60, 14] }, 'autumn').sag).toBe(ROPE.sagMax);
    expect(ropeSpan({ from: [10, 14], to: [20, 14], sag: 5 }, 'autumn').sag).toBe(5);
    const middle = (span.x1 + span.x2) / 2;
    expect(restY(span, span.x1)).toBeCloseTo(span.y1);
    expect(restY(span, span.x2)).toBeCloseTo(span.y2);
    expect(restY(span, middle)).toBeCloseTo(span.y1 + span.sag);
  });

  it('dips under his weight: most in the middle, none at the posts', () => {
    const middle = (span.x1 + span.x2) / 2;
    expect(give(span, middle)).toBeCloseTo(1);
    expect(give(span, span.x1)).toBe(0);
    expect(ropeY(span, middle, middle, 30) - restY(span, middle)).toBeCloseTo(30);
    const nearEnd = span.x1 + 40;
    expect(ropeY(span, nearEnd, nearEnd, 30) - restY(span, nearEnd)).toBeLessThan(15);
    expect(ropeY(span, span.x1, middle, 30)).toBeCloseTo(span.y1);
    expect(ropeY(span, span.x2, middle, 30)).toBeCloseTo(span.y2);
    // Away from him it hangs lower than resting too, but less than under him.
    const quarter = span.x1 + (span.x2 - span.x1) / 4;
    expect(ropeY(span, quarter, middle, 30)).toBeGreaterThan(restY(span, quarter));
    expect(ropeY(span, quarter, middle, 30) - restY(span, quarter)).toBeLessThan(30);
  });

  it('is drawn through points from end to end, as long as its curve', () => {
    const points = ropePoints(span, span.x1, 0);
    expect(points[0].x).toBeCloseTo(span.x1);
    expect(points.at(-1).x).toBeCloseTo(span.x2);
    for (let i = 1; i < points.length; i++) expect(points[i].x - points[i - 1].x).toBeLessThanOrEqual(ROPE.segmentPx);
    expect(ropeLength(span)).toBeGreaterThan(span.x2 - span.x1);
    expect(ropeLength(span)).toBeLessThan((span.x2 - span.x1) * 1.05);
  });
});

describe('hanging from a rope', () => {
  const span = ropeSpan({ from: [10, 14], to: [20, 14] }, 'autumn');
  const middle = (span.x1 + span.x2) / 2;
  const y = restY(span, middle);

  it('is caught as his paws cross it, rising or falling, even fast', () => {
    const at = { inset: HANG.endInset, margin: HANG.catchMargin };
    expect(crosses(span, middle, y - 30, y + 10, at)).toBe(true); // falling past it
    expect(crosses(span, middle, y + 40, y - 5, at)).toBe(true); // jumping up past it
    expect(crosses(span, middle, y - 80, y + 2200 / 60, at)).toBe(true); // falling as fast as he can, one frame
    expect(crosses(span, middle, y + 60, y + 30, at)).toBe(false); // under it
    expect(crosses(span, middle, y - 60, y - 30, at)).toBe(false); // over it
  });

  it('is never caught at a post', () => {
    const at = { inset: HANG.endInset, margin: HANG.catchMargin };
    expect(crosses(span, span.x1 + 5, span.y1 - 10, span.y1 + 10, at)).toBe(false);
    expect(crosses(span, span.x2 - 5, span.y2 - 10, span.y2 + 10, at)).toBe(false);
  });

  it('stops him short of the posts', () => {
    expect(clampAlong(span, span.x1 - 100, HANG.endInset)).toBe(span.x1 + HANG.endInset);
    expect(clampAlong(span, span.x2 + 100, HANG.endInset)).toBe(span.x2 - HANG.endInset);
    expect(clampAlong(span, middle, HANG.endInset)).toBe(middle);
  });

  it('gives as he catches it, bounces back past his weight, and settles', () => {
    let rope = { dip: 0, speed: ROPE.catchMax };
    let deepest = 0, after = Infinity;
    for (let t = 0; t < 4000; t += 16) {
      rope = stepDip(rope, ROPE.loadDip, 16);
      deepest = Math.max(deepest, rope.dip);
      if (deepest > ROPE.loadDip) after = Math.min(after, rope.dip);
    }
    expect(deepest).toBeGreaterThan(ROPE.loadDip); // it gives further than his weight...
    expect(after).toBeLessThan(ROPE.loadDip); // ...springs back up past it...
    expect(settled(rope, ROPE.loadDip)).toBe(true); // ...and settles
  });

  it('flicks up as he hops off, and settles level', () => {
    let rope = { dip: ROPE.loadDip, speed: ROPE.hopFlick };
    let highest = Infinity;
    for (let t = 0; t < 5000; t += 16) {
      rope = stepDip(rope, 0, 16);
      highest = Math.min(highest, rope.dip);
    }
    expect(highest).toBeLessThan(0);
    expect(settled(rope, 0)).toBe(true);
  });

  it('isn\'t thrown by a slow frame', () => {
    const rope = stepDip({ dip: 0, speed: ROPE.catchMax }, ROPE.loadDip, 200);
    expect(Math.abs(rope.dip)).toBeLessThan(ROPE.loadDip * 3);
  });

  it('lets him hop up a few cells (a hop, then his double jump)', () => {
    expect(hopUpCells(HANG.hopShare)).toBeGreaterThanOrEqual(2);
    expect(hopUpCells(HANG.hopShare)).toBeLessThan(hopUpCells(1));
  });

  it('hangs him in a column all along it, his feet under it', () => {
    const cells = hangCells(span, { inset: HANG.endInset, hangDepth: 96 });
    expect(cells.map((c) => c.col)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19]);
    for (const { col, row } of cells) expect((row + 1) * TILE).toBeGreaterThanOrEqual(ropeY(span, col * TILE + 32, col * TILE + 32, ROPE.loadDip) + 96);
  });
});

describe('sliding along a rope, as a zip line', () => {
  const level = ropeSpan({ from: [10, 14], to: [20, 14] }, 'autumn');
  const down = ropeSpan({ from: [10, 10, 'tall'], to: [24, 14] }, 'autumn');
  it('slides down a sloping rope, whichever way he came', () => {
    expect(slideWay(down, -500, -1, HANG.slide)).toBe(1);
    expect(slideWay(ropeSpan({ from: [10, 14], to: [24, 10, 'tall'] }, 'autumn'), 500, 1, HANG.slide)).toBe(-1);
  });
  it('along a level rope, goes the way he was going, or faces', () => {
    expect(slideWay(level, 300, 1, HANG.slide)).toBe(1);
    expect(slideWay(level, -300, 1, HANG.slide)).toBe(-1);
    expect(slideWay(level, 0, -1, HANG.slide)).toBe(-1);
  });
  it('speeds up downhill and slows uphill, within its limits', () => {
    const middle = (down.x1 + down.x2) / 2;
    expect(dropAt(down, middle, 1)).toBeGreaterThan(0);
    expect(dropAt(down, middle, -1)).toBeLessThan(0);
    let speed = HANG.slide.start;
    for (let t = 0; t < 3000; t += 16) speed = stepSlide(speed, 0.5, 16, HANG.slide);
    expect(speed).toBe(HANG.slide.max);
    for (let t = 0; t < 3000; t += 16) speed = stepSlide(speed, -0.5, 16, HANG.slide);
    expect(speed).toBe(HANG.slide.min); // never stops: he always reaches the end
  });
  it('lets the route checker slide all the way down a sloping rope', () => {
    const map = mapBuilder(40, 20).ground(0, 39, 15).gap(8, 30).island(5, 7, 10).island(29, 31, 13)
      .put(2, 14, '@').put(36, 14, 'E').rope([7, 9, 'tall'], [29, 12, 'tall'], { sag: 10 });
    const routes = adventureRoutes({ world: 'autumn', map: map.rows(), ropes: map.ropes() });
    const hung = [...routes.reached].filter((k) => k.endsWith(',h')).map((k) => Number(k.split(',')[0]));
    expect(Math.max(...hung)).toBeGreaterThan(25); // all the way down
  });
});

// A gap too wide to jump, with spikes in it, and a rope across.
function ropeLevel({ rope = true } = {}) {
  const level = mapBuilder(40, 20).ground(0, 39, 15).gap(8, 25)
    .island(5, 7, 10).put(2, 14, '@').put(36, 14, 'E');
  if (rope) level.rope([7, 9], [26, 14], { sag: 20 });
  return { world: 'autumn', map: level.rows(), ropes: level.ropes() };
}

describe('the route checker\'s ropes', () => {
  it('crosses a gap on a rope it couldn\'t jump', () => {
    expect(adventureRoutes(ropeLevel({ rope: false })).portal).toBe(false);
    const routes = adventureRoutes(ropeLevel());
    expect(routes.portal).toBe(true);
    expect([...routes.reached].some((k) => k.endsWith(',h'))).toBe(true);
    expect(routes.blindEdges).toEqual([]); // the rope ahead counts as somewhere to go
  });

  it('checks a level\'s ropes: posts on something, in empty cells, the rope clear of the ground', () => {
    expect(checkAdventureLevel(ropeLevel())).toEqual([]);
    const floating = { ...ropeLevel(), ropes: [{ from: [12, 5], to: [20, 5] }] };
    expect(ropeProblems(floating, readAdventureMap(floating.map).tiles)).toEqual([
      'rope 1\'s post at column 12, row 5 isn\'t standing on anything',
      'rope 1\'s post at column 20, row 5 isn\'t standing on anything',
    ]);
    const throughHill = mapBuilder(40, 20).ground(0, 39, 15).ground(15, 17, 12).put(2, 14, '@').put(36, 14, 'E').rope([5, 14], [30, 14]);
    const level = { world: 'autumn', map: throughHill.rows(), ropes: throughHill.ropes() };
    expect(ropeProblems(level, readAdventureMap(level.map).tiles)[0]).toMatch(/runs into the ground/);
  });

  it('won\'t put a post where something already is', () => {
    expect(() => mapBuilder(10, 10).put(2, 3, 'o').rope([2, 3], [8, 3])).toThrow(/post/);
    expect(() => mapBuilder(10, 10).rope([2, 3, 'high'], [8, 3])).toThrow(/tall/);
  });
});

describe('Wings of the Storm\'s ropes', () => {
  const routes = adventureRoutes(AUTUMN_STORM_LEVEL);
  it('has its ropes, a good level, every rope reached all along (but where it\'s broken)', () => {
    expect(AUTUMN_STORM_LEVEL.ropes.length).toBeGreaterThan(0);
    expect(checkAdventureLevel(AUTUMN_STORM_LEVEL)).toEqual([]);
    const hung = [...routes.reached].filter((k) => k.endsWith(',h')).map((k) => Number(k.split(',')[0]));
    for (const { from, to, gaps = [] } of AUTUMN_STORM_LEVEL.ropes) {
      for (let c = Math.min(from[0], to[0]) + 1; c < Math.max(from[0], to[0]); c++) {
        if (gaps.some(([a, b]) => c >= a && c <= b)) expect(hung).not.toContain(c);
        else expect(hung).toContain(c);
      }
    }
  });
  it('can still be finished, with nothing out of reach and no blind drops', () => {
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
  });
  it('names a place to start at its rope, in development', () => {
    expect(AUTUMN_STORM_LEVEL.places.owlRope).toBeDefined();
  });
});

describe('the cat on a rope', () => {
  it('has his own rope moves in both looks, and a body for hanging that starts under the rope', () => {
    for (const look of ['pawsCat', 'pawsCatArmed']) {
      const { anims, hitboxes, folder } = BATTLE_CATS[look];
      for (const role of ['ropeGrab', 'ropeHang']) {
        const { file, frames } = anims[role];
        for (let i = 1; i <= frames; i++) expect(existsSync(`public/assets/sprites/${folder}/${file}-${i}.png`)).toBe(true);
      }
      expect(hitboxes.hang.y).toBeGreaterThan(ROPE_GRIP);
      expect(hitboxes.hang.w).toBe(hitboxes.run.w); // as wide, so his middle stays put as he catches it
    }
  });
});

describe('his swing from the rope', () => {
  const { swing } = HANG;
  it('hangs him straight under his paws, and swings his feet the way he was going', () => {
    expect(swungCentre(100, 50, 80, 0)).toEqual({ x: 100, y: 130 });
    expect(swungCentre(100, 50, 80, -0.2).x).toBeGreaterThan(100); // a negative angle: his body to the right
  });

  it('dies down calmly after a catch at full speed: one swing over, then small', () => {
    const kick = swing.maxAngle;
    let state = { angle: 0, speed: (-kick * 2 * Math.PI) / swing.period };
    let widest = 0, widestLater = 0;
    for (let t = 0; t < 4000; t += 16) {
      state = stepSwing(state, 0, 16, swing);
      if (t < 1000) widest = Math.max(widest, Math.abs(state.angle));
      if (t > 2000) widestLater = Math.max(widestLater, Math.abs(state.angle));
    }
    expect(widest).toBeLessThan(0.3); // never more than about 17 degrees
    expect(widestLater).toBeLessThan(widest / 4);
  });

  it('isn\'t thrown by a slow frame', () => {
    const state = stepSwing({ angle: 0.2, speed: 0 }, 0, 200, swing);
    expect(Math.abs(state.angle)).toBeLessThan(0.2);
  });

  it('leans him back only a little, even at his top speed', () => {
    expect(swing.lean).toBeLessThan(0.2); // about 9 degrees
  });
});
