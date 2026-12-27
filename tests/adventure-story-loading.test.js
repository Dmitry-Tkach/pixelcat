import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { STORY_OPENING, STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { loadFiles, manifestKey, storyFiles, storyLayerFiles } from '../src/systems/adventure/storyFiles.js';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));
const { AdventureStoryLoaderScene } = await import('../src/scenes/AdventureStoryLoaderScene.js');

const read = (url) => JSON.parse(readFileSync(`public/${url}`, 'utf8'));

// A loader scene whose files arrive only when the test says so (arrive), as Phaser's does: `complete` is
// told once everything asked for is in, at once if there was nothing to fetch.
function slowLoader() {
  const scene = new AdventureStoryLoaderScene();
  const have = new Map();
  let asked = [], onComplete = null;
  const ask = (type) => (key, url) => {
    if (have.has(key) || asked.some((f) => f.key === key)) throw new Error(`${key} asked for twice`);
    asked.push({ type, key, url });
  };
  const complete = () => { const told = onComplete; onComplete = null; told?.(); };
  const cache = { exists: (key) => have.has(key), get: (key) => have.get(key) };
  scene.textures = cache;
  scene.cache = { json: cache, binary: cache };
  scene.load = {
    image: ask('image'), json: ask('json'), binary: ask('binary'),
    once: (event, then) => { onComplete = then; },
    start: () => { if (!asked.length) complete(); },
  };
  const arrive = () => {
    for (const { type, key, url } of asked) have.set(key, type === 'json' ? read(url) : true);
    asked = [];
    complete();
  };
  return { scene, have, arrive, asked: () => asked };
}

describe("the story's files", () => {
  it('lists every file of every shot, all there', () => {
    for (const id of STORY_OPENING) {
      const shot = STORY_SHOTS[id];
      const files = storyFiles(id);
      const manifest = shot.book ? null : read(files.find((f) => f.key === manifestKey(shot)).url);
      const layers = storyLayerFiles(id, manifest);
      expect(layers.length > 0, id).toBe(!shot.book);
      for (const { url } of [...files, ...layers]) expect(existsSync(`public/${url}`), url).toBe(true);
    }
  });

  it('asks only for what the game does not have, each once', () => {
    const { scene, have, asked } = slowLoader();
    have.set('a', true);
    loadFiles(scene, [{ type: 'image', key: 'a', url: 'a' }, { type: 'image', key: 'b', url: 'b' }, { type: 'image', key: 'b', url: 'b' }]);
    expect(asked().map((f) => f.key)).toEqual(['b']);
  });
});

describe("the story's loader", () => {
  it('loads the shots one after another, each with its layers, never a file twice', () => {
    const { scene, have, arrive, asked } = slowLoader();
    const ready = [];
    scene.prepare(STORY_OPENING);
    for (const id of STORY_OPENING) scene.whenReady(id, () => ready.push(id));
    expect(asked()).toEqual([]); // not before the scene has started
    scene.create();
    expect(scene.isReady(STORY_OPENING[0])).toBe(false);
    arrive(); // its list of layers
    expect(ready).toEqual([]);
    arrive(); // and their pictures
    expect(ready).toEqual([STORY_OPENING[0]]);
    for (let i = 0; i < 40 && asked().length; i++) arrive();
    expect(ready).toEqual(STORY_OPENING);
    // Each shot's own scene then has nothing left to load, so it draws at once.
    for (const id of STORY_OPENING) {
      const files = [...storyFiles(id), ...storyLayerFiles(id, have.get(manifestKey(STORY_SHOTS[id])))];
      expect(files.filter((f) => !have.has(f.key)), id).toEqual([]);
    }
  });

  it('goes on from the home screen\'s first shot into the story, and stops when it is skipped', () => {
    const { scene, arrive, asked } = slowLoader();
    scene.create();
    scene.prepare(STORY_OPENING.slice(0, 1));
    scene.prepare(STORY_OPENING); // the story opened while its first shot still loads
    expect(scene.queue).toEqual(STORY_OPENING.slice(1));
    const told = vi.fn();
    scene.whenReady(STORY_OPENING[1], told);
    scene.finish();
    while (asked().length) arrive();
    expect(scene.isReady(STORY_OPENING[0])).toBe(true); // what it was on is finished
    expect(scene.isReady(STORY_OPENING[1])).toBe(false);
    expect(told).not.toHaveBeenCalled();
    scene.prepare(STORY_OPENING); // the story again
    while (asked().length) arrive();
    expect(scene.isReady(STORY_OPENING.at(-1))).toBe(true);
  });
});
