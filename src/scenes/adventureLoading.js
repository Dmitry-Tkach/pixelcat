import { RB_ART, rbKey, rbPath } from '../data/adventure/rootbreaker.js';
import { BOSSES, bossAnimKey, bossFrameCount, bossKey, bossPath } from '../data/adventure/bosses.js';
import { EXPLOSION, EXPLOSION_KEY, EXPLOSION_PATH, explosionFrameCount } from '../data/adventure/ammo.js';
import { ENEMIES, enemyAnimKey, enemyFrameCount, enemyKey, enemyPath } from '../data/adventure/enemies.js';
import { FLASH, FLASH_KEY, FLASH_PATH, GUNNERS, flashFrameCount, gunnerAnimKey, gunnerFrameCount, gunnerKey, gunnerPath } from '../data/adventure/gunners.js';
import { ADVENTURE_ART, PLAYED_WORLDS, adventureKey, adventurePath } from '../data/adventure/index.js';
import { BOSS_ARENAS } from '../data/adventure/bossArenas.js';
import { SIDI_TEST } from '../data/adventure/sidiTest.js';
import { BITERS_TEST } from '../data/adventure/bitersTest.js';
import { SWINGS_TEST } from '../data/adventure/swingsTest.js';
import { RAY_ART, RAY_GLASS, RAY_SPLIT, rayKey } from '../data/adventure/rays.js';
import { RAYS_TEST } from '../data/adventure/raysTest.js';
import { RAYS_SPLIT_TEST } from '../data/adventure/raysSplitTest.js';
import { CAVES_DEEP_LEVEL } from '../data/adventure/caves1.js';
import { MIMIC_TEST } from '../data/adventure/mimicTest.js';
import { BATS_TEST } from '../data/adventure/batsTest.js';
import { RESONANCE_TEST } from '../data/adventure/resonanceTest.js';
import { RESONANCE_ART, resonanceKey, resonancePictures } from '../data/adventure/resonance.js';
import { GEODE_TEST } from '../data/adventure/geodeTest.js';
import { GEODE_ART, geodeKey, geodePictures } from '../data/adventure/geode.js';
import { ERUPTION_TEST } from '../data/adventure/eruptionTest.js';
import { ERUPTION_ART, eruptionKey, eruptionPictures } from '../data/adventure/eruption.js';
import { RAYS_GOLEM_TEST } from '../data/adventure/raysGolemTest.js';
import { GOLEM_ART, GOLEM_KEY, MIRROR_ART, ROOF_FALL, mirrorKey, mirrorPictures, roofKey, roofPictures } from '../data/adventure/golem.js';
import { SHOT_ART, SHOT_PATH, shotKey } from '../systems/adventure/shotLook.js';
import { BACKDROP_FX, BACKDROP_FX_PATH, backdropFxKey } from '../data/adventure/backdrop.js';
import { WATER_ART, WATER_PATH, waterKey } from '../data/adventure/water.js';
import { adventureHomePictures } from '../ui/adventureHome.js';
import { adventureRoadmapPictures } from '../ui/adventureRoadmap.js';
import { SIDI_MOVES, sidiAnimKey, sidiFrameKey, sidiFramePath, sidiFrames, sidiTiming } from '../data/adventure/sidi.js';
import { STRIP_CHARACTERS } from '../data/adventure/stripCharacters.js';
import { GIANT_ART, GIANT_PATH, OAK_FRAMES, giantKey, oakFrameKey } from '../data/adventure/giant.js';
import { OWL_PATH, owlFxKey, owlPartKey, owletPartKey } from '../data/adventure/owl.js';
import { RUNE_STONE, runeStoneKey } from '../data/adventure/rocks.js';

// Loads the adventure's own art and makes its animations: its tiles and pickups, enemies, gunners,
// bosses and effects. AdventureBootScene calls these, so new adventure content is loaded from its
// data with no loading code. (Its battle cats' frames load through characterLoading.js.)

// The star of the effects (ui/Effects.js), which the troll's dizzy stars use too: drawn by the
// runner's street art once, and kept as it is since the runner moved to legacy/runner.
const SHARED_IMAGES = { star: 'assets/ui/star.png' };

// The worlds whose art is loaded: those with a level to play, or while developing, all of them.
const loadedWorlds = () => Object.keys(ADVENTURE_ART).filter((world) => import.meta.env.DEV || PLAYED_WORLDS.has(world));

