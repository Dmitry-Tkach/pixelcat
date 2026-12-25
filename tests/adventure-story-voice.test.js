import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEGEND_VOICE, STORY_LEGEND } from '../src/data/adventure/storyLegend.js';
import { STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { STORY_VOICES } from '../src/data/adventure/storyVoices.js';
import { BOOK_PAGE_REST, BOOK_VOICE_WAIT, bookTimes, bookVoices, pageSeconds } from '../src/systems/adventure/storyBook.js';
import {
  VOICE_EARLY, VOICE_MIN_LINE, VOICE_STEP, findParts, voiceAt, voiceLines,
} from '../src/systems/adventure/storyVoice.js';

// Levels for a made-up recording: speech (1) and quiet (0) for so many seconds each.
const levelsFor = (...pieces) => pieces.flatMap(([level, seconds]) => Array(Math.round(seconds / VOICE_STEP)).fill(level));

describe('the recorded voice', () => {
  it('finds the speech, and the pauses between it, but not a short breath', () => {
    const levels = levelsFor([0, 0.2], [1, 1], [0, 0.1], [1, 1], [0, 0.5], [1, 2], [0, 0.3]);
    expect(findParts(levels)).toEqual([[0.2, 2.3], [2.8, 4.8]]);
    expect(findParts(levelsFor([0, 1]))).toEqual([]);
  });

  it('shows each line at the pause where its words start, in order', () => {
    const voice = { seconds: 10, parts: [[0.2, 3], [3.5, 6], [6.6, 9.8]] };
    const { lines, end } = voiceLines('wizard', ['a'.repeat(30), 'b'.repeat(30), 'c'.repeat(30)], voice, 5);
    expect(lines.map((l) => l.t)).toEqual([5.2, 5 + 3.5 - VOICE_EARLY, 5 + 6.6 - VOICE_EARLY]);
    expect(lines.every((l) => l.who === 'wizard')).toBe(true);
    expect(end).toBe(15);
  });

  it('keeps lines apart and in order when there are more lines than pauses', () => {
    const voice = { seconds: 8, parts: [[0, 8]] };
    const { lines } = voiceLines('wizard', ['one line here', 'two', 'three more words', 'four'], voice, 0);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i].t - lines[i - 1].t).toBeGreaterThanOrEqual(VOICE_MIN_LINE - VOICE_EARLY - 1e-9);
    }
    expect(lines.at(-1).t).toBeLessThan(8);
  });

  it('knows which recording plays when, and how far into it', () => {
    const voices = [{ t: 2, name: 'a', seconds: 3 }, { t: 6, name: 'b', seconds: 2 }];
    expect(voiceAt(voices, 1)).toBeNull();
    expect(voiceAt(voices, 3)).toEqual({ name: 'a', offset: 1 });
    expect(voiceAt(voices, 5.5)).toBeNull();
    expect(voiceAt(voices, 7)).toEqual({ name: 'b', offset: 1 });
    expect(voiceAt(undefined, 1)).toBeNull();
  });

  it('has every page of the book and the news recorded, each in the game', () => {
    for (const page of STORY_LEGEND.pages) expect(STORY_VOICES[page.picture], page.picture).toBeDefined();
    for (const name of Object.keys(STORY_VOICES)) {
      expect(existsSync(`public/assets/adventure/story/voice/${name}.mp3`), name).toBe(true);
      const { seconds, parts } = STORY_VOICES[name];
      expect(parts.length, name).toBeGreaterThan(0);
      expect(parts.at(-1)[1], name).toBeLessThanOrEqual(seconds);
    }
  });

  it('tells the legend without its voice, as the owner chose: each page as long as its words', () => {
    expect(LEGEND_VOICE).toBe(false);
    for (const page of STORY_LEGEND.pages) expect(page.voice, page.picture).toBeUndefined();
    expect(bookVoices(STORY_LEGEND)).toEqual([]);
  });

  it('lets each page of a voiced book wait for its voice, which starts as the page has turned', () => {
    const book = { who: 'wizard', pages: STORY_LEGEND.pages.map((page) => ({ ...page, voice: page.picture })) };
    const { pages } = bookTimes(book);
    const voices = bookVoices(book);
    book.pages.forEach((page, i) => {
      const { seconds } = STORY_VOICES[page.voice];
      expect(pageSeconds(page)).toBeCloseTo(BOOK_VOICE_WAIT + seconds + BOOK_PAGE_REST);
      expect(voices[i]).toEqual({ t: pages[i].start + BOOK_VOICE_WAIT, name: page.voice, seconds });
    });
  });

  it('plays only recordings the game has, inside their shots, with their words while they play', () => {
    for (const [id, shot] of Object.entries(STORY_SHOTS)) {
      for (const v of shot.voices ?? []) {
        expect(STORY_VOICES[v.name], `${id}: ${v.name}`).toBeDefined();
        expect(v.t + v.seconds, `${id}: ${v.name}`).toBeLessThanOrEqual(shot.seconds);
        const words = shot.words.filter((w) => w.t >= v.t && w.t < v.t + v.seconds);
        expect(words.length, `${id}: ${v.name}`).toBeGreaterThan(0);
      }
    }
  });
});
