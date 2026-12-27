import { STORY_AMBIENCE, STORY_MUSIC, STORY_OPENING, STORY_SHOTS } from '../../data/adventure/storyOpening.js';
import { ADVENTURE_RECORDINGS, ADVENTURE_SOUNDS } from '../../data/adventure/recordings.js';
import { AdventureTune } from '../../audio/adventureTune.js';
import { storyLoader } from '../../scenes/AdventureStoryLoaderScene.js';
import { markStorySeen, nextStoryShot, storyMusicFor, storySceneFor } from './storyRun.js';

// Plays the opening story in the game, shot after shot (data/adventure/storyOpening.js
// STORY_OPENING), each in its scene (AdventureStoryScene, or AdventureStoryBookScene for the book),
// from a menu scene: the circle closes over the menus, the story plays, and at its end, or when the
// player skips it (the Skip button, or Escape), it's kept as seen and `then(scene)` runs from the
// last story scene (to open the first level, or go back to the home screen). Its music
// (STORY_MUSIC) plays under the shots it's for, and its sounds that go on (STORY_AMBIENCE) too.
// Each shot's pictures and sounds load while the ones before it play (AdventureStoryLoaderScene.js), and a
// shot only opens once it has them: on a slow connection the shot before holds its last picture, or the
// circle stays closed, with a word that it's loading.
export function runStory(from, then, order = STORY_OPENING) {
  const { screenFx, audio } = from;
  let music = null; // the story's music playing
  // The music for shot `id`: its tune goes on, starts, or fades out.
  const playMusic = (id) => {
    const next = id ? storyMusicFor(STORY_MUSIC, id) : null;
    if (next === music) return;
    if (music) audio.fadeOutMusic(music.fadeOut);
    music = next;
    if (music) audio.startRecording(ADVENTURE_RECORDINGS[music.tune]);
  };
  let ambience = null; // the story's sound that goes on (STORY_AMBIENCE's)
  // The sound that goes on for shot `id`: it goes on, starts, or fades out.
  const playAmbience = (id) => {
    const next = id ? storyMusicFor(STORY_AMBIENCE, id) : null;
    if (next === ambience) return;
    if (ambience) audio.stopAmbience(ambience.sound);
    ambience = next;
    if (ambience) audio.startAmbience(ambience.sound, ADVENTURE_SOUNDS[ambience.sound], ADVENTURE_SOUNDS[ambience.sound].volume);
  };
  // A shot's music and sound that goes on, fetched after its pictures, which it can't open without.
  const fetchSounds = (id) => {
    const tune = storyMusicFor(STORY_MUSIC, id), sound = storyMusicFor(STORY_AMBIENCE, id);
    if (tune) AdventureTune.preload(ADVENTURE_RECORDINGS[tune.tune].file);
    if (sound) AdventureTune.preload(ADVENTURE_SOUNDS[sound.sound].file);
  };
  const loader = storyLoader(from);
  loader.prepare(order);
  for (const id of order) loader.whenReady(id, () => fetchSounds(id));
  from.screenFx.cover(() => {
    from.time.paused = false;
    from.audio.stopMusic();
    from.anims.resumeAll();
    from.overlay.hide();
    screenFx.waiting(!loader.isReady(order[0]));
    loader.whenReady(order[0], () => playShot(from, order[0], true));
  });

  // Starts one shot, and listens for its end, or a skip.
  function playShot(current, id, first = false) {
    const key = storySceneFor(STORY_SHOTS[id]);
    screenFx.waiting(false);
    playMusic(id);
    playAmbience(id);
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
      const after = nextStoryShot(order, id);
      // Not loaded yet: this shot holds its end (it says it's done every moment) until it is.
      if (after && !loader.isReady(after)) {
        screenFx.waiting(true);
        return;
      }
      leave(() => {
        if (after) playShot(story, after);
        else finish(story);
      });
    };
    const onSkip = (shotId) => {
      if (shotId === id) leave(() => finish(story));
    };
    story.events.on('story-shot-done', onDone);
    story.events.on('story-skip', onSkip);
    if (first) story.events.once('story-ready', () => screenFx.reveal()); // the circle opens on the story, once it's drawn
    current.scene.start(key, { shot: id, loop: false });
  }

  function finish(story) {
    playMusic(null);
    playAmbience(null);
    markStorySeen();
    loader.finish();
    screenFx.waiting(false);
    screenFx.cover(() => then(story));
  }
}
