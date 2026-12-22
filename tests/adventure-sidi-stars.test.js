import { describe, expect, it } from 'vitest';
import { spinStars } from '../src/systems/adventure/sidiStars.js';

// A pretend scene: its pictures and its counting tween, run by hand.
function pretendScene() {
  const images = [];
  let tween = null;
  const scene = {
    add: {
      image: () => {
        const image = { destroyed: false, setScale: () => image, setDepth: () => image, setPosition: () => image, destroy: () => { image.destroyed = true; } };
        images.push(image);
        return image;
      },
    },
    tweens: {
      addCounter: (config) => {
        tween = { config, stopped: false, value: 0, getValue: () => tween.value, stop: () => { tween.stopped = true; } };
        return tween;
      },
    },
  };
  const step = (value) => { tween.value = value; tween.config.onUpdate(tween); };
  return { scene, images, step, tween: () => tween };
}

describe("the stars round a stunned head", () => {
  it('go round the head while it is there, and go when the time is up', () => {
    const { scene, images, step, tween } = pretendScene();
    spinStars(scene, () => ({ x: 10, y: 20 }), 1000, 5);
    expect(images).toHaveLength(3);
    step(500);
    expect(images.every((star) => !star.destroyed)).toBe(true);
    tween().config.onComplete();
    expect(images.every((star) => star.destroyed)).toBe(true);
  });

  it("go at once when the head's owner is knocked out or gone, without asking where it is", () => {
    // The freeze: a stunned gunner, landed on, is knocked out and gone (no body) while its stars
    // still turned, and asking for its head stopped the game.
    const { scene, images, step, tween } = pretendScene();
    const enemy = { x: 0, body: { top: 50 }, dead: false, active: true };
    spinStars(scene, () => (enemy.dead || !enemy.active || !enemy.body ? null : { x: enemy.x, y: enemy.body.top - 8 }), 2200, 8);
    step(100);
    enemy.dead = true;
    enemy.body = undefined;
    expect(() => step(200)).not.toThrow();
    expect(tween().stopped).toBe(true);
    expect(images.every((star) => star.destroyed)).toBe(true);
    tween().config.onComplete(); // even if it completed after all, nothing is cleared twice
    expect(images.every((star) => star.destroyed)).toBe(true);
  });
});
