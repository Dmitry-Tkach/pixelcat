// The story's book, without Phaser: when each of its pages shows, when they turn, how near the
// camera is, and where the book's parts go. AdventureStoryBookScene draws it; tools/story-frame.mjs
// draws the same, to check it in pictures. The legend (data/adventure/storyLegend.js) is told this
// way: the wizard opens his old book, the camera moves into it, and the pages turn one by one.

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
// The book shot's times, in seconds: moving in, a page turning, moving out at the end.
export const BOOK_INTRO = 2.2;
export const BOOK_TURN = 1.1;
export const BOOK_OUTRO = 1.8;
// A page shows this long unless it says otherwise.
export const BOOK_PAGE_SECONDS = 6.5;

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

/** When each page starts and ends (seconds into the shot), and how long the whole book lasts. */
export function bookTimes(book) {
  let t = BOOK_INTRO;
  const pages = book.pages.map((page, i) => {
    const start = t;
    const end = start + (page.seconds ?? BOOK_PAGE_SECONDS);
    t = end + (i < book.pages.length - 1 ? BOOK_TURN : 0);
    return { start, end };
  });
  return { pages, seconds: t + BOOK_OUTRO };
}

/**
 * The book at `t` seconds: the page showing (`page`, its index), the page coming (`next`) and how
 * far it has turned (`turn`, 0 to 1) while a page turns, the camera's `zoom`, and `shown`, how much
 * of the book is seen (it fades in as the camera moves in, and out as it leaves).
 */
export function bookAt(book, t) {
  const { pages, seconds } = bookTimes(book);
  const last = pages.length - 1;
  if (t < BOOK_INTRO) {
    const k = ease(t / BOOK_INTRO);
    return { page: 0, next: null, turn: null, zoom: BOOK_FAR + (1 - BOOK_FAR) * k, shown: Math.min(1, t / (BOOK_INTRO * 0.4)) };
  }
  for (let i = 0; i <= last; i++) {
    const { start, end } = pages[i];
    // The camera moves in slowly over each page, and back out a little as the page turns.
    if (t <= end) return { page: i, next: null, turn: null, zoom: 1 + BOOK_DRIFT * ease((t - start) / (end - start)), shown: 1 };
    if (i < last && t < pages[i + 1].start) {
      const k = (t - end) / BOOK_TURN;
      return { page: i, next: i + 1, turn: k, zoom: 1 + BOOK_DRIFT * (1 - ease(k)), shown: 1 };
    }
  }
  const k = ease((t - pages[last].end) / BOOK_OUTRO);
  return {
    page: last, next: null, turn: null,
    zoom: 1 + BOOK_DRIFT - (1 + BOOK_DRIFT - BOOK_FAR) * k,
    shown: 1 - Math.min(1, Math.max(0, (t - (seconds - BOOK_OUTRO * 0.5)) / (BOOK_OUTRO * 0.5))),
  };
}

/**
 * How a turning page looks at `turn` (0 to 1): the right half of the page showing folds over to
 * the gutter, then the next page's left half unfolds from it. `side`: which half is in the air,
 * 'right' (the old page's) or 'left' (the new one's); `width`: its width, of a half page (1 flat,
 * 0 on its edge); `shade`: how dark it is (darker as it stands up from the page).
 */
export function turnAt(turn) {
  const k = ease(turn);
  const side = k < 0.5 ? 'right' : 'left';
  const width = side === 'right' ? 1 - k * 2 : k * 2 - 1;
  return { side, width, shade: 0.45 * (1 - width) };
}

/**
 * The book's words as a shot's timed lines ([{ t, who, text }]): the intro's, then each page's
 * lines spread evenly over its time.
 */
export function bookWords(book) {
  const { pages } = bookTimes(book);
  const lines = (book.intro ?? []).map((text) => ({ t: 0, who: book.who, text }));
  book.pages.forEach((page, i) => {
    const { start, end } = pages[i];
    page.words.forEach((text, k) => lines.push({ t: start + ((end - start) * k) / page.words.length, who: book.who, text }));
  });
  return lines;
}
