import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { SIDI_FRAME, SIDI_MOVES, sidiFrames, sidiTiming } from '../src/data/adventure/sidi.js';

const cut = (move, i) => `images/sprites/sidi/frames/${move} (${i}).png`;
const prepared = (move, i) => `public/assets/sprites/sidi/${move.toLowerCase()}-${i}.png`;

/** The lowest solid row of a frame. */
async function lowestRow(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = info.height - 1; y >= 0; y--) {
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 128) return y;
  }
  return -1;
}

describe('Sidi, the helper', () => {
  it('has every frame of every move cut and prepared, all in her frame', async () => {
    for (const [name, move] of Object.entries(SIDI_MOVES)) {
      if (move.reverse) continue;
      for (let i = 1; i <= move.frames; i++) {
        expect(existsSync(cut(name, i)), cut(name, i)).toBe(true);
        expect(existsSync(prepared(name, i)), prepared(name, i)).toBe(true);
        const { width, height } = await sharp(prepared(name, i)).metadata();
        expect([width, height], prepared(name, i)).toEqual([SIDI_FRAME.w, SIDI_FRAME.h]);
      }
    }
  });

  it('stands on her feet row in every move on the ground, and is off it flying', async () => {
    for (const [name, move] of Object.entries(SIDI_MOVES)) {
      if (move.reverse) continue;
      const rows = await Promise.all(Array.from({ length: move.frames }, (_, i) => lowestRow(cut(name, i + 1))));
      // Her outline (npm run assets) isn't in the cut frames: their boots end on the feet row.
      if (move.air) expect(Math.max(...rows), name).toBeLessThan(SIDI_FRAME.feet - 10);
      else expect(Math.max(...rows), name).toBe(SIDI_FRAME.feet);
    }
  });

  it('takes off by landing backwards, once', () => {
    const land = sidiFrames('Land');
    expect(sidiFrames('TakeOff')).toEqual([...land].reverse());
    expect(land[0]).toEqual({ move: 'Land', frame: 1 });
    expect(sidiTiming('TakeOff')).toEqual({ fps: SIDI_MOVES.Land.fps, loop: false });
    expect(sidiTiming('Fly').loop).toBe(true);
  });
});
