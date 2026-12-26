// The adventure's cameras (systems/adventure/AdventureCameras.js, cameraLayers.js): a level whose
// camera zooms out (a zone's zoom: the Rising Shaft's tower), the backdrop and the screen's own
// things drawn at their own size.
import { describe, expect, it } from 'vitest';
import { VIEW, cameraZooms, easedZoom, inBack, layerOf, sortsOwnLayer } from '../src/systems/adventure/cameraLayers.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';

describe('the adventure cameras', () => {
  it('starts every level as drawn, and zooms only where a zone says', () => {
    expect(VIEW.zoom).toBe(1);
    const zooming = ADVENTURE_LEVELS.filter((level) => cameraZooms(level.camera)).map((level) => level.id);
    expect(zooming).toEqual(['autumn-2']);
  });

  it('never shows art bigger than drawn: every zone zooms out, not in', () => {
    for (const level of ADVENTURE_LEVELS) for (const zone of level.camera?.zones ?? []) if (zone.zoom !== undefined) {
      expect(zone.zoom).toBeLessThanOrEqual(1);
      expect(zone.zoom).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('eases the zoom there gently, and settles on it', () => {
    const step = easedZoom(1, 0.7, 16);
    expect(step).toBeLessThan(1);
    expect(step).toBeGreaterThan(0.95); // no jump
    let z = 1;
    for (let i = 0; i < 400; i++) z = easedZoom(z, 0.7, 16);
    expect(z).toBe(0.7);
  });

  it("draws the level with the world camera, the screen's things with the hud, the backdrop behind", () => {
    expect(layerOf({ scrollFactorX: 1, scrollFactorY: 1 })).toBe('world');
    expect(layerOf({ scrollFactorX: 0, scrollFactorY: 0 })).toBe('hud');
    expect(layerOf(inBack({ scrollFactorX: 0, scrollFactorY: 0 }))).toBe('back');
    expect(layerOf({ scrollFactorX: 0.5, scrollFactorY: 0.5 })).toBe('world');
  });
});

describe("a thing inside a container", () => {
  it("is drawn by its container's cameras, not sorted on its own (a speech bubble's words)", () => {
    expect(sortsOwnLayer({ scrollFactorX: 1, scrollFactorY: 1 })).toBe(true);
    expect(sortsOwnLayer({ scrollFactorX: 1, scrollFactorY: 1, parentContainer: {} })).toBe(false);
  });
});
