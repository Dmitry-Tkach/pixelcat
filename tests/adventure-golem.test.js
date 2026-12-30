import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { MOVEMENT, SINGLE_JUMP_HEIGHT } from '../src/config/gameConfig.js';
import { CAVES_ART } from '../src/data/adventure/cavesArt.js';
import { GOLEM, GOLEM_ART, MIRROR_ART, mirrorPictures } from '../src/data/adventure/golem.js';
import { RAY_LOOK, RAY_MIRROR } from '../src/data/adventure/rays.js';
import { RAYS_GOLEM_TEST } from '../src/data/adventure/raysGolemTest.js';
import { GolemBrain, golemFor } from '../src/systems/adventure/golemBrain.js';
import { RayPuzzle, rayProblems, raySolutions } from '../src/systems/adventure/rayTrack.js';
import { checkAdventureLevel, TILE } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { GAME } from '../src/config/gameConfig.js';

// The Stone Golem, the dark mirrors, and their test level (data/adventure/golem.js, raysGolemTest.js).
const LEVEL = RAYS_GOLEM_TEST;
const { map, rays: [def], golem } = LEVEL;
const FRAME = 16;
const RUN = LEVEL.cat.speed;

// A golem on a plain floor, 2000 px long, his mirror in the middle and another at each side.
const plain = () => new GolemBrain(GOLEM, { mirrors: [{ x: 1000, half: 32 }, { x: 300, half: 32 }, { x: 1700, half: 32 }], home: 0, left: 80, right: 1920 });
const play = (brain, ms, cat, seen = []) => {
  for (let t = 0; t < ms; t += FRAME) seen.push(...brain.update(FRAME, typeof cat === 'function' ? cat(brain) : cat));
  return seen;
};
const out = (cat = { x: 700, up: 0 }) => { const brain = plain(); play(brain, GOLEM.crackMs + GOLEM.burstMs + 2 * FRAME, cat); return brain; };
const until = (brain, state, cat, ms = 12000) => { for (let t = 0; t < ms && brain.state !== state; t += FRAME) brain.update(FRAME, cat); expect(brain.state).toBe(state); };