export function loadAdventureArt(scene) {
  // The home screen and the road map are HTML, not Phaser: their pictures are fetched now, so they
  // open whole.
  for (const src of [...adventureHomePictures(), ...adventureRoadmapPictures()]) new Image().src = src;
  for (const [key, path] of Object.entries(SHARED_IMAGES)) scene.load.image(key, path);
  for (const world of loadedWorlds()) {
    for (const name of ADVENTURE_ART[world]) scene.load.image(adventureKey(world, name), adventurePath(world, name));
  }
  for (const kind of Object.keys(ENEMIES)) {
    scene.load.atlas(enemyKey(kind), `${enemyPath(kind)}.png`, `${enemyPath(kind)}.json`);
  }
  for (const kind of Object.keys(GUNNERS)) {
    scene.load.atlas(gunnerKey(kind), `${gunnerPath(kind)}.png`, `${gunnerPath(kind)}.json`);
  }
  scene.load.atlas(FLASH_KEY, `${FLASH_PATH}.png`, `${FLASH_PATH}.json`);
  // The minigun's shots and their effects (systems/adventure/shotLook.js).
  for (const [name, file] of Object.entries(SHOT_ART)) scene.load.image(shotKey(name), `${SHOT_PATH}/${file}.png`);
  // The backdrops' light rays and fog (data/adventure/backdrop.js).
  for (const [name, file] of Object.entries(BACKDROP_FX)) scene.load.image(backdropFxKey(name), `${BACKDROP_FX_PATH}/${file}.png`);
  // The water in the gaps (data/adventure/water.js).
  for (const [name, file] of Object.entries(WATER_ART)) scene.load.image(waterKey(name), `${WATER_PATH}/${file}.png`);
  scene.load.atlas(EXPLOSION_KEY, `${EXPLOSION_PATH}.png`, `${EXPLOSION_PATH}.json`);
  // The Rootbreaker's parts (data/adventure/rootbreaker.js).
  for (const name of RB_ART) scene.load.image(rbKey(name), rbPath(name));
  // Sidi the fox, Pix's helper: her moves' frames (data/adventure/sidi.js).
  for (const [move, { frames = 0 }] of Object.entries(SIDI_MOVES)) {
    for (let n = 1; n <= frames; n++) scene.load.image(sidiFrameKey(move, n), sidiFramePath(move, n));
  }
  // Rocco and his helper rats: their moves' frames (data/adventure/stripCharacters.js).
  for (const ch of STRIP_CHARACTERS) {
    for (const [move, frames] of Object.entries(ch.moves)) {
      for (let n = 1; n <= frames; n++) scene.load.image(ch.frameKey(move, n), ch.framePath(move, n));
    }
  }
  // The giant behind the trees (data/adventure/giant.js): its effects, and the Walking Oak's frames,
  // whatever moves tools/cut-walking-oak.mjs has cut (its list, then each frame).
  for (const name of GIANT_ART) scene.load.image(giantKey(name), `${GIANT_PATH}/${name}.png`);
  scene.load.once('filecomplete-json-oak-frames', (key, type, manifest) => {
    for (const [move, { frames }] of Object.entries(manifest.anims)) for (let i = 0; i < frames; i++) scene.load.image(oakFrameKey(move, i), `${OAK_FRAMES}/${move}-${i}.png`);
  });
  scene.load.json('oak-frames', `${OAK_FRAMES}/walking-oak.json`);
  // The crystal ray puzzle's pictures (data/adventure/rays.js, RAY_ART).
  for (const name of [...Object.keys(RAY_ART.parts), ...Object.keys(RAY_GLASS.art), ...Object.keys(RAY_SPLIT.parts)]) scene.load.image(rayKey(name), `${RAY_ART.path}/${name}.png`);
  // The Stone Golem and the dark mirrors (data/adventure/golem.js), once their world's played.
  if (loadedWorlds().includes('caves')) {
    scene.load.atlas(GOLEM_KEY, `${GOLEM_ART.path}/golem.webp`, `${GOLEM_ART.path}/golem.json`);
    for (const name of roofPictures()) scene.load.image(roofKey(name), `${ROOF_FALL.path}/${name}.png`);
    for (const name of resonancePictures()) scene.load.image(resonanceKey(name), `${RESONANCE_ART.path}/${name}.png`); // the resonance crystal
    for (const name of geodePictures()) scene.load.image(geodeKey(name), `${GEODE_ART.path}/${name}.png`); // the geode mines and cracked walls
    for (const name of eruptionPictures()) scene.load.image(eruptionKey(name), `${ERUPTION_ART.path}/${name}.png`); // the crystal eruption
    for (const name of mirrorPictures()) scene.load.image(mirrorKey(name), `${MIRROR_ART.path}/${name}.png`);
  }
  // The rune stone (data/adventure/rocks.js, RUNE_STONE): its looks and its chunks, as its list says.
  scene.load.once('filecomplete-json-rune-stone', (key, type, { parts, chunks = [] }) => {
    for (const name of [...Object.keys(parts), ...chunks.map((c) => c.key)]) scene.load.image(runeStoneKey(name), `${RUNE_STONE.path}/${name}.png`);
  });
  scene.load.json('rune-stone', `${RUNE_STONE.path}/rune-stone.json`);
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
  // The bosses: atlases of several pages, listed in one JSON.
  for (const kind of Object.keys(BOSSES)) {
    scene.load.multiatlas(bossKey(kind), `${bossPath(kind)}.json`, 'assets/adventure/bosses');
  }
}

