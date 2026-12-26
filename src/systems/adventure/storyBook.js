// The story's book, without Phaser: when each of its pages shows, when they turn, how near the
// camera is, and where the book's parts go. AdventureStoryBookScene draws it; tools/story-frame.mjs
// draws the same, to check it in pictures. The legend (data/adventure/storyLegend.js) is told this
// way: the camera moves in to the wizard's closed book, its cover swings open, the pages turn one by
// one, and at the end the cover closes again before the camera moves out.

import { STORY_VOICES } from '../../data/adventure/storyVoices.js';
import { voiceLines } from './storyVoice.js';
import { readLines, readingSeconds } from './storyWords.js';

// The book's size at zoom 1, in screen pixels: each picture (two facing pages), the paper round it,
// and the leather cover round the paper. The spread's middle sits BOOK_MIDDLE_Y down the screen,
// above the dialog box. BOOK_BLOCK: how thick the stack of pages under the paper looks.
export const BOOK_PICTURE = { width: 960, height: 540 };
export const BOOK_PAPER = 22;
export const BOOK_COVER = 18;
export const BOOK_BLOCK = 8;
export const BOOK_MIDDLE_Y = 322;
// How far away the book is when the camera starts moving into it (and leaves it): its zoom then.
export const BOOK_FAR = 0.52;
// How much the camera moves in while a page shows (of its zoom), slowly, so the picture lives.
export const BOOK_DRIFT = 0.035;
// The book shot's times, in seconds: moving in, the cover opening, a page turning, the cover
// closing, moving out at the end.
export const BOOK_INTRO = 2.2;
export const BOOK_OPEN = 1.6;
export const BOOK_TURN = 1.1;
export const BOOK_CLOSE = 1.6;
export const BOOK_OUTRO = 1.8;
// The left page's picture shows on the inside of the cover once it lies open: it fades in over this
// long as the book opens (like magic ink), and out as long before it closes.
export const LEFT_APPEAR = 0.7;
// The cover is a stiff board: drawn in this many strips as it swings (thin, so its near edge, which
// grows as it lifts toward the viewer, looks straight), and it doesn't bend.
export const COVER_STRIPS = 52;
// A turning page: how many strips it is drawn in, how much its outer part bends ahead (radians),
// how far the viewer's eye is (in half-page widths: nearer makes the lifted page grow more), and how
// dark it gets standing on its edge.
export const CURL_STRIPS = 32;
export const CURL_BEND = 0.9;
export const CURL_EYE = 4;
export const CURL_SHADE = 0.5;
// A page shows at least this long, and long enough for its words to be read aloud (storyWords.js
// readingSeconds), with BOOK_PAGE_REST after them for the picture alone; or as long as it says.
export const BOOK_PAGE_SECONDS = 6.5;
export const BOOK_PAGE_REST = 1;
// A page with the owner's recording (its `voice`, data/adventure/storyVoices.js): the voice starts
// BOOK_VOICE_WAIT after the page has turned, and the page waits for it to end, then BOOK_PAGE_REST.
export const BOOK_VOICE_WAIT = 0.4;

/** How long a page shows (seconds). */
export function pageSeconds(page) {
  if (page.seconds) return page.seconds;
  if (page.voice) return BOOK_VOICE_WAIT + STORY_VOICES[page.voice].seconds + BOOK_PAGE_REST;
  return Math.max(BOOK_PAGE_SECONDS, readingSeconds(page.words) + BOOK_PAGE_REST);
}

export const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/**
 * The book's boxes at zoom 1 ({ x, y, width, height }), around the middle of its open pages (0, 0):
 * the picture, the paper round it, and the cover round the paper (a little deeper at the bottom,
 * where the stack of pages shows).
 */
export function bookLayout() {
  const box = (width, height) => ({ x: -width / 2, y: -height / 2, width, height });
  const picture = box(BOOK_PICTURE.width, BOOK_PICTURE.height);
  const paper = box(picture.width + BOOK_PAPER * 2, picture.height + BOOK_PAPER * 2);
  const cover = {
    x: paper.x - BOOK_COVER, y: paper.y - BOOK_COVER,
    width: paper.width + BOOK_COVER * 2, height: paper.height + BOOK_COVER * 2 + BOOK_BLOCK,
  };
  return { picture, paper, cover };
}

/**
 * Where the book goes on a `view` ({ width, height }) at `zoom`: the middle of its open pages
 * ({ x, y }) and its scale. Far away it sits in the middle of the screen; near, it rises to
 * BOOK_MIDDLE_Y, clear of the dialog box.
 */
export function bookPlace(view, zoom) {
  const near = Math.min(1, Math.max(0, (zoom - BOOK_FAR) / (1 - BOOK_FAR)));
  return { x: view.width / 2, y: view.height / 2 + (BOOK_MIDDLE_Y - view.height / 2) * near, scale: zoom };
}

/**
 * When each page starts and ends (seconds into the shot), when the cover opens and closes
 * (`open`, `close`: { start, end }), and how long the whole book lasts.
 */
export function bookTimes(book) {
  const open = { start: BOOK_INTRO, end: BOOK_INTRO + BOOK_OPEN };
  let t = open.end;
  const pages = book.pages.map((page, i) => {
    const start = t;
    const end = start + pageSeconds(page);
    t = end + (i < book.pages.length - 1 ? BOOK_TURN : 0);
    return { start, end };
  });
  const close = { start: t, end: t + BOOK_CLOSE };
  return { pages, open, close, seconds: close.end + BOOK_OUTRO };
}

/**
 * How far left the book moves to keep itself in the middle of the screen, in cover widths, while
 * its cover is `cover` open (0 closed, 1 open): closed, only its right half is there, so it moves
 * a quarter of its width left; open, not at all.
 */
