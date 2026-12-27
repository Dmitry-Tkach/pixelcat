import { afterEach, describe, expect, it } from 'vitest';
import { GAME, VIEW, setViewAspect } from '../src/config/gameConfig.js';
import { SpeedController } from '../src/systems/SpeedController.js';

// The shared systems' tests, kept from the runner's systems tests when the runner moved to
// legacy/runner (2026-12-27): the speed control and the view's shape are still the adventure's.
describe('SpeedController', () => {
  it('slows down during a penalty, then recovers', () => {
    const speed = new SpeedController(400);
    speed.applyPenalty({ speedMultiplier: 0.5, durationMs: 900 });
    expect(speed.speed).toBe(200);
    speed.update(899);
    expect(speed.isSlowed).toBe(true);
    speed.update(2);
    expect(speed.isSlowed).toBe(false);
    expect(speed.speed).toBe(400);
  });
});

describe('sprint boost', () => {
  it('speeds up for its duration, then returns to normal', () => {
    const speed = new SpeedController(400);
    speed.applyBoost({ multiplier: 1.2, durationMs: 1000 });
    expect(speed.speed).toBeCloseTo(480);
    speed.update(1001);
    expect(speed.isSprinting).toBe(false);
    expect(speed.speed).toBe(400);
  });

  it('ends when the cat is hit', () => {
    const speed = new SpeedController(400);
    speed.applyBoost({ multiplier: 1.2, durationMs: 1000 });
    speed.applyPenalty({ speedMultiplier: 0.5, durationMs: 500 });
    expect(speed.isSprinting).toBe(false);
    expect(speed.speed).toBe(200);
  });
});


describe('view shape', () => {
  afterEach(() => setViewAspect(16 / 9));
  const STANDARD = 16 / 9;

  it('matches the original layout at 16:9', () => {
    expect(setViewAspect(STANDARD)).toEqual({ width: 1280, height: 720 });
    expect(VIEW.CAT_OFFSET).toBeCloseTo(673.33, 1);
    expect(VIEW.SCROLL_Y).toBeCloseTo(-40);
    expect(VIEW.TOP).toBeCloseTo(-80);
  });

  it('fills a wider window, adding space behind the cat rather than ahead', () => {
    const aheadAt16By9 = VIEW.AHEAD;
    expect(setViewAspect(2.2).height).toBe(720);
    expect(GAME.WIDTH).toBe(1584);
    expect(VIEW.RIGHT_OFFSET - VIEW.CAT_OFFSET).toBeCloseTo(aheadAt16By9);
    expect(VIEW.CAT_OFFSET).toBeGreaterThan(673.33);
  });

  it('fills a taller window by showing more sky, with the road still at the bottom', () => {
    expect(setViewAspect(1.25)).toEqual({ width: 1280, height: 1024 });
    expect(VIEW.TOP).toBeLessThan(-80);
    // Where the bottom of the world lands on screen: it must be the bottom edge.
    const screenY = (720 - VIEW.SCROLL_Y - GAME.HEIGHT / 2) * GAME.CAMERA_ZOOM + GAME.HEIGHT / 2;
    expect(screenY).toBeCloseTo(GAME.HEIGHT);
    expect(VIEW.RIGHT_OFFSET - VIEW.CAT_OFFSET).toBeCloseTo(VIEW.AHEAD);
  });
});


describe('terrain speed', () => {
  it('changes speed while on the terrain, and combines with hits', () => {
    const control = new SpeedController(400);
    control.setTerrain(0.5);
    expect(control.speed).toBe(200);
    control.applyPenalty({ speedMultiplier: 0.5, durationMs: 100 });
    expect(control.speed).toBe(100);
    control.update(200);
    expect(control.speed).toBe(200);
    control.setTerrain(1);
    expect(control.speed).toBe(400);
  });
});
