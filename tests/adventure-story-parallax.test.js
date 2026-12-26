import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { STORY_PAINTINGS } from '../src/data/adventure/storyPaintings.js';
import {
  cameraAt, castAt, ease, entryAt, fillsView, flareAt, layerFor, nearnessAt, pathAt, placeAt,
} from '../src/systems/adventure/storyParallax.js';

const VIEW = { width: 1280, height: 720 };
// The painted shots (a shot told from a book has no painting: adventure-story-book.test.js).
const PAINTED = Object.entries(STORY_SHOTS).filter(([, shot]) => !shot.book);
const manifest = (shot) => JSON.parse(readFileSync(`public/${STORY_PATH}/opening/${shot.painting}/layers.json`, 'utf8'));

describe('the story camera', () => {
  it('eases from 0 to 1, slow at both ends', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5);
    expect(ease(0.1)).toBeLessThan(0.1);
  });

  it('moves between its keys and holds at the ends', () => {
    const keys = [{ t: 0, x: 0 }, { t: 10, x: 100, zoom: 2 }];
    expect(cameraAt(keys, -1)).toEqual({ x: 0, y: 0, zoom: 1, push: 0, pan: 0, tilt: 0 });
    expect(cameraAt(keys, 5).x).toBeCloseTo(50);
    expect(cameraAt(keys, 5).zoom).toBeCloseTo(1.5);
    expect(cameraAt(keys, 20)).toEqual({ x: 100, y: 0, zoom: 2, push: 0, pan: 0, tilt: 0 });
  });

  it('passes through a key marked through without stopping there', () => {
    const keys = [{ t: 0, x: 0 }, { t: 5, x: 50, through: true }, { t: 10, x: 100 }];
    const speedAt = (t) => (cameraAt(keys, t + 0.01).x - cameraAt(keys, t - 0.01).x) / 0.02;
    expect(cameraAt(keys, 5).x).toBeCloseTo(50);
    expect(speedAt(5)).toBeCloseTo(10, 0); // still moving at the key: 100 over 10 seconds
    expect(speedAt(0.01)).toBeLessThan(2); // easing out of the first key
    // Without `through`, it stops at the middle key.
    const stops = [{ t: 0, x: 0 }, { t: 5, x: 50 }, { t: 10, x: 100 }];
    expect(Math.abs(cameraAt(stops, 5.01).x - cameraAt(stops, 4.99).x)).toBeLessThan(0.01);
  });

  it('slides near things further than far ones as the camera moves', () => {
    const painting = { width: 1600, height: 900 };
    const still = { x: 0, y: 0, zoom: 1, push: 0 };
    const moved = { ...still, x: 100 };
    const shift = (near) => placeAt(near, still, painting, VIEW).left - placeAt(near, moved, painting, VIEW).left;
    expect(shift(0.8)).toBeGreaterThan(shift(0.2));
    expect(shift(0.2)).toBeGreaterThan(shift(0));
    expect(shift(0)).toBeGreaterThan(0); // even the sky drifts a little
  });

  it('slides near and far things the same as the camera pans', () => {
    const painting = { width: 1600, height: 900 };
    const still = { x: 0, y: 0, zoom: 1, push: 0, pan: 0, tilt: 0 };
    const panned = { ...still, pan: 100 };
    const shift = (near) => placeAt(near, still, painting, VIEW).left - placeAt(near, panned, painting, VIEW).left;
    expect(shift(0.8)).toBeCloseTo(shift(0));
    expect(shift(0)).toBeGreaterThan(90);
  });

  it('moves near and far things the same as the camera tilts', () => {
    const painting = { width: 1600, height: 900 };
    const still = { x: 0, y: 0, zoom: 1, push: 0, tilt: 0 };
    const tilted = { ...still, tilt: 50 };
    const shift = (near) => placeAt(near, still, painting, VIEW).top - placeAt(near, tilted, painting, VIEW).top;
    expect(shift(0.8)).toBeCloseTo(shift(0));
    expect(shift(0)).toBeGreaterThan(45);
  });

  it('grows near things more than far ones as the camera pushes in', () => {
    const painting = { width: 1600, height: 900 };
    const cam = { x: 0, y: 0, zoom: 1, push: 0.3 };
    expect(placeAt(0.8, cam, painting, VIEW).scale).toBeGreaterThan(placeAt(0.1, cam, painting, VIEW).scale);
  });

  it('puts a thing just in front of the layer its nearness starts in', () => {
    const layers = [{ from: 0 }, { from: 0.1 }, { from: 0.4 }];
    expect(layerFor(layers, 0.05)).toBe(0);
    expect(layerFor(layers, 0.3)).toBe(1);
    expect(layerFor(layers, 0.4)).toBe(2);
  });
});

