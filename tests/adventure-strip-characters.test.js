// Rocco and his helper rats (data/adventure/stripCharacter.js, rocco.js, ratHelper.js): cut from the
// owner's sheets by tools/cutCharacter.mjs, and played in the Rising Shaft.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { STRIP_CHARACTERS } from '../src/data/adventure/stripCharacters.js';
import { SHAFT } from '../src/data/adventure/risingShaft.js';

const ROOT = join(import.meta.dirname, '..');

describe.each(STRIP_CHARACTERS.map((ch) => [ch.id, ch]))('%s', (id, ch) => {
  it('plays only frames it has, and stands in one of them', () => {
    expect(ch.stand.frame).toBeLessThanOrEqual(ch.moves[ch.stand.move]);
    for (const [name, { move, frames, fps }] of Object.entries(ch.anims)) {
      expect(ch.moves[move], name).toBeGreaterThan(0);
      for (const n of frames) expect(n, name).toBeLessThanOrEqual(ch.moves[move]);
      expect(fps, name).toBeGreaterThan(0);
    }
  });

  it('has every frame cut, at its frame size, and prepared for the game', async () => {
    for (const [move, count] of Object.entries(ch.moves)) {
      for (let n = 1; n <= count; n++) {
        const cut = join(ROOT, 'images', 'sprites', ch.folder, 'frames', `${move} (${n}).png`);
        const { width, height } = await sharp(cut).metadata();
        expect([width, height], `${move} ${n}`).toEqual([ch.frame.w, ch.frame.h]);
        expect(existsSync(join(ROOT, 'public', ch.framePath(move, n))), `${move} ${n}`).toBe(true);
      }
    }
  });

  it('fits in its frame, the stone it holds up too', () => {
    expect(ch.height).toBeLessThan(ch.frame.feet);
    expect(ch.holds.up).toBeLessThan(ch.frame.feet);
    expect(Math.abs(ch.holds.x)).toBeLessThan(ch.frame.w / 2);
  });

  it('has its stone up over its head before the shortest warning is over', () => {
    expect(ch.animMs('Lift')).toBeLessThanOrEqual(Math.min(...SHAFT.stone.warnMs));
  });
});

describe('the helper rats', () => {
  it('carry the stone in and scurry back: what the shaft plays for them', () => {
    const helper = STRIP_CHARACTERS.find((ch) => ch.id === 'rat-helper');
    for (const name of ['Carry', 'Lift', 'Throw', 'Run']) expect(helper.anims[name], name).toBeDefined();
  });
  it('Rocco walks, lifts, throws, shouts, stands and runs', () => {
    const rocco = STRIP_CHARACTERS.find((ch) => ch.id === 'rocco');
    for (const name of ['Stand', 'Walk', 'Lift', 'Throw', 'Shout', 'Run']) expect(rocco.anims[name], name).toBeDefined();
  });
});
