import { ADVENTURE_ART, adventureArtWorld, adventureKey, adventurePath } from '../data/adventure/index.js';
import { RB_ART, rbKey, rbPath } from '../data/adventure/rootbreaker.js';
import { BOSSES, bossAnimKey, bossFrameCount, bossKey, bossPath } from '../data/adventure/bosses.js';
import { RAY_ART, RAY_GLASS, RAY_SPLIT, rayKey } from '../data/adventure/rays.js';
import { RESONANCE_ART, resonanceKey, resonancePictures } from '../data/adventure/resonance.js';
import { GEODE_ART, geodeKey, geodePictures } from '../data/adventure/geode.js';
import { ERUPTION_ART, eruptionKey, eruptionPictures } from '../data/adventure/eruption.js';
import { GOLEM_ART, GOLEM_KEY, MIRROR_ART, ROOF_FALL, mirrorKey, mirrorPictures, roofKey, roofPictures } from '../data/adventure/golem.js';
import { GIANT_ART, GIANT_PATH, OAK_FRAMES, giantKey, oakFrameKey } from '../data/adventure/giant.js';
import { OWL_PATH, owlFxKey, owlPartKey, owletPartKey } from '../data/adventure/owl.js';
import { RUNE_STONE, runeStoneKey } from '../data/adventure/rocks.js';
import { levelParts, partsId, worldPictures } from '../systems/adventure/levelParts.js';

// A level's own art, loaded as the level opens: its world's pictures, and its bosses, owl, crystals... (which:
// systems/adventure/levelParts.js). Only one level's is kept. Going on to a level that needs other art, the
// last one's is let go first, so a phone's small memory is enough. What every level shares is adventureLoading.js.

const HELD = 'levelArt'; // in the game's registry: { id, textures, lists }, the art in memory now

/**
 * In a level's preload: puts its art in the scene's loader, unless it's there already. Says whether there's
 * anything to load. onProgress(share): how far it's got.
 */
export function loadLevelArt(scene, level, onProgress = () => {}) {
  const parts = levelParts(level), id = partsId(parts);
  if (scene.registry.get(HELD)?.id === id) return false;
  freeLevelArt(scene);
  const had = { textures: new Set(scene.textures.getTextureKeys()), lists: new Set(scene.cache.json.getKeys()) };
  let whole = true;
  const failed = () => { whole = false; };
  scene.load.on('progress', onProgress);
  scene.load.on('loaderror', failed);
  scene.load.once('complete', () => {
    scene.load.off('progress', onProgress).off('loaderror', failed);
    scene.registry.set(HELD, {
      id: whole ? id : null, // something didn't come (a lost connection): all of it is loaded again next time
      textures: scene.textures.getTextureKeys().filter((key) => !had.textures.has(key)),
      lists: scene.cache.json.getKeys().filter((key) => !had.lists.has(key)),
    });
  });
  for (const { world, name } of worldPictures(parts.world)) scene.load.image(adventureKey(world, name), adventurePath(world, name));
  for (const extra of parts.extras) LOAD_EXTRA[extra](scene);
  loadBosses(scene, parts.bosses);
  return true;
}

/** Lets go of the last level's art, with the animations made of it. */
function freeLevelArt(scene) {
  const held = scene.registry.get(HELD);
  if (!held) return;
  const gone = new Set(held.textures);
  for (const anim of scene.anims.anims.getArray()) {
    if (anim.frames.some((frame) => gone.has(frame.textureKey))) scene.anims.remove(anim.key);
  }
  for (const key of gone) if (scene.textures.exists(key)) scene.textures.remove(key);
  for (const key of held.lists) scene.cache.json.remove(key); // so its pictures are loaded again with it
  scene.registry.set(HELD, null);
}

/** Every world's art and every boss's, for the pages that show them all (pages/characterSprites.js). */
export function loadAllLevelArt(scene) {
  for (const [world, names] of Object.entries(ADVENTURE_ART)) {
    for (const name of names) scene.load.image(adventureKey(world, name), adventurePath(world, name));
  }
  for (const load of Object.values(LOAD_EXTRA)) load(scene);
  loadBosses(scene, Object.keys(BOSSES));
}

/** Makes the animations of a level's art: its world's spinning coins, and its bosses'. */
export function makeLevelAnims(scene, level) {
  const { world, bosses } = levelParts(level);
  makeAnims(scene, [world], bosses);
}

export const makeAllLevelAnims = (scene) => makeAnims(scene, Object.keys(ADVENTURE_ART), Object.keys(BOSSES));

