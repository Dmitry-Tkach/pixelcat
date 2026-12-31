import { describe, expect, it, vi } from 'vitest';
import { MOVEMENT } from '../src/config/gameConfig.js';
import { CAVES_DEEP_LEVEL } from '../src/data/adventure/caves1.js';
import { ADVENTURE_HERO, ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { AdventureThornThrow } from '../src/systems/adventure/AdventureThornThrow.js';
import { ONE_WAY, TILE, readAdventureLevel } from '../src/systems/adventureMap.js';
import { THORN_THROW, thornBed, thornLanding, throwArc } from '../src/systems/adventure/thornThrow.js';

vi.mock('phaser', () => ({ default: {} }));

const GRAVITY = MOVEMENT.GRAVITY * ADVENTURE_HERO.jump.airSpeed ** 2;

// Every bed of thorns standing on the ground, in every level (those at a pit's bottom are a fall out instead).
const beds = [...ADVENTURE_LEVELS, CAVES_DEEP_LEVEL].flatMap((level) => {
  const layout = readAdventureLevel(level);
  const spikes = new Set(layout.objects.filter((o) => o.type === 'spike').map(({ col, row }) => `${col},${row}`));
  const all = [...spikes].map((cell) => cell.split(',').map(Number)).map(([col, row]) => thornBed(spikes, col, row));
  return [...new Map(all.map((bed) => [`${bed.row},${bed.from}`, bed])).values()]
    .filter((bed) => !(level.pitThorns ?? []).some((t) => t.row === bed.row && bed.from >= t.from && bed.to <= t.to))
    .map((bed) => [`${level.id} row ${bed.row}, cells ${bed.from} to ${bed.to}`, { layout, spikes, bed }]);
});

describe('a hit on thorns', () => {
  it.each(beds)('throws him clear of them: %s', (_name, { layout, spikes, bed }) => {
    for (let col = bed.from; col <= bed.to; col++) {
      for (const stoodX of [(bed.from - 1) * TILE, (bed.to + 2) * TILE]) {
        const to = thornLanding(layout, spikes, { col, row: bed.row }, stoodX);
        const c = Math.floor(to.x / TILE);
        expect(c < bed.from || c > bed.to).toBe(true);
        if (!to.lands) continue;
        const r = to.feet / TILE - 1;
        expect(spikes.has(`${c},${r}`)).toBe(false);
        expect(layout.tiles[r + 1][c]).toBeGreaterThanOrEqual(0); // ground under him
        for (const above of [r, r - 1]) expect(layout.tiles[above][c] < 0 || ONE_WAY.has(layout.tiles[above][c])).toBe(true);
      }
    }
  });

  it('puts him back on the side he came from, so thorns are never a way past', () => {
    const [, first] = beds.find(([name]) => name.startsWith('wood-1 row 32'));
    const cell = { col: 16, row: 32 };
    expect(thornLanding(first.layout, first.spikes, cell, 14 * TILE)).toEqual({ x: 15 * TILE, feet: 30 * TILE, lands: true });
    expect(thornLanding(first.layout, first.spikes, cell, 19 * TILE)).toEqual({ x: 19 * TILE, feet: 30 * TILE, lands: true });
    // A block standing there: the other side.
    expect(thornLanding(first.layout, first.spikes, cell, 14 * TILE, ({ x }) => x > 17 * TILE).x).toBe(19 * TILE);
  });

  it('flies as a jump does, over the higher end', () => {
    const from = { x: 0, feet: 192 }, to = { x: 128, feet: 0 };
    const arc = throwArc(from, to, GRAVITY);
    expect(arc.at(0).x).toBe(from.x);
    expect(arc.at(0).feet).toBeCloseTo(from.feet);
    expect(arc.at(arc.ms)).toEqual(to);
    const heights = Array.from({ length: 101 }, (_, i) => arc.at((arc.ms * i) / 100).feet);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(-THORN_THROW.overPx - 0.01);
    expect(Math.min(...heights)).toBeLessThan(-THORN_THROW.overPx + 5);
  });

  it('flies him there past the pit\'s walls, then gives him back', () => {
    const [, { layout, spikes }] = beds.find(([name]) => name.startsWith('wood-1 row 32'));
    const body = {
      bottom: 33 * TILE, center: { x: 17 * TILE }, halfWidth: 23, height: 90, offset: { y: 46 }, sourceHeight: 113, gravity: { y: GRAVITY },
      checkCollision: { none: false }, setAllowGravity(on) { this.falls = on; }, reset(x, y) { cat.x = x; cat.y = y; },
    };
    const cat = { x: 17 * TILE, y: 0, scaleY: 0.8, displayOriginY: 85.5, body, onGround: true, hurtMs: 300, endSlide() {}, setFlipX() {} };
    const thrown = new AdventureThornThrow({}, cat, { layout, spikes, solids: [] });
    body.center.x = 14 * TILE;
    body.bottom = 30 * TILE;
    thrown.watch();
    body.center.x = 17 * TILE - 10;
    body.bottom = 33 * TILE;
    thrown.watch(); // on the thorns: not a safe place
    expect(thrown.stoodX).toBe(14 * TILE);
    thrown.start({ col: 16, row: 32 });
    expect(thrown.active && body.checkCollision.none).toBe(true);
    let frames = 0;
    while (thrown.active && frames < 100) { thrown.update(1000 / 60); frames += 1; }
    expect(frames).toBeLessThanOrEqual(Math.ceil((THORN_THROW.maxMs / 1000) * 60) + 1);
    expect(cat.x).toBe(15 * TILE);
    expect(cat.y + thrown.feetBelow).toBeCloseTo(30 * TILE);
    expect([body.checkCollision.none, body.falls, cat.hurtMs]).toEqual([false, true, 0]);
  });
});
