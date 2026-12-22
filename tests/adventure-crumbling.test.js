// The crumbling leafy ledges stand where their leaves are (data/adventure/crumbling.js): the owner saw
// the cat float over them, their pictures having empty rows over the leaves.
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { CRUMBLING } from '../src/data/adventure/crumbling.js';

describe('the crumbling ledges', () => {
  it('stand him on their leaves, in every world\'s picture', async () => {
    for (const world of ['wood', 'autumn']) {
      const { data, info } = await sharp(`public/assets/adventure/${world}/leaves.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const solid = (y) => { let n = 0; for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 128) n++; return n; };
      let thick = 0;
      while (thick < info.height && solid(thick) < info.width / 4) thick++;
      expect(Math.abs(thick - CRUMBLING.surface), world).toBeLessThanOrEqual(1);
    }
  });
});
