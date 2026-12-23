import { describe, expect, it } from 'vitest';
import { FISH, FISH_WARN, fishAt, fishWarnPlace, fishWarning } from '../src/data/adventure/fish.js';

// A fish shows coming before each leap (the owner couldn't see one coming): its warning runs over
// the last FISH_WARN.warnMs before it leaps, and never while it's out of the water.
describe('A fish\'s warning before it leaps', () => {
  const fish = { col: 10, rise: 4, across: 1, phaseMs: 0 };
  const cycle = FISH.leapMs + FISH.restMs;

  it('runs from 0 to 1 over the time just before each leap', () => {
    expect(fishWarning(fish, cycle - FISH_WARN.warnMs - 1)).toBeNull();
    expect(fishWarning(fish, cycle - FISH_WARN.warnMs)).toBeCloseTo(0);
    expect(fishWarning(fish, cycle - FISH_WARN.warnMs / 2)).toBeCloseTo(0.5);
    expect(fishWarning(fish, 2 * cycle - 1)).toBeCloseTo(1, 2);
  });

  it('never shows while the fish is out of the water', () => {
    for (let ms = 0; ms < 3 * cycle; ms += 50) {
      if (fishAt(fish, ms, 1000, 64)) expect(fishWarning(fish, ms), `at ${ms} ms`).toBeNull();
    }
  });

  it('rises under the surface to where the leap starts', () => {
    const start = fishAt(fish, cycle, 1000, 64);
    const end = fishWarnPlace(fish, 1, 1000, 64);
    expect(end.x).toBeCloseTo(start.x);
    expect(fishWarnPlace(fish, 0, 1000, 64).y).toBeGreaterThan(end.y);
    expect(end.y).toBeGreaterThan(1000); // still under the water
  });
});
