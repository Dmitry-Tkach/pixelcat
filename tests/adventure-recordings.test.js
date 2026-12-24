import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { ADVENTURE_RECORDINGS } from '../src/data/adventure/recordings.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';

// The adventure's recorded music (data/adventure/recordings.js): each tune's copy is there for the game
// to play, smaller than the owner's file, and every scene's tune is one of them.
describe('the adventure: recorded music', () => {
  it('has each copy the game plays, made smaller', () => {
    for (const { source, file } of Object.values(ADVENTURE_RECORDINGS)) {
      expect(existsSync(`public/${file}`), file).toBe(true);
      if (existsSync(source)) expect(statSync(`public/${file}`).size).toBeLessThan(statSync(source).size);
    }
  });

  it('knows every tune a level asks for', () => {
    for (const level of ADVENTURE_LEVELS) {
      if (level.shaft?.music) expect(ADVENTURE_RECORDINGS[level.shaft.music], level.id).toBeDefined();
    }
  });
});
