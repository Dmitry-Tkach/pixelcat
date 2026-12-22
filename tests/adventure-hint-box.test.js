import { describe, expect, it } from 'vitest';
import { hintBoxSize } from '../src/ui/AdventureHintBox.js';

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
