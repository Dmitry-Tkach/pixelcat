import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { MOVEMENT, SINGLE_JUMP_HEIGHT } from '../src/config/gameConfig.js';
import { CAVES_ART } from '../src/data/adventure/cavesArt.js';
import { GOLEM, GOLEM_ART, MIRROR_ART, mirrorPictures } from '../src/data/adventure/golem.js';
import { RAY_LOOK, RAY_MIRROR } from '../src/data/adventure/rays.js';
import { RAYS_GOLEM_TEST } from '../src/data/adventure/raysGolemTest.js';
import { GolemBrain, golemFor } from '../src/systems/adventure/golemBrain.js';
import { RayPuzzle, rayProblems, raySolutions, stopsRay, traceLight } from '../src/systems/adventure/rayTrack.js';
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
    play(brain, GOLEM.readyMs[0] + 200, { x: 1500, up: 0 }); // Pix has gone the other way
    expect(brain.state).toBe('charge');
    expect(brain.facing).toBe(-1);
    expect(brain.x).toBeLessThan(x);
    expect(Math.min(...GOLEM.charge.speed)).toBeGreaterThan(RUN);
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
    GOLEM.dizzyMs.wall.forEach((ms, i) => expect(ms).toBeLessThan(GOLEM.dizzyMs.mirror[i]));
  });

  it('neither charges nor punches while Pix is up on something, and never walks through a mirror', () => {
    const brain = out();
    const seen = play(brain, 20000, { x: 200, up: GOLEM.level + 40 });
    // Instead he beats the floor, now and then, and shakes the roof.
    expect(seen.length).toBeGreaterThan(4);
    expect(seen.every((e) => e.slam && e.quake)).toBe(true);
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

  it('stumbles on through a mirror, still hurting, so standing right behind it is not safe, but further back is', () => {
    const brain = out({ x: 700, up: 0 });
    const reached = [];
    for (let t = 0; t < 15000 && brain.state !== 'dizzy'; t += FRAME) {
      brain.update(FRAME, { x: 100, up: 0 });
      if (!brain.whole.has(1)) reached.push(brain.hurts(900)?.left ?? Infinity);
    }
    expect(Math.min(...reached)).toBeLessThan(300 - 200);
    expect(brain.x).toBe(300 - GOLEM.through);
    expect(Math.min(...reached)).toBeGreaterThanOrEqual(300 - GOLEM.through - GOLEM.body.half);
  });

  it('gets angrier with each mirror: faster, with shorter warnings, never too short to jump', () => {
    const falls = (list) => list.every((n, i) => i === 0 || n < list[i - 1]);
    for (const list of [GOLEM.walk.ms, GOLEM.readyMs, GOLEM.dizzyMs.mirror, GOLEM.dizzyMs.wall]) expect(falls(list)).toBe(true);
    expect(falls(GOLEM.charge.speed.map((n) => -n))).toBe(true);
    expect(Math.min(...GOLEM.readyMs)).toBeGreaterThanOrEqual(450);
    const brain = out({ x: 700, up: 0 });
    expect(brain.angry([1, 2, 3])).toBe(1);
    brain.whole.delete(1);
    expect(brain.angry([1, 2, 3])).toBe(2);
    brain.whole.delete(2);
    expect(brain.angry([1, 2, 3])).toBe(3);
  });

  it('hunts on with every mirror broken, and falls apart once the puzzle is solved', () => {
    const brain = out({ x: 700, up: 0 });
    brain.whole.clear();
    expect(play(brain, 20000, { x: 200, up: 0 }).some((e) => e.wall)).toBe(true);
    expect(brain.finish()).toEqual([{ falls: true }]);
    expect(brain.finish()).toEqual([]);
    expect(brain.hurts(900)).toBe(null);
    expect(play(brain, 5000, { x: 200, up: 0 })).toEqual([{ gone: true }]);
  });

  it('can be jumped over, and an island half way up is out of his reach', () => {
    expect(SINGLE_JUMP_HEIGHT).toBeGreaterThan(GOLEM.body.height * 1.3);
    // How long a single jump stays over him, against how long he takes to pass under it, Pix's own body too (about 50 px).
    const { JUMP_VELOCITY: v, GRAVITY: g } = MOVEMENT;
    const over = (2 * Math.sqrt(v * v - 2 * g * GOLEM.body.height)) / g;
    expect(over).toBeGreaterThan((2 * GOLEM.body.half + 50) / (GOLEM.charge.speed[0] + RUN));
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
    expect(told({ mirrors: [def.mirrors[0], def.mirrors[1], { col: 44, row: 12 }] })).toMatch(/mirror 3 must stand on the floor/);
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
    // Past where he stumbles to through it, there's still a tile and a half to stand on.
    const safe = (GOLEM.through + GOLEM.body.half) / TILE + 1.5;
    for (const { col } of def.mirrors.slice(1)) {
      expect(col + 1 - from).toBeGreaterThanOrEqual(safe);
      expect(to + 1 - col - 1).toBeGreaterThanOrEqual(safe);
    }
  });

  it('is played through: Pix stands behind each mirror in turn, in either order, and is never touched there', () => {
    for (const order of [[1, 2], [2, 1]]) {
      const brain = brainOf(), broken = [];
      const middle = (i) => (def.mirrors[i].col + 1) * TILE;
      const cat = { x: 4 * TILE, up: 0 };
      let ms = 0;
      for (; ms < 90000 && brain.whole.size; ms += FRAME) {
        const next = order.find((i) => brain.whole.has(i));
        // He runs to five tiles behind the next mirror (the first walk in: up to the golem's), and waits there.
        const goal = brain.state === 'hidden' ? middle(0) - 300 : next === undefined ? cat.x : middle(next) + (next === 1 ? -320 : 320);
        cat.x += Math.sign(goal - cat.x) * Math.min(Math.abs(goal - cat.x), (RUN * FRAME) / 1000);
        for (const event of brain.update(FRAME, cat)) if ('breaks' in event) broken.push(event.breaks);
        const danger = brain.hurts(900);
        if (danger && Math.abs(cat.x - goal) < 1) expect(cat.x - 25 >= danger.right || cat.x + 25 <= danger.left).toBe(true);
      }
      expect(broken).toEqual([0, ...order]);
      expect(ms).toBeLessThan(45000);
    }
  });

  it('has its last lock beside the exit, and no aim that sends the light to the floor there without one', () => {
    const { door, locks } = def;
    expect(door.cols[0] - Math.max(...locks.map(({ col }) => col))).toBeLessThanOrEqual(3);
    const [solution] = raySolutions(def, map);
    def.crystals.forEach(({ aims }, i) => aims.forEach((_, aim) => {
      const at = solution.map((a, n) => (n === i ? aim : a));
      for (const { b, job } of traceLight(def, at, stopsRay(map), { cols: map[0].length, rows: map.length })) {
        if (!job) expect(b.y > 10 && Math.abs(b.x - door.cols[0]) < 8, `crystal ${i + 1}, ${aims[aim]}`).toBe(false);
      }
    }));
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