describe('the Stone Golem', () => {
  it('waits in his mirror until Pix is near, cracks it, then breaks out of it', () => {
    const brain = plain();
    expect(play(brain, 3000, { x: 1000 - GOLEM.wakeWithin - 20, up: 0 })).toEqual([]);
    expect(brain.hurts(900)).toBe(null);
    expect(play(brain, GOLEM.crackMs + 100, { x: 800, up: 0 })).toEqual([{ crack: 0 }, { breaks: 0 }]);
    expect([...brain.whole]).toEqual([1, 2]);
  });

  it('walks after Pix, warns, and charges straight on, not turning, faster than Pix runs', () => {
    const brain = out();
    until(brain, 'ready', { x: 500, up: 0 });
    expect(brain.hurts(900)).toBe(null); // his warning hurts nobody
    const { x, facing } = brain;
    expect(facing).toBe(-1);
    play(brain, GOLEM.readyMs + 200, { x: 1500, up: 0 }); // Pix has gone the other way
    expect(brain.state).toBe('charge');
    expect(brain.facing).toBe(-1);
    expect(brain.x).toBeLessThan(x);
    expect(GOLEM.charge.speed).toBeGreaterThan(RUN);
  });

  it('breaks the mirror he runs into, from either side, once, and is dizzy and harmless after it', () => {
    for (const [cat, mirror] of [[200, 1], [1800, 2]]) {
      const brain = out({ x: cat < 1000 ? 700 : 1300, up: 0 });
      const seen = [];
      for (let t = 0; t < 15000 && brain.state !== 'dizzy'; t += FRAME) seen.push(...brain.update(FRAME, { x: cat, up: 0 }));
      expect(seen.filter((e) => 'breaks' in e)).toEqual([{ breaks: mirror }]);
      expect(brain.state).toBe('dizzy');
      expect(brain.hurts(900)).toBe(null);
      expect(brain.whole.has(mirror)).toBe(false);
    }
  });

  it('runs into the room\'s end when there is no mirror in his way, and is dizzy for less long', () => {
    const brain = out({ x: 700, up: 0 });
    brain.whole.delete(1);
    const seen = [];
    for (let t = 0; t < 20000 && !seen.length; t += FRAME) seen.push(...brain.update(FRAME, { x: 90, up: 0 }).filter((e) => e.wall || 'breaks' in e));
    expect(seen).toEqual([{ wall: true }]);
    expect(brain.x).toBe(80);
    expect(GOLEM.dizzyMs.wall).toBeLessThan(GOLEM.dizzyMs.mirror);
  });

  it('neither charges nor punches while Pix is up on something, and never walks through a mirror', () => {
    const brain = out();
    const seen = play(brain, 20000, { x: 200, up: GOLEM.level + 40 });
    expect(seen).toEqual([]);
    expect(brain.x).toBeGreaterThan(300 + GOLEM.body.half);
    expect(brain.whole.size).toBe(2);
  });

  it('punches Pix when he is near, but not through a mirror', () => {
    const brain = out();
    brain.go('walk');
    expect(play(brain, GOLEM.punch.to, { x: brain.x - 100, up: 0 })).toEqual([{ slam: true }]);
    const behind = out();
    Object.assign(behind, { x: 400 });
    behind.go('walk');
    until(behind, 'charge', { x: 285, up: 0 });
    expect(play(behind, 200, { x: 285, up: 0 })).toEqual([{ breaks: 1 }]);
  });

  it('falls apart once every mirror is broken, and is gone', () => {
    const brain = out({ x: 700, up: 0 });
    brain.whole.delete(2);
    expect(play(brain, 20000, { x: 200, up: 0 }).filter((e) => 'breaks' in e || e.falls || e.gone)).toEqual([{ breaks: 1 }, { falls: true }, { gone: true }]);
    expect(brain.hurts(900)).toBe(null);
  });

  it('can be jumped over, and an island half way up is out of his reach', () => {
    expect(SINGLE_JUMP_HEIGHT).toBeGreaterThan(GOLEM.body.height * 1.3);
    // How long a single jump stays over him, against how long he takes to pass under it, Pix's own body too (about 50 px).
    const { JUMP_VELOCITY: v, GRAVITY: g } = MOVEMENT;
    const over = (2 * Math.sqrt(v * v - 2 * g * GOLEM.body.height)) / g;
    expect(over).toBeGreaterThan((2 * GOLEM.body.half + 50) / (GOLEM.charge.speed + RUN));
    expect(4 * TILE).toBeGreaterThan(Math.max(GOLEM.level, GOLEM.body.height, GOLEM.punch.up));
  });
});

describe('a dark mirror', () => {
  const puzzle = () => new RayPuzzle(def, map, TILE);
  const run = (made, ms) => { let solved = 0; for (let t = 0; t < ms; t += FRAME) solved += made.update(FRAME).solved ? 1 : 0; return solved; };

  it('stops the light until it breaks, and then the light runs on from it', () => {
    const made = puzzle();
    run(made, 2000);
    expect(made.lit.size).toBe(0);
    const before = made.pieces()[0].length;
    made.breakMirror(0);
    expect(made.pieces()[0].length).toBeCloseTo(before);
    run(made, 1000);
    expect(made.lit.has(0)).toBe(true);
  });

  it('keeps the door shut, whichever is still whole, and it opens as the last breaks', () => {
    const [solution] = raySolutions(def, map);
    expect(raySolutions(def, map)).toHaveLength(1);
    for (let i = 0; i < def.mirrors.length; i++) expect(raySolutions(def, map, [i])).toEqual([]);
    const made = puzzle();
    made.crystals.forEach((k, i) => { k.at = solution[i]; });
    made.breakMirror(0);
    made.breakMirror(1);
    expect(run(made, 5000)).toBe(0);
    made.breakMirror(2);
    expect(run(made, 5000)).toBe(1);
  });

  it('is told when it does nothing, or nobody can break it', () => {
    const told = (change, more = {}) => rayProblems({ ...LEVEL, ...more, rays: [{ ...def, ...change }] }).join('\n');
    expect(told({})).toBe('');
    expect(told({}, { golem: undefined })).toMatch(/no golem to break them/);
    expect(told({ mirrors: [...def.mirrors, { col: 5, row: 13 }] })).toMatch(/mirror 4 isn't in the light's way/);
    expect(told({ mirrors: [def.mirrors[0], def.mirrors[1], { col: 36, row: 12 }] })).toMatch(/mirror 3 must stand on the floor/);
  });
});

