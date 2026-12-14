import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../src/data/sounds.js';
import { STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { STORY_LEGEND } from '../src/data/adventure/storyLegend.js';
import { bookTimes } from '../src/systems/adventure/storyBook.js';
import { CUE_SKIP, bookSounds, cuesBetween, playCues } from '../src/systems/adventure/storySounds.js';

const cues = [{ t: 0.1, sound: 'a' }, { t: 1, sound: 'b' }, { t: 1.2, sound: 'c' }];

describe('story sounds', () => {
  it('plays each cue once, as the time passes it', () => {
    expect(cuesBetween(cues, -1, 0.05)).toEqual([]);
    expect(cuesBetween(cues, -1, 0.1).map((c) => c.sound)).toEqual(['a']);
    expect(cuesBetween(cues, 0.1, 0.2)).toEqual([]);
    expect(cuesBetween(cues, 0.9, 1.25).map((c) => c.sound)).toEqual(['b', 'c']);
  });

  it('stays quiet when time goes back or jumps (the preview\'s slider)', () => {
    expect(cuesBetween(cues, 1.2, 0.5)).toEqual([]);
    expect(cuesBetween(cues, 0, CUE_SKIP + 0.6)).toEqual([]);
    expect(cuesBetween(undefined, 0, 0.2)).toEqual([]);
  });

  it('plays them through the game\'s audio, and nothing without it', () => {
    const played = [];
    playCues({ playSfx: (name) => played.push(name) }, cues, 0.9, 1.1);
    expect(played).toEqual(['b']);
    expect(() => playCues(undefined, cues, 0, 0.2)).not.toThrow();
  });

  it('creaks and thumps the book\'s cover as it opens and shuts, and swishes each page turn', () => {
    const { pages, open, close } = bookTimes(STORY_LEGEND);
    const sounds = bookSounds(STORY_LEGEND);
    const turns = sounds.filter((c) => c.sound === 'storyPageTurn');
    expect(turns).toHaveLength(pages.length - 1);
    turns.forEach((c, i) => expect(c.t).toBeCloseTo(pages[i].end));
    expect(sounds.filter((c) => c.sound === 'storyCoverThump').map((c) => c.t))
      .toEqual([open.end - 0.05, close.end - 0.05]);
  });

  it('names only sounds the game has, in every shot', () => {
    for (const [id, shot] of Object.entries(STORY_SHOTS)) {
      for (const cue of shot.sounds ?? []) {
        expect(SOUNDS[cue.sound], `${id}: ${cue.sound}`).toBeDefined();
        expect(cue.t, `${id}: ${cue.sound}`).toBeLessThanOrEqual(shot.seconds);
      }
    }
    // The magic as the book leaves its shelf, when it starts to glow there.
    expect(STORY_SHOTS['the-legend'].sounds[0].t).toBe(STORY_SHOTS['the-legend'].flying[0].path[0].t);
  });
});
