import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  STORY_LEGEND, STORY_LEGEND_ALL, STORY_LEGEND_PATH, WORDS_FIT,
} from '../src/data/adventure/storyLegend.js';
import { STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import {
  BOOK_CLOSE, BOOK_FAR, BOOK_INTRO, BOOK_MIDDLE_Y, BOOK_OPEN, BOOK_OUTRO, BOOK_TURN, LEFT_APPEAR,
  BOOK_PAGE_REST, BOOK_PAGE_SECONDS, bookAt, bookLayout, bookPlace, bookShift, bookTimes, bookWords, curlAt, pageSeconds,
} from '../src/systems/adventure/storyBook.js';
import { WORDS_BAND, readingSeconds } from '../src/systems/adventure/storyWords.js';

const VIEW = { width: 1280, height: 720 };
const book = { who: 'wizard', intro: ['Hello'], pages: [
  { picture: 'a', seconds: 4, words: ['one', 'two'] },
  { picture: 'b', seconds: 6, words: ['three'] },
] };

describe('the story book', () => {
  it('opens, shows each page in turn with a page turn between them, closes, then moves out', () => {
    const { pages, open, close, seconds } = bookTimes(book);
    expect(open).toEqual({ start: BOOK_INTRO, end: BOOK_INTRO + BOOK_OPEN });
    expect(pages[0].start).toBeCloseTo(open.end);
    expect(pages[0].end).toBeCloseTo(open.end + 4);
    expect(pages[1].start).toBeCloseTo(pages[0].end + BOOK_TURN);
    expect(close.start).toBeCloseTo(pages[1].end);
    expect(seconds).toBeCloseTo(close.start + BOOK_CLOSE + BOOK_OUTRO);
  });

  it('comes in closed, swings its cover open, and shuts it again at the end', () => {
    const { pages, open, close, seconds } = bookTimes(book);
    expect(bookAt(book, 1).cover).toBe(0);
    expect(bookAt(book, open.start + BOOK_OPEN / 2).cover).toBeCloseTo(0.5);
    expect(bookAt(book, pages[0].start + 1).cover).toBeNull();
    expect(bookAt(book, close.start + BOOK_CLOSE / 4).cover).toBeCloseTo(0.75);
    expect(bookAt(book, seconds).cover).toBe(0);
    // The left page's picture appears once the cover lies open, and fades before it closes.
    expect(bookAt(book, pages[0].start).left).toBe(0);
    expect(bookAt(book, pages[0].start + LEFT_APPEAR).left).toBeCloseTo(1);
    expect(bookAt(book, pages[1].start + 0.1).left).toBe(1);
    expect(bookAt(book, pages[1].end).left).toBeCloseTo(0);
    // Closed, it moves left a quarter of its width to stay in the middle; open, not at all.
    expect(bookShift(0)).toBeCloseTo(0.25);
    expect(bookShift(1)).toBeCloseTo(0);
    expect(bookShift(null)).toBe(0);
  });

  it('swings the stiff cover without bending it', () => {
    // Every strip tilts the same, so all are as dark, and all show the same side; a page bends.
    const board = curlAt(0.4, 16, 0);
    for (const strip of board) expect(strip.shade).toBeCloseTo(board[0].shade);
    expect(board.every((strip) => strip.back === board[0].back)).toBe(true);
    const page = curlAt(0.4, 16);
    expect(page[15].shade).not.toBeCloseTo(page[0].shade);
  });

  it('moves in from far away, holds the pages near, turns them, and moves back out', () => {
    const { pages, seconds } = bookTimes(book);
    expect(bookAt(book, 0).zoom).toBeCloseTo(BOOK_FAR);
    expect(bookAt(book, 0).shown).toBe(0);
    expect(bookAt(book, pages[0].start + 1)).toMatchObject({ page: 0, next: null, turn: null, shown: 1 });
    expect(bookAt(book, pages[0].start + 1).zoom).toBeGreaterThanOrEqual(1);
    const turning = bookAt(book, pages[0].end + BOOK_TURN / 2);
    expect(turning).toMatchObject({ page: 0, next: 1 });
    expect(turning.turn).toBeCloseTo(0.5);
    expect(bookAt(book, pages[1].start + 1).page).toBe(1);
    expect(bookAt(book, seconds).zoom).toBeCloseTo(BOOK_FAR);
    expect(bookAt(book, seconds).shown).toBeCloseTo(0);
  });

  it('bends a turning page like paper: flat on the right, over the spine, flat on the left', () => {
    const flat = curlAt(0, 8);
    expect(flat[0].x0).toBeCloseTo(0);
    expect(flat[7].x1).toBeCloseTo(1);
    expect(flat.every((s) => !s.back && s.lift === 0 && s.shade === 0)).toBe(true);
    const done = curlAt(1, 8);
    expect(done[7].x1).toBeCloseTo(-1);
    expect(done.every((s) => s.back)).toBe(true);
    // Nearly halfway, it stands up, nearer the viewer, its outer part already over to the left.
    const half = curlAt(0.45, 8);
    expect(half[7].lift).toBeGreaterThan(0.5);
    expect(half[7].scale).toBeGreaterThan(1);
    expect(half[7].back).toBe(true);
    expect(half[0].back).toBe(false);
  });

  it('reads the intro, then each page\'s lines one after the other, each as long as it takes to read', () => {
    const { pages } = bookTimes(book);
    const words = bookWords(book);
    expect(words.map((w) => w.text)).toEqual(['Hello', 'one', 'two', 'three']);
    expect(words[1].t).toBeCloseTo(pages[0].start);
    expect(words[2].t).toBeCloseTo(pages[0].start + readingSeconds(['one']));
    expect(words[3].t).toBeCloseTo(pages[1].start);
    expect(words.every((w) => w.who === 'wizard')).toBe(true);
  });

  it('shows a page long enough to read its words, or as long as it says', () => {
    const long = { words: Array(12).fill('A long line of the legend, nearly as long as a box.') };
    expect(pageSeconds(long)).toBeCloseTo(readingSeconds(long.words) + BOOK_PAGE_REST);
    expect(pageSeconds({ words: ['Short.'] })).toBe(BOOK_PAGE_SECONDS);
    expect(pageSeconds({ words: ['Short.'], seconds: 3 })).toBe(3);
  });

  it('keeps the near book on the screen and clear of the dialog box', () => {
    const { cover, paper } = bookLayout();
    const near = bookPlace(VIEW, 1);
    expect(near.y).toBe(BOOK_MIDDLE_Y);
    expect(near.x + cover.x).toBeGreaterThanOrEqual(0);
    expect(near.x + cover.x + cover.width).toBeLessThanOrEqual(VIEW.width);
    // The pictures stay above the dialog box (the cover's edge may run under it).
    expect(near.y + paper.y + paper.height - 22).toBeLessThanOrEqual(VIEW.height - WORDS_BAND + 8);
    expect(bookPlace(VIEW, BOOK_FAR).y).toBe(VIEW.height / 2);
  });
});

describe('the legend', () => {
  it('has a picture prepared for every page it shows, and words for every page', () => {
    for (const page of STORY_LEGEND_ALL) {
      expect(page.words.length, page.picture).toBeGreaterThan(0);
      // Each line fits on one line of the dialog box.
      for (const line of page.words) expect(line.length, line).toBeLessThanOrEqual(WORDS_FIT);
    }
    for (const { picture } of STORY_LEGEND.pages) {
      expect(existsSync(`public/${STORY_LEGEND_PATH}/${picture}.webp`), picture).toBe(true);
    }
    for (const file of ['book.png', 'front.png', 'closed.png', 'gutter.png', 'room.webp']) {
      expect(existsSync(`public/${STORY_LEGEND_PATH}/${file}`), file).toBe(true);
    }
  });

  it('is a shot of the opening, as long as its pages, speaking as the wizard', () => {
    const shot = STORY_SHOTS['the-legend-book'];
    expect(shot.book).toBe(STORY_LEGEND);
    expect(shot.seconds).toBeCloseTo(bookTimes(STORY_LEGEND).seconds);
    expect(shot.words.length).toBeGreaterThan(STORY_LEGEND.pages.length);
  });
});
