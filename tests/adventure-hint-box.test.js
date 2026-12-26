import { describe, expect, it } from 'vitest';
import { hintBoxSize, hintBoxY } from '../src/ui/AdventureHintBox.js';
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
