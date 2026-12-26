import { describe, expect, it } from 'vitest';
import { STORY_SHOTS, STORY_SPEAKERS } from '../src/data/adventure/storyOpening.js';
import { WORDS_BAND, lineAt, wordsLayout } from '../src/systems/adventure/storyWords.js';

const VIEW = { width: 1280, height: 720 };

describe('the story\'s dialog box', () => {
  it('keeps its box inside the words band at the bottom of the screen', () => {
    const { box } = wordsLayout(VIEW, null);
    expect(box.y).toBeGreaterThanOrEqual(VIEW.height - WORDS_BAND);
    expect(box.y + box.height).toBeLessThanOrEqual(VIEW.height);
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + box.width).toBeLessThan(VIEW.width);
  });

  it('gives a speaker a name label on the box\'s top edge, and narration none', () => {
    const { box, label } = wordsLayout(VIEW, STORY_SPEAKERS.sidi);
    expect(label.y).toBeLessThan(box.y);
    expect(label.y + label.height).toBeGreaterThan(box.y);
    expect(label.x).toBeGreaterThan(box.x);
    expect(wordsLayout(VIEW, null).label).toBe(null);
  });

  it('finds the line at a time, and who speaks it', () => {
    const words = [{ t: 0, who: 'pix', text: 'a' }, { t: 5, who: 'sidi', text: 'b' }];
    expect(lineAt(words, 1)).toEqual({ text: 'a', who: 'pix', t: 0 });
    expect(lineAt(words, 6)).toEqual({ text: 'b', who: 'sidi', t: 5 });
    expect(lineAt('Once upon a time', 3)).toEqual({ text: 'Once upon a time', who: null, t: 0 });
    expect(lineAt(undefined, 3).text).toBe('');
  });

  it('only lets known speakers speak in the shots', () => {
    for (const shot of Object.values(STORY_SHOTS)) {
      if (!Array.isArray(shot.words)) continue;
      for (const { who } of shot.words) if (who) expect(STORY_SPEAKERS[who]).toBeDefined();
    }
  });
});
