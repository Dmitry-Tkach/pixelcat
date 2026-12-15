import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import {
  DUST_PUFFS, FALL_DROPS, FALL_MISTS, FALL_STREAKS, SMOKE_PUFFS, SMOKE_SECONDS,
  birdAt, dropAt, dustAt, hazeAt, mistAt, petalAt, puffAt, streakAt,
} from '../src/systems/adventure/storyLife.js';

const manifest = (shot) => JSON.parse(readFileSync(`public/${STORY_PATH}/opening/${shot.painting}/layers.json`, 'utf8'));

describe('chimney smoke', () => {
  it('rises from the chimney, growing, and fades before it starts again', () => {
    const chimney = [100, 300];
    const young = puffAt(chimney, 0, 0.5);
    const old = puffAt(chimney, 0, SMOKE_SECONDS * 0.9);
    expect(young.y).toBeLessThan(300);
    expect(old.y).toBeLessThan(young.y);
    expect(old.size).toBeGreaterThan(young.size);
    expect(old.alpha).toBeLessThan(young.alpha);
    expect(puffAt(chimney, 0, 0).alpha).toBe(0); // a new puff starts unseen, at the chimney
    expect(puffAt(chimney, 0, 0).y).toBe(300);
  });

  it('sends its puffs up in turn, so there is always smoke', () => {
    for (let t = 0; t < SMOKE_SECONDS; t += 0.25) {
      const seen = Array.from({ length: SMOKE_PUFFS }, (_, k) => puffAt([0, 0], k, t).alpha);
      expect(Math.max(...seen)).toBeGreaterThan(0.2);
    }
  });
});

describe('dust at a runner\'s feet', () => {
  it('flies out behind the runner, rising and fading', () => {
    const feet = [500, 600];
    const puffs = Array.from({ length: DUST_PUFFS }, (_, k) => dustAt(feet, k, 2, 100, -1));
    for (const d of puffs) {
      expect(d.x).toBeLessThanOrEqual(500); // facing right: the dust goes left
      expect(d.y).toBeLessThanOrEqual(600);
      expect(d.alpha).toBeGreaterThanOrEqual(0);
    }
    expect(Math.max(...puffs.map((d) => d.alpha))).toBeGreaterThan(0.3); // always some dust
    expect(dustAt(feet, 0, 2, 100, 1).x).toBeGreaterThanOrEqual(500); // facing left: it goes right
  });
});

describe('a waterfall', () => {
  const fall = { left: 100, right: 200, top: 300, foot: 400 };

  it('runs its streaks down within it, from top to foot', () => {
    for (let t = 0; t < 2; t += 0.1) {
      for (let k = 0; k < FALL_STREAKS; k++) {
        const s = streakAt(fall, k, t);
        expect(s.x).toBeGreaterThanOrEqual(100);
        expect(s.x).toBeLessThanOrEqual(200);
        expect(s.y).toBeGreaterThanOrEqual(300);
        expect(s.y).toBeLessThanOrEqual(400);
      }
    }
    const a = streakAt(fall, 0, 0.1);
    const b = streakAt(fall, 0, 0.2);
    expect(b.y === a.y).toBe(false);
  });

  it('throws spray up from its foot and never below it, and lifts mist from there', () => {
    for (let t = 0; t < 2; t += 0.1) {
      for (let k = 0; k < FALL_DROPS; k++) expect(dropAt(fall, k, t).y).toBeLessThanOrEqual(400);
      for (let k = 0; k < FALL_MISTS; k++) expect(mistAt(fall, k, t).y).toBeLessThanOrEqual(400);
    }
  });
});

describe('falling petals', () => {
  it('fall and drift with the wind, fading in and out', () => {
    const area = [0, 0, 500, 100];
    const seed = { x: 0.5, phase: 0, speed: 0.5 };
    const a = petalAt(area, seed, 1);
    const b = petalAt(area, seed, 3);
    expect(b.y).toBeGreaterThan(a.y);
    expect(a.alpha).toBeGreaterThanOrEqual(0);
    expect(a.alpha).toBeLessThanOrEqual(1);
    expect(petalAt(area, seed, 0).alpha).toBe(0);
  });
});

describe('birds', () => {
  it('cross their area from left to right, beating their wings', () => {
    const area = [100, 50, 800, 100];
    const seed = { y: 0.5, phase: 0, speed: 0.5 };
    const a = birdAt(area, seed, 1);
    const b = birdAt(area, seed, 5);
    expect(b.x).toBeGreaterThan(a.x);
    for (const bird of [a, b]) {
      expect(bird.x).toBeGreaterThanOrEqual(100);
      expect(bird.x).toBeLessThanOrEqual(900);
      expect(Math.abs(bird.flap)).toBeLessThanOrEqual(1);
    }
  });
});

describe('the haze', () => {
  it('is clear above its top, full from its bottom down, and smooth between', () => {
    const haze = { top: 100, bottom: 300, alpha: 0.4 };
    expect(hazeAt(haze, 50)).toBe(0);
    expect(hazeAt(haze, 200)).toBeCloseTo(0.2);
    expect(hazeAt(haze, 500)).toBe(0.4);
  });
});

describe('the way to the wizard', () => {
  const shot = STORY_SHOTS['way-to-the-wizard'];
  const { layers } = manifest(shot);

  it('has rippling water just in front of its band, behind what stands in it', () => {
    const water = layers.filter((l) => l.water);
    expect(water.length).toBeGreaterThan(0);
    for (const layer of water) {
      const at = layers.indexOf(layer);
      const band = layers.findLastIndex((l, i) => i < at && /^layer-/.test(l.file));
      // Only other water lies between it and its band: the village and the bridge come after it.
      expect(layers.slice(band + 1, at).every((l) => l.water)).toBe(true);
      expect(layer.from).toBe(layers[band].from);
    }
    const village = layers.findIndex((l) => l.object === 'village');
    const bridge = layers.findIndex((l) => l.prop === 'bridge');
    expect(bridge).toBeGreaterThan(village);
    expect(village).toBeGreaterThan(layers.findIndex((l) => l.file === 'water-1.webp'));
  });

  it('smokes from chimneys on a layer it has', () => {
    expect(layers.some((l) => l.object === shot.smoke.on || l.prop === shot.smoke.on)).toBe(true);
  });
});

describe('the story\'s characters', () => {
  it('have every frame they play prepared', () => {
    for (const look of Object.values(STORY_CHARACTERS)) {
      for (const file of look.frames) expect(existsSync(`public/${file}`), file).toBe(true);
    }
  });

  it('run along a path in the way to the wizard, from before the shot to its end', () => {
    const shot = STORY_SHOTS['way-to-the-wizard'];
    for (const spot of shot.cast) {
      expect(spot.path[0].t).toBeLessThanOrEqual(0);
      expect(spot.path[spot.path.length - 1].t).toBeGreaterThanOrEqual(shot.seconds);
      expect(STORY_CHARACTERS[spot.who].frames.length).toBeGreaterThan(1);
    }
  });
});
