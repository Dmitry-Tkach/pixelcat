import { describe, expect, it, vi } from 'vitest';
import { AdventureHintBox, hintBoxSize, hintBoxY } from '../src/ui/AdventureHintBox.js';
import { SIDI_BUTTON } from '../src/data/adventure/sidi.js';

describe('the level hint box', () => {
  it('grows round its words, with room on every side', () => {
    const small = hintBoxSize(100, 30);
    const big = hintBoxSize(400, 90);
    expect(small.width).toBeGreaterThan(100);
    expect(small.height).toBeGreaterThan(30);
    expect(big.width - small.width).toBe(300);
    expect(big.height - small.height).toBe(60);
  });

  it('gives whole pixels', () => {
    const size = hintBoxSize(100.4, 30.2);
    expect(Number.isInteger(size.width) && Number.isInteger(size.height)).toBe(true);
  });
});

describe("the level hint box's place", () => {
  it('sits near the bottom, its bottom edge in the same place however tall, over Sidi\'s help button', () => {
    const bottomOf = (height) => hintBoxY(720, height) + height / 2;
    expect(bottomOf(60)).toBe(bottomOf(140));
    expect(bottomOf(60)).toBeGreaterThan(720 * 0.75);
    const buttonTop = 720 - SIDI_BUTTON.fromBottom - 64 / 2; // the button's box is 64 px tall
    expect(bottomOf(60)).toBeLessThanOrEqual(buttonTop);
  });
});

describe("the level's first message", () => {
  // A stand-in scene: its pictures take anything, and it keeps its keys' and clicks' callbacks and its tweens.
  const open = () => {
    vi.stubGlobal('document', {});
    const thing = () => { const self = new Proxy({ width: 100, height: 30 }, { get: (t, k) => (k in t ? t[k] : () => self) }); return self; };
    const heard = {}, fades = [];
    const once = (name, fn) => { heard[name] = fn; };
    const scene = {
      add: { graphics: thing, text: thing, container: thing }, input: { keyboard: { once }, once },
      tweens: { add: (tween) => fades.push(tween), killTweensOf: () => { fades.length = 0; } },
    };
    const box = new AdventureHintBox(scene, 1, 1280, 720);
    box.showOpening('Find the gate', 4200);
    return { box, heard, fades };
  };

  it('goes at once with the first key, or the first click', () => {
    for (const first of ['keydown', 'pointerdown']) {
      const { heard, fades } = open();
      expect(fades[0].delay).toBe(4200); // by itself, if he does nothing
      heard[first]();
      expect(fades).toHaveLength(1);
      expect(fades[0].delay ?? 0).toBe(0);
      expect(fades[0].duration).toBeLessThan(200);
    }
  });

  it('leaves a later message alone', () => {
    const { box, heard, fades } = open();
    box.show('Checkpoint', 1400);
    heard.keydown();
    expect(fades).toHaveLength(1);
    expect(fades[0].delay).toBe(1400);
  });
});
