import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { BATS_TEST as LEVEL } from '../src/data/adventure/batsTest.js';
import { BAT_KEYS, BAT_SHEET, BIRD, PTERO_FRAMES, birdHome, inReach, wingsOf } from '../src/data/adventure/birds.js';
import { ERUPTION } from '../src/data/adventure/eruption.js';
import { SOUNDS } from '../src/data/sounds.js';
import { eruptionProblems } from '../src/systems/adventure/eruptionLogic.js';
import { TILE, checkAdventureLevel, readAdventureMap } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

// The Crystal Cavern's bat-dragon (data/adventure/birds.js, look 'bat') and its test level (batsTest.js).
describe('the bat-dragon', () => {
  it('beats its wings there and back, never jumping from down to up', () => {
    const { flap } = wingsOf('bat');
    flap.forEach((frame, i) => {
      expect(PTERO_FRAMES).toHaveProperty(`fly-${frame}`);
      expect(Math.abs(frame - flap[(i + 1) % flap.length])).toBeLessThanOrEqual(2);
    });
    expect([Math.min(...flap), Math.max(...flap)]).toEqual([0, 5]);
  });

  it('leaves the other birds as they were', () => {
    for (const look of ['orange', 'green', 'owl', undefined]) expect(wingsOf(look)).toEqual({ flap: [0, 1, 2, 3, 4, 5], flapMs: BIRD.flapMs, screech: BIRD.sounds.screech });
  });

  it('screams its own scream, over before it dives', () => {
    const sound = SOUNDS[wingsOf('bat').screech];
    expect(sound).toBeTruthy();
    expect(Math.max(...sound.map((s) => ((s.at ?? 0) + s.duration) * 1000))).toBeLessThan(BIRD.warnMs);
  });

  it('has every frame whole, with nothing cut off at the edge, and itself in the middle', async () => {
    for (const key of BAT_KEYS) {
      const { data, info } = await sharp(`public/assets/adventure/caves/${key}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const { width: w, height: h } = info;
      expect([w, h], key).toEqual([BAT_SHEET.cell, BAT_SHEET.cell]);
      let edge = 0;
      for (let i = 0; i < w; i++) for (const [x, y] of [[i, 0], [i, h - 1], [0, i], [w - 1, i]]) edge = Math.max(edge, data[(y * w + x) * 4 + 3]);
      expect(edge, key).toBeLessThan(20);
      expect(data[((h / 2) * w + w / 2) * 4 + 3], key).toBeGreaterThan(200);
    }
  });
});

describe('the test level', () => {
  it('passes the level checks, its eruptions too, and can be finished', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    expect(eruptionProblems(LEVEL, ERUPTION)).toEqual([]);
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
  });

  it('has its bats in open air, each diver able to reach him on the floor', () => {
    const { tiles } = readAdventureMap(LEVEL.map);
    for (const bat of LEVEL.birds) {
      expect(tiles[bat.row][bat.col]).toBe(-1);
      if (bat.kind !== 'diver') continue;
      const { x, y } = birdHome(bat), floor = 14 * TILE;
      expect(inReach(x, y, x - 4 * TILE, floor - 45), `${bat.col}`).toBe(true);
      expect(bat.wake).toBeLessThan(bat.col);
    }
  });
});
