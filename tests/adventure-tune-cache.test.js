import { describe, expect, it, vi } from 'vitest';
import { TuneCache } from '../src/audio/adventureTuneCache.js';

describe('the decoded tunes kept (adventureTuneCache.js)', () => {
  // Each tune `url` is as many MB as the number in its name, if any (legend96), else 1.
  const MB = 1024 * 1024;
  const setUp = (keepUnused = 2, budget = 100 * MB) => {
    const decode = vi.fn((url) => Promise.resolve(url));
    const sizeOf = (url) => Number(url.match(/\d+/)?.[0] ?? 1) * MB;
    return { cache: new TuneCache(decode, { keepUnused, budget, sizeOf }), decode };
  };

  it('decodes a tune once while it plays, however many play it', async () => {
    const { cache, decode } = setUp();
    expect(await cache.use('a')).toBe('a');
    cache.use('a');
    expect(decode).toHaveBeenCalledTimes(1);
    cache.release('a');
    expect(cache.kept).toEqual(['a']);
  });

  it('keeps the latest tunes no longer played, and lets the older ones go', () => {
    const { cache, decode } = setUp(2);
    for (const url of ['legend', 'village', 'forest', 'birds']) { cache.use(url); cache.release(url); }
    expect(cache.kept).toEqual(['forest', 'birds']);
    cache.use('legend'); // played again: decoded again
    expect(decode).toHaveBeenCalledTimes(5);
  });

  it('never lets go of a tune still playing (or paused)', () => {
    const { cache } = setUp(0);
    cache.use('level');
    cache.use('shaft');
    cache.release('shaft');
    expect(cache.kept).toEqual(['level']);
  });

  it('coming back to a tune kept, it isn\'t decoded again', () => {
    const { cache, decode } = setUp(2);
    cache.use('level'); cache.release('level');
    cache.use('shaft'); cache.release('shaft');
    cache.use('level');
    expect(decode).toHaveBeenCalledTimes(2);
  });

  it('forgets a tune whose file failed, and a release too many does no harm', () => {
    const { cache, decode } = setUp();
    cache.use('a');
    cache.forget('a');
    cache.release('a');
    cache.use('a');
    expect(decode).toHaveBeenCalledTimes(2);
  });

  it('doesn\'t keep the long ones past its budget: the legend goes after the story', async () => {
    const { cache } = setUp(2, 100 * MB);
    for (const url of ['legend96', 'fireplace37']) { await cache.use(url); cache.release(url); }
    expect(cache.kept).toEqual(['fireplace37']);
  });
});
