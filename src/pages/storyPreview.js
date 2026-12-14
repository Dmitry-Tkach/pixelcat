// A page to watch the adventure's story shots while they're made (story-preview.html, and pages for
// one shot such as story-talking-preview.html; only in development: npm run dev, then the page). It plays one shot of data/adventure/storyOpening.js
// in AdventureStoryScene, over and over, and its controls change the scene's settings as it plays:
// pause, scrub through the shot's time, speed, how deep the layers feel, and what is shown. With
// "One after another" ticked, each shot plays once and the next one follows (to see how the wizard's
// room leads into his book and back). Click anywhere once to hear its sounds (the browser's rule).
import Phaser from 'phaser';
import { STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { AdventureStoryScene } from '../scenes/AdventureStoryScene.js';
import { AdventureStoryBookScene } from '../scenes/AdventureStoryBookScene.js';
import { AudioManager } from '../audio/AudioManager.js';

const el = (id) => document.getElementById(id);
const settings = {
  playing: true,
  speed: 1,
  strength: 1,
  shown: { cast: true, sparkles: true, glows: true, words: true, water: true, haze: true, life: true },
};
// The shot it opens on: the page's own (data-shot on its <body>, as story-talking-preview.html has),
// or ?shot=<name> in its address, or the first one.
let shot = [document.body.dataset.shot, new URLSearchParams(location.search).get('shot')]
  .find((id) => id && STORY_SHOTS[id]) ?? Object.keys(STORY_SHOTS)[0];

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#000000',
  // As the game draws (startGame.js): no edge smoothing, the strong graphics card if there are two.
  render: { antialiasGL: false, powerPreference: 'high-performance' },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [],
});
// The game's sound, as startGame.js makes it: the story scenes play their sounds through it, and it
// follows the game's sound switch. Browsers only allow sound after a click or a key press.
const audio = new AudioManager();
game.registry.set('audio', audio);
for (const event of ['pointerdown', 'keydown']) document.addEventListener(event, () => audio.unlock());
// A shot told from a book (the wizard's legend) plays in its own scene; the others in the parallax one.
const sceneFor = (id) => (STORY_SHOTS[id].book ? 'AdventureStoryBook' : 'AdventureStory');
game.scene.add('AdventureStory', AdventureStoryScene, false);
game.scene.add('AdventureStoryBook', AdventureStoryBookScene, false);
game.scene.start(sceneFor(shot), { shot, loop: true, settings });
const scene = () => game.scene.getScene(sceneFor(shot));

// Plays shot `id` from its start: over and over, or once when they play one after another.
const inOrder = () => el('inOrder').checked;
// When the last shot was started: a scene still shows its last run's end for a moment after it is
// asked to start again, which mustn't count as the new shot's end.
let playedAt = 0;
const play = (id) => {
  playedAt = performance.now();
  const before = sceneFor(shot);
  shot = id;
  const data = { shot, loop: !inOrder(), settings };
  if (sceneFor(shot) === before) scene().scene.restart(data);
  else {
    game.scene.stop(before);
    game.scene.start(sceneFor(shot), data);
  }
  light();
};
// One button for each shot; the chosen one is lit.
const shotButtons = Object.keys(STORY_SHOTS).map((id) => {
  const b = document.createElement('button');
  b.textContent = id;
  b.onclick = () => play(id);
  el('shots').append(b);
  return b;
});
el('inOrder').onchange = () => {
  const s = scene();
  if (s) s.loop = !inOrder();
};
const light = () => shotButtons.forEach((b) => b.classList.toggle('on', b.textContent === shot));
light();

el('play').onclick = () => {
  settings.playing = !settings.playing;
  el('play').textContent = settings.playing ? 'Pause' : 'Play';
};
el('restart').onclick = () => { scene().seconds = 0; };
el('time').oninput = () => {
  settings.playing = false;
  el('play').textContent = 'Play';
  scene().seconds = Number(el('time').value);
};
el('speed').oninput = () => { settings.speed = Number(el('speed').value); };
el('strength').oninput = () => { settings.strength = Number(el('strength').value); };
for (const what of Object.keys(settings.shown)) {
  el(what).onchange = () => { settings.shown[what] = el(what).checked; };
}

// The readouts and the time slider follow the scene.
const show = () => {
  const s = scene();
  if (s?.ready) {
    // At its end, the next shot follows (after the last, the first).
    const ids = Object.keys(STORY_SHOTS);
    const ended = s.shotId === shot && s.seconds >= STORY_SHOTS[shot].seconds && performance.now() - playedAt > 500;
    if (inOrder() && settings.playing && ended) play(ids[(ids.indexOf(shot) + 1) % ids.length]);
    el('time').max = STORY_SHOTS[shot].seconds;
    if (settings.playing) el('time').value = s.seconds;
    el('timeText').textContent = `${s.seconds.toFixed(1)} s`;
  }
  el('speedText').textContent = `${settings.speed.toFixed(2)}x`;
  el('strengthText').textContent = `${settings.strength.toFixed(2)}x`;
  requestAnimationFrame(show);
};
show();
