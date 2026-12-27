import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../../data/adventure/storyOpening.js';
import { STORY_LEGEND_PATH } from '../../data/adventure/storyLegend.js';
import { STORY_VOICE_PATH } from '../../data/adventure/storyVoices.js';

// What each shot of the story needs loaded, in one place, with no Phaser: for its own scene, and for the
// story's loader (scenes/AdventureStoryLoaderScene.js), which loads each shot while the one before it plays.
// A file: { type: 'image' | 'json' | 'binary', key, url }.

/** The key of a painting's list of layers (layers.json). */
export const manifestKey = (shot) => `story-${shot.painting}`;
/** The key of one of its layers' pictures. */
export const layerKey = (shot, layer) => `story-${shot.painting}-${layer.file}`;

const image = (key, url) => ({ type: 'image', key, url });

/** The files a shot needs first: all of a book's; for a painting, all but its layers' pictures. */
export function storyFiles(id) {
  const shot = STORY_SHOTS[id];
  const voices = (shot.voices ?? []).map(({ name }) => ({ type: 'binary', key: `voice-${name}`, url: `${STORY_VOICE_PATH}/${name}.mp3` }));
  if (shot.book) {
    const at = (file) => `${STORY_LEGEND_PATH}/${file}`;
    return [
      image('book-room', at('room.webp')), image('book-cover', at('book.png')),
      image('book-front', at('front.png')), image('book-gutter', at('gutter.png')),
      ...shot.book.pages.map(({ picture }) => image(`book-${picture}`, at(`${picture}.webp`))),
      ...voices,
    ];
  }
  // Each character's own pictures, and those of the poses it changes into.
  const whos = new Set(shot.cast.flatMap((spot) => [spot.who, ...(spot.poses ?? []).map((pose) => pose.who)]));
  return [
    { type: 'json', key: manifestKey(shot), url: `${STORY_PATH}/opening/${shot.painting}/layers.json` },
    ...(shot.flying ?? []).map(({ picture }) => image(`story-fly-${picture}`, picture)),
    ...[...whos].flatMap((who) => STORY_CHARACTERS[who].frames.map((file, i) => image(`story-${who}-${i}`, file))),
    ...voices,
  ];
}

/** The pictures of a painting's layers, and each pose's of a drawn character, from its layers.json. */
export function storyLayerFiles(id, manifest) {
  const shot = STORY_SHOTS[id];
  if (shot.book || !manifest) return [];
  return manifest.layers.flatMap((layer) => [layer, ...Object.values(layer.poses ?? {})])
    .map((layer) => image(layerKey(shot, layer), `${STORY_PATH}/opening/${shot.painting}/${layer.file}`));
}

/** Puts files in a scene's loader, but those the game has already (or that come twice). */
export function loadFiles(scene, files) {
  const has = { image: (key) => scene.textures.exists(key), json: (key) => scene.cache.json.exists(key), binary: (key) => scene.cache.binary.exists(key) };
  const asked = new Set();
  for (const { type, key, url } of files) {
    if (asked.has(key) || has[type](key)) continue;
    asked.add(key);
    scene.load[type](key, url);
  }
}
