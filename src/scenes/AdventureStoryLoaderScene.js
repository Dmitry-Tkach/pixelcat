import Phaser from 'phaser';
import { STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { loadFiles, manifestKey, storyFiles, storyLayerFiles } from '../systems/adventure/storyFiles.js';

// Loads the story's shots ahead, one after another, while the menus or the shot before plays, so no
// scene opens on black, waiting for its pictures. It shows nothing: it's a scene only because Phaser's loader
// belongs to one, and a story scene's own loader stops with it. storyLoader(scene) gives it.

const KEY = 'AdventureStoryLoader';
const STORY_KEYS = /^(story|book)-/; // its pictures' names (systems/adventure/storyFiles.js)
const PARALLEL = 4; // files at once: few, so what's playing stays smooth

export class AdventureStoryLoaderScene extends Phaser.Scene {
  constructor() {
    super({ key: KEY, loader: { maxParallelDownloads: PARALLEL } });
    this.queue = []; // the shots still to load, in order
    this.loaded = new Set();
    this.waiting = []; // { id, then }
    this.busy = null; // the shot loading now
    this.awake = false; // whether the scene has started, so its loader works
  }

  create() {
    this.awake = true;
    this.next();
  }

  /** Loads these shots next, in this order, before any asked for earlier. */
  prepare(ids) {
    this.letGo = false;
    const wanted = ids.filter((id) => !this.loaded.has(id) && id !== this.busy);
    this.queue = [...wanted, ...this.queue.filter((id) => !wanted.includes(id))];
    this.next();
  }

  /** The story's over: loads no more after the shot it's on, and nobody waits. */
  finish() {
    this.queue = [];
    this.waiting = [];
  }

  /** A level opens: the story's pictures are let go, as a phone's memory is small. They load again when it's played again. */
  free() {
    this.finish();
    this.letGo = true; // the shot still loading, if any, goes as it's done
    for (const key of this.textures.getTextureKeys()) if (STORY_KEYS.test(key)) this.textures.remove(key);
    this.loaded.clear();
  }

  isReady(id) {
    return this.loaded.has(id);
  }

  /** Runs `then` once shot `id` is loaded: at once if it is already. */
  whenReady(id, then) {
    if (this.isReady(id)) then();
    else this.waiting.push({ id, then });
  }

  next() {
    if (!this.awake || this.busy || !this.queue.length) return;
    const id = this.queue.shift();
    this.busy = id;
    // Its layers' pictures are only known from its layers.json, so they load in a second step.
    this.loadAll(storyFiles(id), () => {
      this.loadAll(storyLayerFiles(id, this.cache.json.get(manifestKey(STORY_SHOTS[id]))), () => this.done(id));
    });
  }

  loadAll(files, then) {
    loadFiles(this, files);
    this.load.once('complete', then);
    this.load.start();
  }

  // Loaded. (A file that failed is tried again by the shot's own scene.)
  done(id) {
    this.busy = null;
    if (this.letGo) return this.free();
    this.loaded.add(id);
    const ready = this.waiting.filter((w) => w.id === id);
    this.waiting = this.waiting.filter((w) => w.id !== id);
    for (const { then } of ready) then();
    this.next();
  }
}

/** As a level opens: the story's pictures, if any, are let go. */
export const freeStory = (scene) => scene.scene.get(KEY)?.free();

/** The story's loader, started if it isn't yet, from any scene. */
export function storyLoader(scene) {
  const loader = scene.scene.get(KEY);
  if (!loader.awake && !loader.asked) {
    loader.asked = true;
    scene.scene.launch(KEY);
  }
  return loader;
}
