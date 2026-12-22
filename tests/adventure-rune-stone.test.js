// The owner's rune stone (data/adventure/rocks.js, RUNE_STONE; prepared by tools/adventure-rune-stone.mjs):
// the stone the Storm Owl crashes into in its fights, whole, cracked, and its chunks flying off.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { RUNE_STONE } from '../src/data/adventure/rocks.js';
import { mapBuilder } from '../src/data/adventure/mapBuilder.js';
import { AUTUMN_STORM_LEVEL } from '../src/data/adventure/autumn3.js';
import { placeStones } from '../src/systems/adventure/owlFights.js';

const dir = new URL(`../public/${RUNE_STONE.path}/`, import.meta.url);
const info = JSON.parse(readFileSync(new URL('rune-stone.json', dir), 'utf8'));

describe('the rune stone', () => {
  it('has its whole and cracked looks, each with its foot, and the chunks cut off the cracked one', () => {
    for (const look of ['whole', 'cracked']) {
      expect(existsSync(new URL(`${look}.png`, dir)), look).toBe(true);
      const { w, h, foot } = info.parts[look];
      expect(foot.x).toBeGreaterThan(0); expect(foot.x).toBeLessThan(w);
      expect(foot.y).toBeGreaterThan(h * 0.9); // at the bottom of its stone
    }
    expect(info.chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of info.chunks) {
      expect(existsSync(new URL(`${chunk.key}.png`, dir)), chunk.key).toBe(true);
      expect(chunk.y).toBeLessThan(info.parts.cracked.h * 0.9); // drawn flying, in the air
    }
  });

  it('is shown no bigger than drawn, about a rock\'s three columns wide', () => {
    expect(RUNE_STONE.scale).toBeLessThanOrEqual(1);
    expect(info.parts.whole.w * RUNE_STONE.scale).toBeGreaterThan(64 * 2.5);
  });

  it('is a rock with its look, for a level', () => {
    const b = mapBuilder(20, 10).ground(0, 19, 8).rock([{ cols: [5, 7], rows: [5, 7] }], { look: 'rune' });
    expect(b.rocks()[0].look).toBe('rune');
  });

  it('stands in every place the owl\'s ram can crash, in Wings of the Storm', () => {
    const { rocks, owl } = AUTUMN_STORM_LEVEL;
    for (const { left, right } of owl.fights.slice(1)) {
      const stones = placeStones(rocks, left, right);
      expect(stones.length).toBeGreaterThan(0);
      for (const [c0] of stones) expect(rocks.find((r) => r.parts[0].cols[0] === c0).look).toBe('rune');
    }
    expect(AUTUMN_STORM_LEVEL.hiddenTiles.length).toBeGreaterThan(0); // their tops not drawn over them
  });
});
