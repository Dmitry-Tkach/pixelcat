import { EXPLOSION, EXPLOSION_KEY, EXPLOSION_PATH, explosionFrameCount } from '../data/adventure/ammo.js';
import { ENEMIES, enemyAnimKey, enemyFrameCount, enemyKey, enemyPath } from '../data/adventure/enemies.js';
import { FLASH, FLASH_KEY, FLASH_PATH, GUNNERS, flashFrameCount, gunnerAnimKey, gunnerFrameCount, gunnerKey, gunnerPath } from '../data/adventure/gunners.js';
import { BOSS_ARENAS } from '../data/adventure/bossArenas.js';
import { SIDI_TEST } from '../data/adventure/sidiTest.js';
import { BITERS_TEST } from '../data/adventure/bitersTest.js';
import { SWINGS_TEST } from '../data/adventure/swingsTest.js';
import { RAYS_TEST } from '../data/adventure/raysTest.js';
import { RAYS_SPLIT_TEST } from '../data/adventure/raysSplitTest.js';
import { CAVES_DEEP_LEVEL } from '../data/adventure/caves1.js';
import { MIMIC_TEST } from '../data/adventure/mimicTest.js';
import { BATS_TEST } from '../data/adventure/batsTest.js';
import { RESONANCE_TEST } from '../data/adventure/resonanceTest.js';
import { GEODE_TEST } from '../data/adventure/geodeTest.js';
import { ERUPTION_TEST } from '../data/adventure/eruptionTest.js';
import { RAYS_GOLEM_TEST } from '../data/adventure/raysGolemTest.js';
import { SHOT_ART, SHOT_PATH, shotKey } from '../systems/adventure/shotLook.js';
import { BACKDROP_FX, BACKDROP_FX_PATH, backdropFxKey } from '../data/adventure/backdrop.js';
import { WATER_ART, WATER_PATH, waterKey } from '../data/adventure/water.js';
import { adventureHomePictures } from '../ui/adventureHome.js';
import { adventureRoadmapPictures } from '../ui/adventureRoadmap.js';
import { SIDI_MOVES, sidiAnimKey, sidiFrameKey, sidiFramePath, sidiFrames, sidiTiming } from '../data/adventure/sidi.js';
import { STRIP_CHARACTERS } from '../data/adventure/stripCharacters.js';

// Loads the art every adventure level shares, and makes its animations: enemies, gunners, Sidi, Rocco and the
// effects. A level's own (its world's pictures, its bosses) is loaded as it opens, by adventureLevelArt.js. New
// content is loaded from its data, with no loading code. (The battle cats' frames load through characterLoading.js.)

// The star of the effects (ui/Effects.js), which the troll's dizzy stars use too: drawn by the
// runner's street art once, and kept as it is since the runner moved to legacy/runner.
const SHARED_IMAGES = { star: 'assets/ui/star.png' };

// What every level needs, and the menus: loaded once, as the game opens.
export function loadCoreArt(scene) {
  // The home screen and the road map are HTML, not Phaser: their pictures are fetched now, so they
  // open whole.
  for (const src of [...adventureHomePictures(), ...adventureRoadmapPictures()]) new Image().src = src;
  for (const [key, path] of Object.entries(SHARED_IMAGES)) scene.load.image(key, path);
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
}

export function makeCoreAnims(scene) {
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
