import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import PhaserMath from '../node_modules/phaser/src/math/index.js';
import BlendModes from '../node_modules/phaser/src/renderer/BlendModes.js';
import { SOUNDS } from '../src/data/sounds.js';
import { ADVENTURE_EFFECTS } from '../src/data/adventure/recordings.js';
import { ROOF_FALL, roofPictures, GOLEM_ART, GOLEM_KEY, mirrorKey, mirrorPictures, roofKey } from '../src/data/adventure/golem.js';
import { RAY_ART, RAY_GLASS, RAY_SPLIT, rayKey } from '../src/data/adventure/rays.js';
import { RAYS_GOLEM_TEST } from '../src/data/adventure/raysGolemTest.js';
import { RAYS_SPLIT_TEST } from '../src/data/adventure/raysSplitTest.js';
import { raySolutions } from '../src/systems/adventure/rayTrack.js';
import { TILE } from '../src/systems/adventureMap.js';

// The ray puzzle and the golem as the game shows them, without a browser: a stand-in scene, whose pictures only have the
// methods Phaser's have, and which only knows the pictures and sounds the game loads. It plays the two rooms through.
vi.mock('phaser', () => ({ default: { Math: PhaserMath, BlendModes } }));

const PARTS = ['Alpha', 'BlendMode', 'Crop', 'Depth', 'Flip', 'GetBounds', 'Origin', 'ScrollFactor', 'Size', 'TextureCrop', 'Tint', 'Transform', 'Visible'];
// Read from Phaser's own files, which can't all be run without a browser.
const methodsOf = (part) => [...readFileSync(`node_modules/phaser/src/gameobjects/components/${part}.js`, 'utf8').matchAll(/^ {4}(\w+): function/gm)].map(([, name]) => name);
const METHODS = new Set([...PARTS.flatMap(methodsOf), 'destroy', 'play']);
const PICTURES = new Set([...Object.keys(RAY_ART.parts), ...Object.keys(RAY_GLASS.art), ...Object.keys(RAY_SPLIT.parts)].map(rayKey)
  .concat(mirrorPictures().map(mirrorKey), GOLEM_KEY, 'adventure-ray-line', 'fx-dot', 'star', ...roofPictures().map(roofKey)));

function picture(x = 0, y = 0, key = null) {
  if (key !== null) expect(PICTURES, key).toContain(key);
  const o = { x, y, key, width: 64, height: key === roofKey('crystal') ? 84 : 256, rotation: 0, alpha: 1, visible: true, isTinted: false };
  const self = new Proxy(o, {
    get(t, k) {
      if (k in t || typeof k === 'symbol') return t[k];
      if (k === 'play') return (name) => { t.anim = name; return self; };
      if (k === 'setTexture') return (next) => { expect(PICTURES, next).toContain(next); t.key = next; return self; };
      if (!METHODS.has(k)) throw new Error(`a picture has no ${String(k)}`);
      return (...args) => {
        if (k === 'setPosition') [t.x, t.y] = args;
        if (k === 'setX') [t.x] = args;
        if (k === 'setY') [t.y] = args;
        if (k === 'setRotation') [t.rotation] = args;
        if (k === 'setVisible') [t.visible] = args;
        if (k === 'setAlpha') [t.alpha] = args;
        return self;
      };
    },
  });
  return self;
}

