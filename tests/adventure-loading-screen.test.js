import { describe, expect, it } from 'vitest';
import { loadingShown } from '../src/ui/adventureLoadingScreen.js';

describe('the adventure loading screen', () => {
  it('shows the share loaded as a percent and a bar', () => {
    expect(loadingShown(0)).toEqual({ fill: 0, percent: 0, words: 'Loading… 0%' });
    expect(loadingShown(0.426).percent).toBe(42);
    expect(loadingShown(1).words).toBe('Loading… 100%');
  });

  it('keeps the bar inside its frame, whatever it is told', () => {
    expect(loadingShown(1.4).fill).toBe(1);
    expect(loadingShown(-0.2).fill).toBe(0);
    expect(loadingShown(NaN).fill).toBe(0);
  });
});
