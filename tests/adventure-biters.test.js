import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { BITER_KINDS, TRAPS, TRAP_KINDS } from '../src/data/adventure/traps.js';
import { ADVENTURE_ART, adventurePath } from '../src/data/adventure/index.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { biterAt, biterBite, biterFacing, biterPeriod, biterTop, landsOnTop } from '../src/systems/adventure/biterLogic.js';
import { trapProblems } from '../src/systems/adventure/trapLogic.js';
import { checkAdventureLevel, readAdventureMap } from '../src/systems/adventureMap.js';

const flower = TRAPS.wood.flower;
const mushroom = TRAPS.wood.angryMushroom;

describe('the biting traps', () => {
  it('are kinds of trap, with a way to stand or bounce on them', () => {
    for (const kind of BITER_KINDS) {
      expect(TRAP_KINDS).toContain(kind);
      const r = TRAPS.wood[kind];
      expect(Boolean(r.stand) !== Boolean(r.cap), kind).toBe(true); // a ledge to ride, or a cap to bounce off
    }
  });

  for (const kind of BITER_KINDS) {
    const r = TRAPS.wood[kind];

    it(`${kind}: is calm and safe, then warns, then bites, then closes, round and round`, () => {
      expect(biterAt(0, r)).toMatchObject({ phase: 'calm', safe: true, bites: false });
      expect(biterAt(r.closedMs + 1, r)).toMatchObject({ phase: 'warn', safe: true, bites: false });
      expect(biterAt(r.closedMs + r.warnMs + 1, r)).toMatchObject({ phase: 'open', safe: false, bites: true });
      expect(biterAt(r.closedMs + r.warnMs + r.openMs + 1, r)).toMatchObject({ phase: 'closing', safe: true, bites: false });
      expect(biterAt(biterPeriod(r) + 1, r).phase).toBe('calm');
      expect(biterAt(-1, r).phase).toBe('closing'); // a time before its start wraps round
    });

    it(`${kind}: shows each part's frames in turn`, () => {
      const shown = (from, ms) => {
        const frames = new Set();
        for (let t = 0; t < ms; t += 10) frames.add(biterAt(from + t, r).frame);
        return [...frames].sort();
      };
      expect(shown(0, r.closedMs)).toEqual([...new Set(r.order.calm)].sort());
      expect(shown(r.closedMs, r.warnMs)).toEqual([...new Set(r.order.warn)].sort());
      expect(shown(r.closedMs + r.warnMs, r.openMs)).toEqual([...new Set(r.order.open)].sort());
      expect(shown(r.closedMs + r.warnMs + r.openMs, r.closingMs)).toEqual([...new Set(r.order.closing)].sort());
    });

    it(`${kind}: gives a fair warning, long enough to get off`, () => {
      expect(r.warnMs).toBeGreaterThanOrEqual(500);
    });

    it(`${kind}: bites in front of its mouth, on the side it faces, not at its feet`, () => {
      const frame = r.order.open[0];
      const right = biterBite(500, 1000, frame, 1, r);
      const left = biterBite(500, 1000, frame, -1, r);
      expect(right.right).toBeGreaterThan(500 + r.size.w / 3);
      expect(left.left).toBeLessThan(500 - r.size.w / 3);
      expect(right.left + left.right).toBeCloseTo(1000); // mirrored round its middle
      expect(right.top).toBe(1000 - r.tops[frame]);
      expect(right.bottom).toBe(1000 - r.biteBottom);
      expect(r.biteBottom).toBeGreaterThan(0); // the grass and stones don't bite
    });

    it(`${kind}: has its 8 frames listed and prepared, all one size`, async () => {
      expect(r.frames).toHaveLength(8);
      expect(r.tops).toHaveLength(8);
      for (const frame of r.frames) {
        expect(ADVENTURE_ART.wood, frame).toContain(frame);
        const file = `public/${adventurePath('wood', frame)}`;
        expect(existsSync(file), frame).toBe(true);
        const { width, height } = await sharp(file).metadata();
        expect({ w: width, h: height }, frame).toEqual(r.size);
      }
    });
  }

  it('turn toward the cat', () => {
    expect(biterFacing(100, 200)).toBe(-1);
    expect(biterFacing(300, 200)).toBe(1);
  });

  it('must stand on the ground', () => {
    const level = (row) => {
      const traps = mapBuilder(20, 10).ground(0, 19, 9).trap('angryMushroom', 5, row).traps();
      return { world: 'wood', map: mapBuilder(20, 10).ground(0, 19, 9).rows(), traps };
    };
    const floating = level(4), standing = level(8);
    expect(trapProblems(floating, readAdventureMap(floating.map)).join()).toMatch(/isn't standing on anything/);
    expect(trapProblems(standing, readAdventureMap(standing.map))).toEqual([]);
  });
});

describe('the angry flower', () => {
  it('has a bud about as tall as Pix, rising and falling as it breathes', () => {
    const tops = flower.order.calm.map((f) => biterTop(500, 1000, f, flower.stand, flower).top);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0);
    for (const top of tops) expect(1000 - top).toBeGreaterThan(100);
  });
});

describe('the angry mushroom', () => {
  it('bounces him higher than a jump', () => {
    expect(mushroom.bounce).toBeLessThan(-1104); // a normal jump's speed up
  });

  it("keeps the owner's colours: only a kind with `art.recolor` is recoloured", () => {
    expect(mushroom.art.recolor).toBeUndefined();
  });

  it('sees him land on its cap from above, and only over it', () => {
    const top = biterTop(500, 1000, 0, mushroom.cap, mushroom);
    const falling = { prevBottom: top.top - 5, bottom: top.top + 6, vy: 400, x: 500 };
    expect(landsOnTop(falling, top)).toBe(true);
    expect(landsOnTop({ ...falling, vy: -400 }, top)).toBe(false); // jumping up past it
    expect(landsOnTop({ ...falling, x: top.right + 10 }, top)).toBe(false); // beside it
    expect(landsOnTop({ ...falling, prevBottom: top.top + 30 }, top)).toBe(false); // already below its top
  });
});

describe("the biting traps' test level", () => {
  it('has its traps placed sensibly', async () => {
    const { BITERS_TEST } = await import('../src/data/adventure/bitersTest.js');
    expect(BITERS_TEST.traps.filter((t) => t.kind === 'flower')).toHaveLength(6);
    expect(BITERS_TEST.traps.filter((t) => t.kind === 'angryMushroom')).toHaveLength(1);
    expect(trapProblems(BITERS_TEST, readAdventureMap(BITERS_TEST.map))).toEqual([]);
    expect(checkAdventureLevel(BITERS_TEST)).toEqual([]);
  });
});

describe('the spore buds', () => {
  it("open into the angry mushroom's look, a frame it has", async () => {
    const { SPORE_BUD } = await import('../src/systems/adventure/sporeBuds.js');
    const { kind, frame } = SPORE_BUD.opensAs;
    expect(BITER_KINDS).toContain(kind);
    expect(TRAPS.wood[kind].frames[frame]).toBeTruthy();
  });
});
