import { describe, expect, it } from 'vitest';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { SIDI_TEST } from '../src/data/adventure/sidiTest.js';
import { GUNNERS } from '../src/data/adventure/gunners.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';

// The owner's choice (2026-12-25): the elf archer is the Wood world's only gunner, no gun cats left.
describe('the elf archer', () => {
  it('is every gunner in the Wood world, and in Sidi\'s test level', () => {
    const levels = [...ADVENTURE_LEVELS.filter((l) => l.id.startsWith('wood')), SIDI_TEST];
    for (const level of levels) {
      const gunners = readAdventureMap(level.map).objects.filter((o) => o.type === 'gunner');
      for (const g of gunners) expect(g.kind, level.id).toBe('elfArcher');
    }
    const gunCats = ['blaster', 'raygun', 'rifle'];
    for (const level of [...ADVENTURE_LEVELS, SIDI_TEST]) {
      expect(readAdventureMap(level.map).objects.some((o) => gunCats.includes(o.kind)), level.id).toBe(false);
    }
  });

  it('leaves a short, fading streak behind his arrow, so it can be seen', () => {
    const { trail } = GUNNERS.elfArcher;
    expect(trail.lifeMs).toBeGreaterThan(0);
    expect(trail.lifeMs).toBeLessThanOrEqual(400); // a streak, not a rope
    expect(trail.everyMs).toBeGreaterThanOrEqual(10); // few dots: the Mac is slow
    expect(trail.alpha).toBeLessThanOrEqual(1);
  });
});
