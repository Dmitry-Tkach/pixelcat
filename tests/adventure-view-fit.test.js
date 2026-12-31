import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME, setViewAspect } from '../src/config/gameConfig.js';
import { boxAspect, keepFitting } from '../src/ui/viewFit.js';

afterEach(() => { vi.unstubAllGlobals(); setViewAspect(16 / 9); });

describe('the game\'s picture on the page', () => {
  // A box and the picture Phaser fits in it (its FIT: the biggest of the game's shape that goes in the box).
  const page = (width, height) => {
    const size = { width, height };
    const box = { getBoundingClientRect: () => ({ ...size }) };
    let changed;
    vi.stubGlobal('ResizeObserver', class { constructor(f) { changed = f; } observe() { changed(); } });
    vi.stubGlobal('window', { addEventListener() {}, innerWidth: 1024, innerHeight: 600 }); // the window says otherwise
    let fits = 0;
    keepFitting({ scale: { getParentBounds() {}, setGameSize() { fits += 1; } } }, box);
    return {
      resize: (w, h) => { Object.assign(size, { width: w, height: h }); changed(); },
      bars: () => { const s = Math.min(size.width / GAME.WIDTH, size.height / GAME.HEIGHT); return [size.width - GAME.WIDTH * s, size.height - GAME.HEIGHT * s]; },
      fits: () => fits,
    };
  };

  it.each([['an iPad', 1180, 820], ['an iPad with Safari\'s bars', 1180, 746], ['an iPad upright', 820, 1180], ['an iPhone', 844, 390], ['a laptop', 1440, 789]])('fills %s, with no bars', (_name, w, h) => {
    for (const bar of page(w, h).bars()) expect(Math.abs(bar)).toBeLessThan(1);
  });

  it('is fitted again when only its box changes, and not when nothing did', () => {
    const it = page(1180, 746);
    it.resize(1180, 746);
    expect(it.fits()).toBe(1);
    it.resize(1180, 820); // Safari's bar slid away
    expect(it.fits()).toBe(2);
    for (const bar of it.bars()) expect(Math.abs(bar)).toBeLessThan(1);
  });

  it('waits while its box has no size', () => {
    expect(boxAspect({ getBoundingClientRect: () => ({ width: 0, height: 0 }) })).toBeNull();
  });
});