export function makeAdventureAnims(scene) {
  // Rocco's and his helper rats' animations, each once or looping (data/adventure/stripCharacters.js).
  for (const ch of STRIP_CHARACTERS) {
    for (const [name, { move, frames, fps, loop }] of Object.entries(ch.anims)) {
      scene.anims.create({ key: ch.animKey(name), frames: frames.map((n) => ({ key: ch.frameKey(move, n) })), frameRate: fps, repeat: loop ? -1 : 0 });
    }
  }
  // Sidi's moves, each once or looping (data/adventure/sidi.js).
  for (const name of Object.keys(SIDI_MOVES)) {
    const { fps, loop } = sidiTiming(name);
    scene.anims.create({
      key: sidiAnimKey(name),
      frames: sidiFrames(name).map(({ move, frame }) => ({ key: sidiFrameKey(move, frame) })),
      frameRate: fps,
      repeat: loop ? -1 : 0,
    });
  }
  // The adventure's spinning coins.
  for (const world of loadedWorlds()) {
    scene.anims.create({
      key: adventureKey(world, 'coin-spin'),
      frames: [1, 2, 3, 4, 5, 6].map((n) => ({ key: adventureKey(world, `coin-${n}`) })),
      frameRate: 10,
      repeat: -1,
    });
  }
  // The adventure's enemies.
  for (const [kind, { anims }] of Object.entries(ENEMIES)) {
    for (const [anim, info] of Object.entries(anims)) {
      scene.anims.create({
        key: enemyAnimKey(kind, anim),
        frames: Array.from({ length: enemyFrameCount(info) }, (_, i) => ({ key: enemyKey(kind), frame: `${anim}-${i}` })),
        frameRate: info.fps,
        repeat: info.repeat,
      });
    }
  }
  // The adventure's gunners, and their muzzle flash.
  for (const [kind, { anims }] of Object.entries(GUNNERS)) {
    for (const [anim, info] of Object.entries(anims)) {
      scene.anims.create({
        key: gunnerAnimKey(kind, anim),
        frames: Array.from({ length: gunnerFrameCount(info) }, (_, i) => ({ key: gunnerKey(kind), frame: `${anim}-${i}` })),
        frameRate: info.fps,
        repeat: info.repeat,
      });
    }
  }
  scene.anims.create({
    key: FLASH_KEY,
    frames: Array.from({ length: flashFrameCount() }, (_, i) => ({ key: FLASH_KEY, frame: `flash-${i}` })),
    frameRate: FLASH.fps,
    repeat: 0,
  });
  for (const [kind, { anims }] of Object.entries(BOSSES)) {
    for (const [anim, info] of Object.entries(anims)) {
      scene.anims.create({
        key: bossAnimKey(kind, anim),
        frames: Array.from({ length: bossFrameCount(info) }, (_, i) => ({ key: bossKey(kind), frame: `${anim}-${i}` })),
        frameRate: info.fps,
        repeat: info.repeat,
      });
    }
  }
  scene.anims.create({
    key: EXPLOSION_KEY,
    frames: Array.from({ length: explosionFrameCount() }, (_, i) => ({ key: EXPLOSION_KEY, frame: `explosion-${i}` })),
    frameRate: EXPLOSION.fps,
    repeat: 0,
  });
}

// For trying an adventure boss while developing: the page opened with ?boss=troll1 goes straight to
// his test arena. Null otherwise, and in the build players get.
export function bossTryOutArena() {
  if (!import.meta.env.DEV) return null;
  const params = new URLSearchParams(location.search);
  if (params.has('sidi')) return SIDI_TEST; // Sidi's test level (data/adventure/sidiTest.js)
  if (params.has('biters')) return BITERS_TEST; // the biting traps' test level (data/adventure/bitersTest.js)
  if (params.has('swings')) return SWINGS_TEST; // the swinging ropes' test level (data/adventure/swingsTest.js)
  if (params.has('cave1')) return CAVES_DEEP_LEVEL; // the Crystal Cavern's first level, still being built (data/adventure/caves1.js)
  if (params.has('chest')) return MIMIC_TEST; // the monster chest's test level (data/adventure/mimicTest.js)
  if (params.has('bats')) return BATS_TEST; // the bat-dragons' test level (data/adventure/batsTest.js)
  if (params.has('resonance')) return RESONANCE_TEST; // the resonance crystals' test level (data/adventure/resonanceTest.js)
  if (params.has('mines')) return GEODE_TEST; // the geode mines' test level (data/adventure/geodeTest.js)
  if (params.has('eruption')) return ERUPTION_TEST; // the crystal eruptions' test level (data/adventure/eruptionTest.js)
  if (params.get('rays') === '2') return RAYS_SPLIT_TEST; // its second part, the split crystal (data/adventure/raysSplitTest.js)
  if (params.get('rays') === '3') return RAYS_GOLEM_TEST; // its third part, the dark mirrors and the golem (data/adventure/raysGolemTest.js)
  if (params.has('rays')) return RAYS_TEST; // the crystal ray puzzle's test level (data/adventure/raysTest.js)
  return BOSS_ARENAS[params.get('boss')] ?? null;
}