function standInScene(level) {
  const anims = new Map(), sounds = new Set(), tweens = [], timers = [];
  let now = 0;
  const scene = {
    level, sounds, art: (name) => `caves-${name}`, anims: { exists: (k) => anims.has(k), create: (a) => anims.set(a.key, a) },
    textures: { exists: () => true },
    add: { image: picture, sprite: picture, tileSprite: (x, y, w, h, key) => picture(x, y, key), zone: (x, y) => picture(x, y) },
    physics: { add: { existing: (o) => { o.body = { enable: true }; } } },
    tweens: {
      add: (cfg) => { if (cfg.repeat !== -1) tweens.push({ cfg, at: now + (cfg.delay ?? 0) + cfg.duration }); },
      killTweensOf: (o) => { for (const t of tweens) if (t.cfg.targets === o) t.done = true; },
    },
    time: { delayedCall: (ms, fn) => timers.push({ at: now + ms, fn }) },
    cameras: { main: { shake() {} } },
    audio: { playSfx(name) { expect(Boolean(SOUNDS[name] ?? ADVENTURE_EFFECTS[name]), name).toBe(true); sounds.add(name); } },
    effects: { sparkle() {}, dust() {}, impact() {} },
    step(ms) {
      now += ms;
      for (const t of tweens) {
        if (t.done || now < t.at) continue;
        t.done = true;
        for (const target of [t.cfg.targets].flat()) for (const [k, v] of Object.entries(t.cfg)) if (typeof v === 'number' && k in target) target[k] = v;
        t.cfg.onUpdate?.();
        t.cfg.onComplete?.();
      }
      for (const timer of timers.filter((x) => !x.done && x.at <= now)) { timer.done = true; timer.fn(); }
    },
  };
  return scene;
}

const catAt = (x, floor) => // his feet on `floor`
  ({ body: { left: x - 25, right: x + 25, top: floor - 90, bottom: floor, center: { x } } });

async function room(level) {
  const { AdventureRays } = await import('../src/systems/adventure/AdventureRays.js');
  const scene = standInScene(level), solids = [];
  const addLift = (lift, image) => Object.assign(image, { lit: false });
  const rays = new AdventureRays(scene, level.rays, { solids, spend() {}, addLift });
  const run = (ms, each = () => {}) => { for (let t = 0; t < ms; t += 16) { scene.step(16); rays.update(16, []); each(); } };
  // His claws at crystal i, until it points the way it should.
  const aim = (i, at) => {
    const k = level.rays[0].crystals[i], x = (k.col + 0.5) * TILE, y = (k.row + 0.5) * TILE;
    while (rays.puzzles[0].puzzle.crystals[i].at !== at) { expect(rays.strike({ left: x - 5, right: x + 5, top: y - 5, bottom: y + 5 })).toBe(true); run(400); }
  };
  return { scene, rays, run, aim, solids, made: rays.puzzles[0] };
}

describe('the split crystal, as it is shown', () => {
  it('opens a hatch and lights its lift, and at last both locks and the door', async () => {
    const { scene, run, aim, made } = await room(RAYS_SPLIT_TEST);
    run(2000);
    expect(made.lifts[0].hatch.barrier.body.enable).toBe(false); // the first light is on its cup already
    expect([...scene.sounds]).toEqual(['creak']); // only the entry's door: nothing else is heard before he does anything
    aim(0, 2);
    run(2000);
    expect(made.lifts.map(({ log }) => log.lit)).toEqual([true, false]);
    aim(0, 1);
    run(2000);
    expect(made.lifts.map(({ hatch }) => hatch.barrier.body.enable)).toEqual([true, false]);
    const [solution] = raySolutions(RAYS_SPLIT_TEST.rays[0], RAYS_SPLIT_TEST.map);
    solution.forEach((at, i) => aim(i, at));
    run(4000);
    expect(made.locks.every(({ lit }) => lit)).toBe(true);
    expect(made.barrier.body.enable).toBe(false);
  });
});

