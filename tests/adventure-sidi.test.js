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

describe('Sidi in a level', async () => {
  const { scenesPlay, jobTimeline, callSpotNear, decoyGunner, decoyPlace, drawsFire, jobPlace } = await import('../src/systems/adventure/sidiPlan.js');
  const { SIDI_HELP, SIDI_JOBS } = await import('../src/data/adventure/sidi.js');
  const { SIDI_TEST } = await import('../src/data/adventure/sidiTest.js');
  const { readAdventureMap } = await import('../src/systems/adventureMap.js');
  const TILE = 64;

  it('plays her scenes until the level is first finished, and always in a test level', () => {
    expect(scenesPlay({}, null)).toBe(true);
    expect(scenesPlay({}, { stars: 1, coins: 3 })).toBe(false);
    expect(scenesPlay({ test: true }, { stars: 1, coins: 3 })).toBe(true);
  });

  it('does a job in order: lands, works, acts, takes off, cheers, flies on', () => {
    for (const kind of Object.keys(SIDI_JOBS)) {
      const t = jobTimeline(kind);
      expect(t.land).toBe(0);
      expect(t.work).toBeGreaterThan(t.land);
      expect(t.act).toBeGreaterThanOrEqual(t.work);
      expect(t.takeOff).toBeGreaterThan(t.act);
      expect(t.cheer).toBeGreaterThan(t.takeOff);
      expect(t.done).toBe(t.cheer + SIDI_HELP.cheerMs);
    }
    // A scene is short: the camera's glide there and back, and her job, in about 4 seconds.
    expect(jobTimeline('lever').done + SIDI_HELP.scenePanMs * 2).toBeLessThan(4500);
  });

  it('stands beside what she works on, facing it', () => {
    expect(jobPlace({ kind: 'lever' }, { x: 500, y: 700 })).toEqual({ x: 500 + SIDI_JOBS.lever.stand, y: 700, facing: 1 });
    expect(jobPlace({ kind: 'ladder', side: -1 }, { x: 500, y: 700 })).toEqual({ x: 500 - SIDI_JOBS.ladder.stand, y: 700, facing: -1 });
  });

  it('finds the call spot Pix is near, measured from a ladder\'s foot, and not one already done', () => {
    const ladder = { kind: 'ladder', col: 25, row: 4, reachRow: 11, call: true };
    const scene = { kind: 'lever', col: 12, row: 11, scene: {} };
    expect(callSpotNear({ col: 22, row: 11 }, [ladder, scene])).toBe(ladder);
    expect(callSpotNear({ col: 12, row: 11 }, [ladder, scene])).toBe(null); // a scene spot has no sign
    expect(callSpotNear({ col: 35, row: 11 }, [ladder])).toBe(null);
    expect(callSpotNear({ col: 22, row: 11 }, [{ ...ladder, done: true }])).toBe(null);
  });

  it('draws the nearest gunner in reach, hovers on Pix\'s side of it, and only draws fire as a decoy', () => {
    const near = { x: 600, y: 500 };
    const far = { x: 600 + SIDI_HELP.decoy.reach * TILE * 2, y: 500 };
    const cat = { x: 300, y: 700 };
    expect(decoyGunner(cat, [far, near], TILE)).toBe(near);
    expect(decoyGunner(cat, [far], TILE)).toBe(null);
    expect(decoyGunner(cat, [{ ...near, dead: true }], TILE)).toBe(null);
    const spot = decoyPlace(near, cat, TILE);
    expect(spot.x).toBeLessThan(near.x);
    expect(spot.y).toBeLessThan(near.y);
    expect(drawsFire({ ...spot, decoy: true }, near, TILE)).toBe(true);
    expect(drawsFire({ ...spot, decoy: true, dizzy: true }, near, TILE)).toBe(false);
    expect(drawsFire({ ...spot, decoy: false }, near, TILE)).toBe(false);
  });

  it('has a test level whose jobs stand where they can', () => {
    const layout = readAdventureMap(SIDI_TEST.map);
    const solid = (col, row) => layout.tiles[row][col] !== -1;
    for (const gate of SIDI_TEST.sidi.gates) {
      for (let row = gate.rows[0]; row <= gate.rows[1]; row++) expect(solid(gate.col, row), `gate ${gate.col},${row}`).toBe(false);
    }
    for (const job of SIDI_TEST.sidi.jobs) {
      if (job.kind === 'ladder') {
        expect(solid(job.col, job.row), 'the ladder hangs from an island').toBe(true);
        for (let row = job.row + 1; row <= job.bottom; row++) expect(solid(job.col, row), `ladder ${job.col},${row}`).toBe(false);
        expect(solid(job.col, job.bottom + 1), 'its foot is on the ground').toBe(true);
      } else {
        expect(solid(job.col, job.row), `${job.kind} cell`).toBe(false);
        expect(solid(job.col, job.row + 1), `${job.kind} stands on ground`).toBe(true);
        expect(SIDI_TEST.sidi.gates.some((g) => g.name === job.opens)).toBe(true);
      }
    }
  });
});
