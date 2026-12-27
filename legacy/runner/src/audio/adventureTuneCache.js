// The adventure's decoded tunes, kept while they're needed and let go after (the owner's choice,
// 2026-12-26). A looping tune must be decoded whole, and decoded it's big: a two-minute song takes
// about 45 MB of memory, the legend's 96 MB. Kept for ever, as before, a story and a few levels held
// 300-570 MB. Now a tune is kept while something plays it (or is paused on it), and the last
// KEEP_UNUSED tunes no longer played are kept too, so restarting a level or coming back from a set
// piece's tune doesn't wait for it to decode again. Older ones are let go, and decoded again from
// their file (kept, small) if they're played again. Plain logic, no Web Audio, so it can be tested.

// How many tunes nobody plays now are kept decoded, the latest: two, a level's music and its
// ambience, both back at once when it starts again; and no more than UNUSED_BUDGET bytes of them,
// so a long one (the legend's 96 MB) isn't kept after the story.
export const KEEP_UNUSED = 2;
export const UNUSED_BUDGET = 100 * 1024 * 1024;

// A decoded tune's size in memory: 4 bytes a sample, each channel (a Web Audio AudioBuffer).
const bufferBytes = (buffer) => (buffer?.length ?? 0) * (buffer?.numberOfChannels ?? 0) * 4;

export class TuneCache {
  /** decode(url): a promise of the decoded tune. keepUnused, budget: see KEEP_UNUSED; sizeOf(tune): its bytes. */
  constructor(decode, { keepUnused = KEEP_UNUSED, budget = UNUSED_BUDGET, sizeOf = bufferBytes } = {}) {
    this.decode = decode;
    this.keepUnused = keepUnused;
    this.budget = budget;
    this.sizeOf = sizeOf;
    this.tunes = new Map(); // url -> { promise, users }, the least recently used first
  }

  /** A tune for one more player: its decoded promise (decoded now, or kept from before). */
  use(url) {
    let tune = this.tunes.get(url);
    if (tune) this.tunes.delete(url); // moved to the end: the latest used
    else {
      tune = { promise: this.decode(url), users: 0, bytes: 0 };
      tune.promise.then((decoded) => { tune.bytes = this.sizeOf(decoded); }, () => {});
    }
    tune.users += 1;
    this.tunes.set(url, tune);
    return tune.promise;
  }

  /** One player is done with it: when nobody plays it, it's kept a while, then let go. */
  release(url) {
    const tune = this.tunes.get(url);
    if (!tune) return;
    tune.users = Math.max(0, tune.users - 1);
    if (tune.users === 0) { // the latest let go: to the end
      this.tunes.delete(url);
      this.tunes.set(url, tune);
    }
    this.trim();
  }

  /** Forgets it (its file failed): the next play tries again. */
  forget(url) {
    this.tunes.delete(url);
  }

  // Keeps the newest unused tunes, up to `keepUnused` of them and `budget` bytes; lets the rest go.
  trim() {
    const unused = [...this.tunes].filter(([, tune]) => tune.users === 0).reverse(); // the newest first
    let count = 0, bytes = 0;
    for (const [url, tune] of unused) {
      if (count < this.keepUnused && bytes + tune.bytes <= this.budget) { count += 1; bytes += tune.bytes; } else this.tunes.delete(url);
    }
  }

  /** The tunes kept decoded now (for the tests). */
  get kept() {
    return [...this.tunes.keys()];
  }
}