describe('the golem and the dark mirrors, as they are shown', () => {
  it('breaks out, breaks both mirrors, hunts on, shakes the roof down on Pix, and falls apart as the door opens', async () => {
    const { AdventureGolem } = await import('../src/systems/adventure/AdventureGolem.js');
    const level = RAYS_GOLEM_TEST;
    const { scene, rays, run, aim, made } = await room(level);
    const hurts = [], shown = new Set(), states = new Set();
    const golem = new AdventureGolem(scene, level.golem, { rays, hurt: (x) => hurts.push(x) });
    const floor = golem.floor;
    let x = 5 * TILE;
    const each = () => { golem.update(16, catAt(x, floor)); shown.add(golem.sprite.anim); states.add(golem.brain.state); };
    run(2000, each);
    expect(golem.brain.state).toBe('hidden');
    x = 17 * TILE;
    run(1000, each);
    expect(made.mirrors[0].key).toBe(mirrorKey('broken'));
    expect(hurts).toEqual([]); // breaking out doesn't reach Pix where he woke him
    for (const [i, side] of [[1, -320], [2, 320]]) {
      x = (level.rays[0].mirrors[i].col + 1) * TILE + side;
      for (let t = 0; t < 20000 && golem.brain.whole.has(i); t += 160) run(160, each);
      expect(made.mirrors[i].key).toBe(mirrorKey('broken'));
      run(700, each);
      expect(golem.brain.state).toBe('dizzy');
    }
    expect(golem.strike({ left: golem.brain.x - 10, right: golem.brain.x + 10, top: floor - 60, bottom: floor - 40 })).toBe(true);
    expect(hurts).toEqual([]); // far enough behind a mirror, he was safe
    // No mirrors left: he charges into the room's end.
    x = 5 * TILE;
    run(9000, each);
    hurts.length = 0;
    // Up on a ledge, still: a crystal falls on him. Moving away from it, it misses.
    const ledge = 6 * TILE;
    const tips = [], sway = { early: 0, late: 0 };
    run(9000, () => {
      golem.update(16, catAt(16.5 * TILE, ledge));
      for (const { image, x: at, speed, shownMs, glow, shine } of golem.falling) {
        expect(glow.alpha).toBeGreaterThan(0.5); // it shines all the way
        expect(shine.y).toBe(image.y);
        if (speed) continue;
        tips.push(image.y);
        const when = shownMs < ROOF_FALL.warnMs / 2 ? 'early' : 'late';
        sway[when] = Math.max(sway[when], Math.abs(image.x - at));
      }
    });
    expect(sway.late).toBeGreaterThan(sway.early); // shaking harder before it falls
    expect(sway.late).toBeGreaterThan(3);
    expect(hurts.length).toBeGreaterThan(0);
    // It comes out of the roof (3 rows deep) from inside the rock, and hangs clear of his head before it falls.
    expect(Math.min(...tips)).toBeLessThan(3 * TILE + 20);
    expect(Math.max(...tips)).toBeLessThan(ledge - 85 - 20);
    hurts.length = 0;
    run(9000, () => golem.update(16, catAt((golem.falling.length ? 18.5 : 16.5) * TILE, ledge)));
    expect(hurts).toEqual([]);
    const [solution] = raySolutions(level.rays[0], level.map);
    solution.forEach((at, i) => aim(i, at));
    run(4000);
    expect(made.barrier.body.enable).toBe(false);
    run(8000, each);
    expect(golem.brain.state).toBe('gone');
    expect(golem.falling).toEqual([]);
    expect(golem.sprite.visible).toBe(false);
    expect(golem.shards).toEqual([]);
    for (const name of [...shown]) expect(Object.keys(GOLEM_ART.anims).map((a) => `${GOLEM_KEY}-${a}`)).toContain(name);
    expect([...states]).toEqual(expect.arrayContaining(['cracking', 'burst', 'walk', 'ready', 'charge', 'crash', 'thrown', 'dizzy', 'fall', 'gone']));
  });

  it('hurts Pix when he stands in the way of a charge', async () => {
    const { AdventureGolem } = await import('../src/systems/adventure/AdventureGolem.js');
    const { scene, rays, run } = await room(RAYS_GOLEM_TEST);
    let hurt = 0;
    const golem = new AdventureGolem(scene, RAYS_GOLEM_TEST.golem, { rays, hurt: () => { hurt += 1; } });
    run(9000, () => golem.update(16, catAt(17 * TILE, golem.floor)));
    expect(hurt).toBeGreaterThan(0);
  });
});