function makeAnims(scene, worlds, bosses) {
  for (const world of new Set(worlds.map((w) => adventureArtWorld(w, 'coin-1')))) {
    const key = adventureKey(world, 'coin-spin');
    if (scene.anims.exists(key)) continue;
    scene.anims.create({ key, frames: [1, 2, 3, 4, 5, 6].map((n) => ({ key: adventureKey(world, `coin-${n}`) })), frameRate: 10, repeat: -1 });
  }
  for (const kind of bosses) {
    for (const [anim, info] of Object.entries(BOSSES[kind].anims)) {
      if (scene.anims.exists(bossAnimKey(kind, anim))) continue;
      scene.anims.create({
        key: bossAnimKey(kind, anim),
        frames: Array.from({ length: bossFrameCount(info) }, (_, i) => ({ key: bossKey(kind), frame: `${anim}-${i}` })),
        frameRate: info.fps,
        repeat: info.repeat,
      });
    }
  }
}

// The bosses: atlases of several pages, listed in one JSON.
function loadBosses(scene, kinds) {
  for (const kind of kinds) scene.load.multiatlas(bossKey(kind), `${bossPath(kind)}.json`, 'assets/adventure/bosses');
}

// How each extra part is loaded.
const LOAD_EXTRA = {
  rootbreaker(scene) {
    // The Rootbreaker's parts (data/adventure/rootbreaker.js).
    for (const name of RB_ART) scene.load.image(rbKey(name), rbPath(name));
  },
  owl(scene) {
    // The Storm Owl (data/adventure/owl.js): its parts and its effects, whatever its lists say.
    scene.load.once('filecomplete-json-owl-parts', (key, type, { parts }) => {
      for (const name of Object.keys(parts)) scene.load.image(owlPartKey(name), `${OWL_PATH}/${name}.png`);
    });
    scene.load.once('filecomplete-json-owl-fx', (key, type, { parts }) => {
      for (const name of Object.keys(parts)) scene.load.image(owlFxKey(name), `${OWL_PATH}/fx/${name}.png`);
    });
    // Its little owls' recoloured parts (data/adventure/owl.js, OWLETS).
    scene.load.once('filecomplete-json-owlet-parts', (key, type, { parts, colours }) => {
      for (const colour of colours) for (const name of Object.keys(parts)) scene.load.image(owletPartKey(colour, name), `${OWL_PATH}/owlet/${colour}/${name}.png`);
    });
    scene.load.json('owl-parts', `${OWL_PATH}/owl.json`);
    scene.load.json('owlet-parts', `${OWL_PATH}/owlet/owlet.json`);
    scene.load.json('owl-fx', `${OWL_PATH}/fx/fx.json`);
  },
  giant(scene) {
    // The giant behind the trees (data/adventure/giant.js): its effects, and the Walking Oak's frames,
    // whatever moves tools/cut-walking-oak.mjs has cut (its list, then each frame).
    for (const name of GIANT_ART) scene.load.image(giantKey(name), `${GIANT_PATH}/${name}.png`);
    scene.load.once('filecomplete-json-oak-frames', (key, type, manifest) => {
      for (const [move, { frames }] of Object.entries(manifest.anims)) for (let i = 0; i < frames; i++) scene.load.image(oakFrameKey(move, i), `${OAK_FRAMES}/${move}-${i}.png`);
    });
    scene.load.json('oak-frames', `${OAK_FRAMES}/walking-oak.json`);
  },
  rune(scene) {
    // The rune stone (data/adventure/rocks.js, RUNE_STONE): its looks and its chunks, as its list says.
    scene.load.once('filecomplete-json-rune-stone', (key, type, { parts, chunks = [] }) => {
      for (const name of [...Object.keys(parts), ...chunks.map((c) => c.key)]) scene.load.image(runeStoneKey(name), `${RUNE_STONE.path}/${name}.png`);
    });
    scene.load.json('rune-stone', `${RUNE_STONE.path}/rune-stone.json`);
  },
  crystals(scene) {
    // The crystal ray puzzle's pictures (data/adventure/rays.js, RAY_ART).
    for (const name of [...Object.keys(RAY_ART.parts), ...Object.keys(RAY_GLASS.art), ...Object.keys(RAY_SPLIT.parts)]) scene.load.image(rayKey(name), `${RAY_ART.path}/${name}.png`);
    // The Stone Golem and the dark mirrors (data/adventure/golem.js).
    scene.load.atlas(GOLEM_KEY, `${GOLEM_ART.path}/golem.webp`, `${GOLEM_ART.path}/golem.json`);
    for (const name of roofPictures()) scene.load.image(roofKey(name), `${ROOF_FALL.path}/${name}.png`);
    for (const name of resonancePictures()) scene.load.image(resonanceKey(name), `${RESONANCE_ART.path}/${name}.png`); // the resonance crystal
    for (const name of geodePictures()) scene.load.image(geodeKey(name), `${GEODE_ART.path}/${name}.png`); // the geode mines and cracked walls
    for (const name of eruptionPictures()) scene.load.image(eruptionKey(name), `${ERUPTION_ART.path}/${name}.png`); // the crystal eruption
    for (const name of mirrorPictures()) scene.load.image(mirrorKey(name), `${MIRROR_ART.path}/${name}.png`);
  },
};
