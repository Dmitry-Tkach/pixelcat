import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { STORY_PAINTINGS } from '../src/data/adventure/storyPaintings.js';
import {
  cameraAt, ease, fillsView, layerFor, nearnessAt, placeAt,
} from '../src/systems/adventure/storyParallax.js';

const VIEW = { width: 1280, height: 720 };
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
    expect(cameraAt(keys, -1)).toEqual({ x: 0, y: 0, zoom: 1, push: 0 });
    expect(cameraAt(keys, 5).x).toBeCloseTo(50);
    expect(cameraAt(keys, 5).zoom).toBeCloseTo(1.5);
    expect(cameraAt(keys, 20)).toEqual({ x: 100, y: 0, zoom: 2, push: 0 });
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

describe('the opening shots', () => {
  for (const [id, shot] of Object.entries(STORY_SHOTS)) {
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
      for (const spot of [...shot.cast, ...(shot.glows ?? [])]) {
        if (spot.who) expect(STORY_CHARACTERS[spot.who], spot.who).toBeDefined();
        expect(spot.x).toBeGreaterThan(0);
        expect(spot.x).toBeLessThan(m.width);
        expect(spot.y).toBeLessThan(m.height);
        expect(nearnessAt(m.depth, spot.x, spot.y)).toBeGreaterThan(0.1); // not on the sky
      }
    });
  }

  it('cuts every shot\'s painting, with a layer for each character painted into it', () => {
    for (const [id, shot] of Object.entries(STORY_SHOTS)) {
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
    for (const shot of Object.values(STORY_SHOTS)) {
      const { layers } = manifest(shot);
      for (let i = 1; i < layers.length; i++) expect(layers[i].from).toBeGreaterThanOrEqual(layers[i - 1].from);
    }
  });
});