describe('timed changes in a shot', () => {
  it('finds what holds at a time: the last entry begun, or what was before', () => {
    const list = [{ t: 2, pose: 'a' }, { t: 5, pose: 'b' }];
    expect(entryAt(list, 1, 'start')).toBe('start');
    expect(entryAt(list, 2).pose).toBe('a');
    expect(entryAt(list, 9).pose).toBe('b');
    expect(entryAt(undefined, 3)).toBe(null);
  });

  it('shows a standing character in its own picture, then in each pose as it begins', () => {
    const spot = { who: 'sit', poses: [{ t: 4, who: 'stand' }, { t: 8, who: 'give' }] };
    expect(castAt(spot, 0)).toEqual({ who: 'sit', since: -Infinity });
    expect(castAt(spot, 5)).toEqual({ who: 'stand', since: 4, height: undefined });
    expect(castAt({ who: 'run', poses: [{ t: 2, who: 'stop', height: 160 }] }, 3).height).toBe(160);
    expect(castAt(spot, 9).who).toBe('give');
    expect(castAt({ who: 'pix' }, 3).who).toBe('pix');
  });

  it('flares a glow up from nothing to full over its seconds', () => {
    const flare = { t: 5, seconds: 1 };
    expect(flareAt(flare, 4)).toBe(0);
    expect(flareAt(flare, 5.5)).toBeCloseTo(0.5);
    expect(flareAt(flare, 7)).toBe(1);
    expect(flareAt(undefined, 7)).toBe(0);
  });
});

describe('running along a path', () => {
  const path = [{ t: 1, x: 0, y: 100, height: 200 }, { t: 3, x: 100, y: 50, height: 100 }];

  it('waits at its ends, and runs at an even pace between its keys', () => {
    expect(pathAt(path, 0)).toEqual({ x: 0, y: 100, height: 200, moving: false });
    expect(pathAt(path, 1.5).x).toBeCloseTo(25);
    expect(pathAt(path, 2)).toEqual({ x: 50, y: 75, height: 150, moving: true });
    expect(pathAt(path, 9)).toEqual({ x: 100, y: 50, height: 100, moving: false });
  });
});

describe('the opening shots', () => {
  for (const [id, shot] of PAINTED) {
    it(`${id}: every whole-picture layer fills the screen all through the camera move`, () => {
      const m = manifest(shot);
      for (const layer of m.layers) {
        const box = { x: layer.x, y: layer.y, width: layer.width, height: layer.height };
        if (box.width < m.width || box.height < m.height) continue; // a part, like the front flowers
        for (let t = 0; t <= shot.seconds; t += shot.seconds / 50) {
          const place = placeAt(layer.near, cameraAt(shot.camera, t), m, VIEW);
          expect(fillsView(place, box, VIEW), `${layer.file} at ${t.toFixed(1)} s`).toBe(true);
        }
      }
    });

    it(`${id}: its cast and glows are known, inside the painting, and stand on near ground`, () => {
      const m = manifest(shot);
      // Every spot a runner's path passes through, as well as those who stand still.
      const spots = shot.cast.flatMap((c) => (c.path ? c.path.map((k) => ({ ...k, who: c.who })) : [c]));
      for (const spot of [...spots, ...(shot.glows ?? [])]) {
        if (spot.who) expect(STORY_CHARACTERS[spot.who], spot.who).toBeDefined();
        for (const pose of spot.poses ?? []) expect(STORY_CHARACTERS[pose.who], pose.who).toBeDefined();
        expect(spot.x).toBeGreaterThan(0);
        expect(spot.x).toBeLessThan(m.width);
        expect(spot.y).toBeLessThan(m.height);
        // Not on the sky (about 0); a far path on the hills reads about 0.09. A glow may be on a
        // far wall (a room's crystal ball), but one held by someone moves with the ground they're on.
        const ground = spot.ground ?? (spot.radius ? null : [spot.x, spot.y]);
        if (ground) expect(nearnessAt(m.depth, ...ground), `${id} at ${ground}`).toBeGreaterThan(0.05);
      }
    });
  }

  it('cuts every shot\'s painting, with a layer for each character painted into it', () => {
    for (const [id, shot] of PAINTED) {
      const painting = STORY_PAINTINGS[shot.painting];
      expect(painting, id).toBeDefined();
      const m = manifest(shot);
      for (const [who, [left, top, width, height]] of Object.entries(painting.cutOut ?? {})) {
        expect(left >= 0 && top >= 0 && left + width <= m.width && top + height <= m.height, who).toBe(true);
        const layer = m.layers.find((l) => l.who === who);
        expect(layer, `${id}: ${who}`).toBeDefined();
        // Its feet inside its box, and on the ground, not on the sky.
        expect(layer.feet[0]).toBeGreaterThan(left);
        expect(layer.feet[1]).toBeLessThan(top + height);
        expect(layer.near).toBeGreaterThan(0.1);
      }
    }
  });

  it('draws each shot\'s layers back to front', () => {
    for (const [, shot] of PAINTED) {
      const { layers } = manifest(shot);
      for (let i = 1; i < layers.length; i++) expect(layers[i].from).toBeGreaterThanOrEqual(layers[i - 1].from);
    }
  });

  it('gives every pose a shot asks for to its drawn characters, with a picture for it', () => {
    for (const [id, shot] of PAINTED) {
      const drawn = manifest(shot).layers.filter((l) => l.poses);
      for (const { pose } of shot.poses ?? []) {
        expect(drawn.length, id).toBeGreaterThan(0);
        for (const layer of drawn) {
          expect(layer.poses[pose], `${id}: ${layer.who} ${pose}`).toBeDefined();
          expect(existsSync(`public/${STORY_PATH}/opening/${shot.painting}/${layer.poses[pose].file}`)).toBe(true);
        }
      }
    }
  });
});