describe("the dark mirrors' test level", () => {
  const brainOf = () => golemFor(GOLEM, golem, def.mirrors, TILE, RAY_MIRROR.cols);

  it('has no mistakes, and everything in it can be reached', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(adventureRoutes({ ...LEVEL, rays: [] }, { closed: [def.door] }).portal).toBe(false);
    for (const { picture } of LEVEL.props) expect(CAVES_ART).toContain(picture);
  });

  it('gives the golem flat floor all along his way, and room for Pix behind each mirror', () => {
    const [from, to] = golem.cols, row = def.mirrors[0].row;
    for (let col = from; col <= to; col++) expect(map[row][col] !== '#' && map[row + 1][col] === '#', `column ${col}`).toBe(true);
    for (const { col } of def.mirrors.slice(1)) {
      expect(col - from).toBeGreaterThanOrEqual(5);
      expect(to - col - 1).toBeGreaterThanOrEqual(4);
    }
  });

  it('is played through: Pix stands behind each mirror in turn, in either order, and the golem falls apart', () => {
    for (const order of [[1, 2], [2, 1]]) {
      const brain = brainOf(), broken = [];
      const middle = (i) => (def.mirrors[i].col + 1) * TILE;
      const cat = { x: 4 * TILE, up: 0 };
      let gone = false, ms = 0;
      for (; ms < 90000 && !gone; ms += FRAME) {
        const next = order.find((i) => brain.whole.has(i));
        // He runs to a tile and a half behind the next mirror (the first walk in: up to the golem's), and waits there.
        const goal = brain.state === 'hidden' ? middle(0) - 300 : next === undefined ? cat.x : middle(next) + (next === 1 ? -120 : 120);
        cat.x += Math.sign(goal - cat.x) * Math.min(Math.abs(goal - cat.x), (RUN * FRAME) / 1000);
        for (const event of brain.update(FRAME, cat)) { if ('breaks' in event) broken.push(event.breaks); gone ||= Boolean(event.gone); }
      }
      expect(broken).toEqual([0, ...order]);
      expect(gone).toBe(true);
      expect(ms).toBeLessThan(45000);
    }
  });

  it('shows the high crystals and the floor, wherever he is', () => {
    const [{ middleRow }] = LEVEL.camera.zones;
    const half = GAME.HEIGHT / TILE / 2;
    for (const { row } of [...def.crystals, ...def.locks]) {
      expect(row).toBeGreaterThan(middleRow - half);
      expect(row + RAY_LOOK.standUnder).toBeLessThan(middleRow + half);
    }
  });
});

describe("the golem's and the mirror's pictures", () => {
  it('has every frame he plays, his feet on their line, nothing cut off', async () => {
    const { path, anims, frame, scale } = GOLEM_ART;
    const atlas = JSON.parse(readFileSync(`public/${path}/golem.json`, 'utf8'));
    const { data, info } = await sharp(`public/${path}/golem.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(scale).toBeLessThanOrEqual(1);
    for (const [name, { frames }] of Object.entries(anims)) {
      for (let i = 0; i < frames.length; i++) {
        const { frame: { x, y, w, h } } = atlas.frames[`${name}-${i}`];
        const solid = (px, py) => data[((y + py) * info.width + x + px) * 4 + 3] > 128;
        let lowest = 0;
        for (let py = 0; py < h; py++) {
          for (let px = 0; px < w; px++) if (solid(px, py)) lowest = py;
          expect(solid(0, py) || solid(w - 1, py), `${name}-${i}`).toBe(false);
        }
        expect(Math.abs(lowest + 1 - frame.feet * scale), `${name}-${i}`).toBeLessThanOrEqual(2);
      }
    }
  });

  it('has the mirror in its three looks, one size, and its pieces, its broken glass see-through', async () => {
    const { path, size, looks, glass, foot } = MIRROR_ART;
    for (const name of mirrorPictures()) {
      const { width, height } = await sharp(`public/${path}/${name}.png`).metadata();
      if (looks.includes(name)) expect([width, height], name).toEqual([size.w, size.h]);
    }
    const middle = async (name) => (await sharp(`public/${path}/${name}.png`).ensureAlpha().extract({ left: size.w / 2, top: Math.round(size.h - foot - glass.h / 2), width: 1, height: 1 }).raw().toBuffer())[3];
    expect(await middle('whole')).toBe(255);
    expect(await middle('broken')).toBe(0);
  });
});
