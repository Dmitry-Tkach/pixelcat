// The opening story's run through the game, with no Phaser, so it can be tested: which shot comes
// next, which scene plays a shot, and whether the player has seen it (kept in the browser, apart
// from the levels' progress). AdventureStoryRun.js plays it.

// Where the browser keeps that the opening was seen.
export const STORY_SEEN_KEY = 'cat-escape-adventure-story';

/** The shot after `id` in `order`, or null after the last. */
export function nextStoryShot(order, id) {
  const i = order.indexOf(id);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
}

/** The story's music (STORY_MUSIC's) a shot plays under, or null for none. */
export function storyMusicFor(music, id) {
  return music.find((m) => m.shots.includes(id)) ?? null;
}

/** The scene that plays a shot: a book's in the book scene, the others in the parallax one. */
export function storySceneFor(shot) {
  return shot.book ? 'AdventureStoryBook' : 'AdventureStory';
}

/** Whether the opening plays before a level: the first level, if it hasn't been seen. */
export function storyBeforeLevel(levelIndex, seen) {
  return levelIndex === 0 && !seen;
}

/** Whether the player has seen the opening (a browser that keeps nothing counts as not). */
export function storySeen(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(STORY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Keeps that the opening was seen (watched to its end, or skipped). */
export function markStorySeen(storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORY_SEEN_KEY, '1');
  } catch {
    // A browser that keeps nothing (private mode): it plays again next time.
  }
}
