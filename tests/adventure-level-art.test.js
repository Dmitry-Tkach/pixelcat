import { existsSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { BOSS_ARENAS } from '../src/data/adventure/bossArenas.js';
import { CAVES_DEEP_LEVEL } from '../src/data/adventure/caves1.js';
import { ADVENTURE_ART, ADVENTURE_LEVELS, adventureArtKey, adventureKey, adventurePath } from '../src/data/adventure/index.js';
import { levelParts, partsId, worldPictures } from '../src/systems/adventure/levelParts.js';
import { loadLevelArt, makeLevelAnims } from '../src/scenes/adventureLevelArt.js';

vi.mock('phaser', () => ({ default: {} }));

const level = (id) => ADVENTURE_LEVELS.find((l) => l.id === id);

// A stand-in for a scene and its loader: every file asked for "arrives", lists with one part each.
function fakeScene(fail = () => false) {
  const textures = new Set(), json = new Map(), anims = new Map(), registry = new Map();
  const load = new EventEmitter();
  let queue = [];
  const ask = (kind) => (key, url) => { queue.push({ kind, key, url }); return load; };
  Object.assign(load, { image: ask('image'), atlas: ask('image'), multiatlas: ask('image'), json: ask('json') });
  const run = () => {
    while (queue.length) {
      const { kind, key, url } = queue.shift();
      if (fail(key)) { load.emit('loaderror', { key }); continue; }
      if (kind === 'image') { textures.add(key); continue; }
      const list = { url, parts: { one: {} }, chunks: [], colours: ['green'], anims: { walk: { frames: 1 } } };
      json.set(key, list);
      load.emit(`filecomplete-json-${key}`, key, 'json', list);
    }
    load.emit('complete');
  };
  return {
    load, run,
    registry: { get: (k) => registry.get(k), set: (k, v) => registry.set(k, v) },
    textures: { getTextureKeys: () => [...textures], exists: (k) => textures.has(k), remove: (k) => textures.delete(k), add: (k) => textures.add(k) },
    cache: { json: { getKeys: () => [...json.keys()], remove: (k) => json.delete(k) } },
    anims: {
      anims: { getArray: () => [...anims.values()] }, exists: (k) => anims.has(k), remove: (k) => anims.delete(k),
      create: ({ key, frames }) => anims.set(key, { key, frames: frames.map((f) => ({ textureKey: f.key })) }),
    },
  };
}
const open = (scene, what) => {
  const loads = loadLevelArt(scene, what);
  if (loads) scene.run();
  makeLevelAnims(scene, what);
  return loads;
};

describe('the art a level needs', () => {
  it.each([...ADVENTURE_LEVELS, CAVES_DEEP_LEVEL, ...Object.values(BOSS_ARENAS)].map((l) => [l.id, l]))('%s finds every picture its world may ask for', (_id, l) => {
    const loaded = new Set(worldPictures(l.world).map(({ world, name }) => adventureKey(world, name)));
    for (const names of [ADVENTURE_ART.wood, ADVENTURE_ART[l.world]]) {
      for (const name of names) expect(loaded.has(adventureArtKey(l.world, name)), name).toBe(true);
    }
    for (const { world, name } of worldPictures(l.world)) expect(existsSync(`public/${adventurePath(world, name)}`), name).toBe(true);
  });

  it('has its bosses and creatures only where they are', () => {
    expect(levelParts(level('wood-1'))).toEqual({ world: 'wood', bosses: [], extras: [] });
    expect(levelParts(level('wood-3')).extras).toEqual(['rootbreaker']);
    expect(levelParts(level('autumn-3')).extras).toEqual(['owl', 'rune']);
    expect(levelParts(BOSS_ARENAS.troll1).bosses).toEqual(['troll1']);
    expect(levelParts(CAVES_DEEP_LEVEL).extras).toEqual(['crystals']);
    expect(partsId(levelParts(level('wood-1')))).toBe(partsId(levelParts(level('wood-2'))));
  });
});

describe('loading it', () => {
  it('keeps one level\'s at a time, and nothing twice', () => {
    const scene = fakeScene();
    scene.textures.add('shared'); // what every level uses
    expect(open(scene, level('autumn-3'))).toBe(true);
    expect(scene.textures.exists('owl-one')).toBe(true);
    expect(scene.anims.exists('adventure-autumn-coin-spin') || scene.anims.exists('adventure-wood-coin-spin')).toBe(true);
    expect(open(scene, level('autumn-3'))).toBe(false); // tried again: all there
    expect(open(scene, level('wood-1'))).toBe(true);
    expect(scene.textures.exists('owl-one')).toBe(false);
    expect(scene.textures.exists(adventureKey('autumn', 'layer-sky'))).toBe(false);
    expect(scene.textures.exists('shared')).toBe(true);
    // No animation is left of pictures that are gone.
    for (const { frames } of scene.anims.anims.getArray()) for (const { textureKey } of frames) expect(scene.textures.exists(textureKey)).toBe(true);
    // And back: the owl's parts, known only from their list, come again.
    open(scene, level('autumn-3'));
    expect(scene.textures.exists('owl-one')).toBe(true);
    expect(scene.load.listenerCount('progress') + scene.load.listenerCount('loaderror')).toBe(0);
  });

  it('loads it again if something didn\'t come', () => {
    let down = true;
    const scene = fakeScene((key) => down && key.includes('layer-sky'));
    open(scene, level('wood-1'));
    down = false;
    expect(open(scene, level('wood-1'))).toBe(true);
    expect(scene.textures.exists(adventureKey('wood', 'layer-sky'))).toBe(true);
    expect(open(scene, level('wood-1'))).toBe(false);
  });
});
