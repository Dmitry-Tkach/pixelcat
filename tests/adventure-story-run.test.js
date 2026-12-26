import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STORY_OPENING, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { HOME_ART, HOME_BUTTONS } from '../src/data/adventure/home.js';
import { STORY_SEEN_KEY, markStorySeen, nextStoryShot, storyBeforeLevel, storySceneFor, storySeen } from '../src/systems/adventure/storyRun.js';

// A browser's storage, kept in a Map.
const memory = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)) };
};

describe('the opening story in the game', () => {
  it('plays its shots in order, each one known, the book in its own scene', () => {
    for (const id of STORY_OPENING) expect(STORY_SHOTS[id], id).toBeTruthy();
    expect(STORY_OPENING[0]).toBe('village-day');
    expect(STORY_OPENING.at(-1)).toBe('the-decision');
    expect(STORY_OPENING).not.toContain('village-evening'); // from the first story
    expect(nextStoryShot(STORY_OPENING, 'the-legend')).toBe('the-legend-book');
    expect(nextStoryShot(STORY_OPENING, 'the-decision')).toBe(null);
    expect(storySceneFor(STORY_SHOTS['the-legend-book'])).toBe('AdventureStoryBook');
    expect(storySceneFor(STORY_SHOTS['the-news'])).toBe('AdventureStory');
  });

  it('plays before the first level until it has been seen, and never before another', () => {
    expect(storyBeforeLevel(0, false)).toBe(true);
    expect(storyBeforeLevel(0, true)).toBe(false);
    expect(storyBeforeLevel(1, false)).toBe(false);
  });

  it('remembers that it was seen, and plays again where nothing can be kept', () => {
    const storage = memory();
    expect(storySeen(storage)).toBe(false);
    markStorySeen(storage);
    expect(storySeen(storage)).toBe(true);
    expect(storage.getItem(STORY_SEEN_KEY)).toBe('1');
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => markStorySeen(broken)).not.toThrow();
    expect(storySeen(broken)).toBe(false);
  });

  it('has a Story button on the home screen, with its picture', () => {
    expect(HOME_BUTTONS.some((b) => b.action === 'story')).toBe(true);
    expect(existsSync(`public/${HOME_ART}/button-story.webp`)).toBe(true);
  });
});
