// Wings of the Storm, the Storm Owl's chase (data/adventure/autumn3.js, data/adventure/owl.js).
import { describe, expect, it } from 'vitest';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';

describe('Wings of the Storm: the Storm Owl\'s chase', () => {
  const layout = readAdventureMap(AUTUMN_STORM_LEVEL.map);
  const portal = AUTUMN_STORM_LEVEL.map.findIndex((row) => row.includes('E'));
  const portalCol = AUTUMN_STORM_LEVEL.map[portal].indexOf('E');
  it('has the owl chase him between the start and the portal', () => {
    const { from, to } = AUTUMN_STORM_LEVEL.owl;
    expect(from).toBeGreaterThan(2); // after he's set off
    expect(from).toBeLessThan(to);
    expect(to).toBeLessThan(portalCol); // it's gone before he leaves
    expect(to).toBeLessThan(layout.cols);
  });
  it('has no oak left in it', () => {
    expect(AUTUMN_STORM_LEVEL.giant).toBeUndefined();
  });
});
