import { describe, expect, it } from 'vitest';
import { STORY_MUSIC, STORY_OPENING, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { ADVENTURE_RECORDINGS } from '../src/data/adventure/recordings.js';
import { storyMusicFor } from '../src/systems/adventure/storyRun.js';

// The opening story's music (STORY_MUSIC): each a recorded tune, over shots of the opening that come
// one after another, and the village tune long enough for its shots.
describe("the opening story's music", () => {
  it('plays recorded tunes over shots of the opening, one after another', () => {
    for (const music of STORY_MUSIC) {
      expect(ADVENTURE_RECORDINGS[music.tune], music.tune).toBeDefined();
      const at = music.shots.map((id) => STORY_OPENING.indexOf(id));
      expect(at.every((i) => i >= 0)).toBe(true);
      at.forEach((i, k) => k && expect(i).toBe(at[k - 1] + 1));
      expect(music.fadeOut).toBeGreaterThan(0);
    }
  });

  it('plays the village tune over the three village shots, and nothing after them', () => {
    const village = STORY_MUSIC.find((m) => m.tune === 'story-village');
    expect(storyMusicFor(STORY_MUSIC, 'village-day')).toBe(village);
    expect(storyMusicFor(STORY_MUSIC, 'way-to-the-wizard')).toBe(village);
    expect(storyMusicFor(STORY_MUSIC, 'the-legend')).toBeNull();
    const seconds = village.shots.reduce((sum, id) => sum + STORY_SHOTS[id].seconds, 0);
    expect(seconds).toBeLessThan(33.2); // the owner's tune, 33.2 s, lasts the shots out
    expect(ADVENTURE_RECORDINGS['story-village'].once).toBe(true);
  });
});
