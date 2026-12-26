import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { BITER_KINDS, TRAPS, TRAP_KINDS } from '../src/data/adventure/traps.js';
import { ADVENTURE_ART, adventurePath } from '../src/data/adventure/index.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { biterAt, biterBite, biterFacing, biterPeriod, biterTop, capTopAt, landsOnCap } from '../src/systems/adventure/biterLogic.js';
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

  it('sees him land on its cap from above, anywhere on its dome, and only on it', () => {
    const r = mushroom;
    const base = 1000, x = 500, frame = r.order.calm[0];
    const peak = capTopAt(0, base, frame, r);
    const rim = capTopAt(r.cap.half, base, frame, r);
    expect(rim - peak).toBe(r.cap.drop); // a dome: lower at its rim
    expect(capTopAt(r.cap.half + 1, base, frame, r)).toBe(null);
    const body = (left, top) => ({ prevBottom: top - 5, bottom: top + 6, vy: 400, left, right: left + 60 });
    // Over its middle: on its peak.
    expect(landsOnCap(body(x - 30, peak), x, base, frame, r)).toBe(true);
    expect(landsOnCap({ ...body(x - 30, peak), vy: -400 }, x, base, frame, r)).toBe(false); // jumping up past it
    expect(landsOnCap({ ...body(x - 30, peak), prevBottom: peak + 30 }, x, base, frame, r)).toBe(false); // already below its top
    // His body over its edge (his middle past it): he lands there, lower down the dome, not in the air over it.
    const edge = x + r.cap.half - 20; // his body's left side, 20 px in from the rim
    const there = capTopAt(r.cap.half - 20, base, frame, r);
    expect(there).toBeGreaterThan(peak);
    expect(landsOnCap(body(edge, there), x, base, frame, r)).toBe(true);
    expect(landsOnCap(body(edge, peak), x, base, frame, r)).toBe(false); // at the peak's height there, he's still in the air
    // A toe on its rim doesn't count; beside it, nothing.
    expect(landsOnCap(body(x + r.cap.half - r.cap.overlap + 2, rim), x, base, frame, r)).toBe(false);
    expect(landsOnCap(body(x + r.cap.half + 10, rim), x, base, frame, r)).toBe(false);
  });

  it('has the dome its picture shows, column by column', async () => {
    const r = mushroom;
    const { data, info } = await sharp(`public/${adventurePath('wood', r.frames[r.order.calm[0]])}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: W, height: H } = info;
    const drawnTop = (x) => {
      for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] >= 128) return y;
      return null;
    };
    for (const dx of [-45, -30, -15, 0, 15, 30, 45]) {
      const col = Math.round(W / 2 + dx);
      const shown = drawnTop(col);
      const dome = capTopAt(dx, H, r.order.calm[0], r) - r.cap.dip;
      expect(Math.abs(shown - dome), `dx ${dx}: picture ${shown}, data ${dome}`).toBeLessThan(6);
    }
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

