import { STORY_OPENING, STORY_SHOTS } from '../../data/adventure/storyOpening.js';
import { markStorySeen, nextStoryShot, storySceneFor } from './storyRun.js';

// Plays the opening story in the game, shot after shot (data/adventure/storyOpening.js
// STORY_OPENING), each in its scene (AdventureStoryScene, or AdventureStoryBookScene for the book),
// from a menu scene: the circle closes over the menus, the story plays, and at its end, or when the
// player skips it (the Skip button, or Escape), it's kept as seen and `then(scene)` runs from the
// last story scene (to open the first level, or go back to the home screen).
export function runStory(from, then, order = STORY_OPENING) {
  const { screenFx } = from;
  from.screenFx.cover(() => {
    from.time.paused = false;
    from.audio.stopMusic();
    from.anims.resumeAll();
    from.overlay.hide();
    playShot(from, order[0], true);
  });

  // Starts one shot, and listens for its end, or a skip.
  function playShot(current, id, first = false) {
    const key = storySceneFor(STORY_SHOTS[id]);
    const story = current.scene.get(key);
    let left = false;
    // A shot's scene says it's done every moment after its end, and a scene keeps its listeners
    // from one shot to the next: so each shot's are taken off as it's left.
    const leave = (next) => {
      if (left) return;
      left = true;
      story.events.off('story-shot-done', onDone);
      story.events.off('story-skip', onSkip);
      next();
    };
    const onDone = (shotId) => {
      if (shotId !== id) return;
      leave(() => {
        const after = nextStoryShot(order, id);
        if (after) playShot(story, after);
        else finish(story);
      });
    };
    const onSkip = (shotId) => {
      if (shotId === id) leave(() => finish(story));
    };
    story.events.on('story-shot-done', onDone);
    story.events.on('story-skip', onSkip);
    if (first) story.events.once('create', () => screenFx.reveal()); // the circle opens on the story
    current.scene.start(key, { shot: id, loop: false });
  }

  function finish(story) {
    markStorySeen();
    screenFx.cover(() => then(story));
  }
}