export const bookShift = (cover) => (cover === null ? 0 : 0.25 * (1 - ease(cover)));

/**
 * The book at `t` seconds: the page showing (`page`, its index), the page coming (`next`) and how
 * far it has turned (`turn`, 0 to 1) while a page turns, the camera's `zoom`, and `shown`, how much
 * of the book is seen (it fades in as the camera moves in, and out as it leaves). `cover`: how open
 * the front cover is (0 closed, 1 lying open on the left) while it is closed or swinging, else null.
 * `left`: how much the left page's picture shows (it appears as the book opens, fades as it closes).
 */
export function bookAt(book, t) {
  const { pages, open, close, seconds } = bookTimes(book);
  const last = pages.length - 1;
  const near = 1 + BOOK_DRIFT;
  const fadeIn = (from) => Math.min(1, Math.max(0, (t - from) / LEFT_APPEAR));
  if (t < BOOK_INTRO) {
    const k = ease(t / BOOK_INTRO);
    return {
      page: 0, next: null, turn: null, cover: 0, left: 0,
      zoom: BOOK_FAR + (1 - BOOK_FAR) * k, shown: Math.min(1, t / (BOOK_INTRO * 0.4)),
    };
  }
  if (t < open.end) {
    return { page: 0, next: null, turn: null, cover: (t - open.start) / BOOK_OPEN, left: 0, zoom: 1, shown: 1 };
  }
  for (let i = 0; i <= last; i++) {
    const { start, end } = pages[i];
    // The camera moves in slowly over each page, and back out a little as the page turns. The
    // first page's left picture appears as it opens, the last one's fades before it closes.
    const left = Math.min(i === 0 ? fadeIn(open.end) : 1, i === last ? 1 - fadeIn(end - LEFT_APPEAR) : 1);
    if (t <= end) {
      return { page: i, next: null, turn: null, cover: null, left, zoom: 1 + BOOK_DRIFT * ease((t - start) / (end - start)), shown: 1 };
    }
    if (i < last && t < pages[i + 1].start) {
      const k = (t - end) / BOOK_TURN;
      return { page: i, next: i + 1, turn: k, cover: null, left: 1, zoom: 1 + BOOK_DRIFT * (1 - ease(k)), shown: 1 };
    }
  }
  // The cover swings shut over the last page as the camera eases back to the closed book's zoom,
  // then the camera moves out and the room goes dark.
  if (t < close.end) {
    const k = (t - close.start) / BOOK_CLOSE;
    return { page: last, next: null, turn: null, cover: 1 - k, left: 0, zoom: near - BOOK_DRIFT * ease(k), shown: 1 };
  }
  const k = ease((t - close.end) / BOOK_OUTRO);
  return {
    page: last, next: null, turn: null, cover: 0, left: 0,
    zoom: 1 - (1 - BOOK_FAR) * k,
    shown: 1 - Math.min(1, Math.max(0, (t - (seconds - BOOK_OUTRO * 0.5)) / (BOOK_OUTRO * 0.5))),
  };
}

/**
 * A turning page at `turn` (0 to 1), bent like paper, in `strips` thin strips from the spine out to
 * the page's outer edge. The page swings over the spine (its angle there goes from flat on the right,
 * 0, to flat on the left, pi), and bends as it goes: its outer part is a little ahead, as if lifted
 * by its edge (`bend`, CURL_BEND; 0 for the stiff cover), so it curves. Each strip: `x0`, `x1`, where its spine side and outer side
 * are seen across the screen (in half-page widths from the spine: -1 to 1, negative on the left);
 * `scale`, how much nearer it looks as it lifts toward the viewer (CURL_EYE); `back`, whether its
 * back (the next page's left half) is seen rather than its front (this page's right half); `shade`,
 * how dark it is as it tilts away from the light; and `lift`, how high it is (for its shadow).
 */
export function curlAt(turn, strips = CURL_STRIPS, bend = CURL_BEND) {
  const swing = Math.PI * ease(turn);
  const out = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i < strips; i++) {
    const u = (i + 0.5) / strips;
    const angle = Math.min(Math.PI, swing + bend * Math.sin(swing) * u);
    const dx = Math.cos(angle) / strips;
    const dz = Math.sin(angle) / strips;
    const lift = z + dz / 2;
    const scale = CURL_EYE / (CURL_EYE - lift);
    const facing = Math.cos(angle);
    out.push({
      x0: x * scale, x1: (x + dx) * scale, scale, lift,
      back: facing < 0,
      shade: CURL_SHADE * (1 - Math.abs(facing)),
    });
    x += dx;
    z += dz;
  }
  return out;
}

/**
 * The book's words as a shot's timed lines ([{ t, who, text }]): the intro's, then each page's
 * lines: with its voice, changing at the voice's pauses (storyVoice.js voiceLines); without, read
 * one after the other from its start, each for as long as it takes to read (storyWords.js readLines).
 */
export function bookWords(book) {
  const { pages } = bookTimes(book);
  const lines = (book.intro ?? []).map((text) => ({ t: 0, who: book.who, text }));
  book.pages.forEach((page, i) => lines.push(...(page.voice
    ? voiceLines(book.who, page.words, STORY_VOICES[page.voice], pages[i].start + BOOK_VOICE_WAIT)
    : readLines(book.who, page.words, pages[i].start)).lines));
  return lines;
}

/** The book's recordings, when each plays ([{ t, name, seconds }], storyVoice.js voiceAt). */
export function bookVoices(book) {
  const { pages } = bookTimes(book);
  return book.pages.flatMap((page, i) => (page.voice
    ? [{ t: pages[i].start + BOOK_VOICE_WAIT, name: page.voice, seconds: STORY_VOICES[page.voice].seconds }]
    : []));
}
