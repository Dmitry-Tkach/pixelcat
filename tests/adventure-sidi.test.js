import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { SIDI_BOMB, SIDI_BUTTON, SIDI_FRAME, SIDI_MOVES, sidiFrames, sidiTiming } from '../src/data/adventure/sidi.js';
import { bombLead, bombTarget, energyAfter, helpChoice, inBlast, secondsToFull } from '../src/systems/adventure/sidiPlan.js';
import { sidiButtonLayout } from '../src/ui/AdventureSidiButton.js';

const cut = (move, i) => `images/sprites/sidi/frames/${move} (${i}).png`;
const prepared = (move, i) => `public/assets/sprites/sidi/${move.toLowerCase()}-${i}.png`;

/** The lowest solid row of a frame. */
async function lowestRow(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = info.height - 1; y >= 0; y--) {
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 128) return y;
  }
  return -1;
}

describe('Sidi, the helper', () => {
  it('has every frame of every move cut and prepared, all in her frame', async () => {
    for (const [name, move] of Object.entries(SIDI_MOVES)) {
      if (move.reverse) continue;
      for (let i = 1; i <= move.frames; i++) {
        expect(existsSync(cut(name, i)), cut(name, i)).toBe(true);
        expect(existsSync(prepared(name, i)), prepared(name, i)).toBe(true);
        const { width, height } = await sharp(prepared(name, i)).metadata();
        expect([width, height], prepared(name, i)).toEqual([SIDI_FRAME.w, SIDI_FRAME.h]);
      }
    }
  });

  it('stands on her feet row in every move on the ground, and is off it flying', async () => {
    for (const [name, move] of Object.entries(SIDI_MOVES)) {
      if (move.reverse) continue;
      const rows = await Promise.all(Array.from({ length: move.frames }, (_, i) => lowestRow(cut(name, i + 1))));
      // Her outline (npm run assets) isn't in the cut frames: their boots end on the feet row.
      if (move.air) expect(Math.max(...rows), name).toBeLessThan(SIDI_FRAME.feet - 10);
      else expect(Math.max(...rows), name).toBe(SIDI_FRAME.feet);
    }
  });

  it('takes off by landing backwards, once', () => {
    const land = sidiFrames('Land');
    expect(sidiFrames('TakeOff')).toEqual([...land].reverse());
    expect(land[0]).toEqual({ move: 'Land', frame: 1 });
    expect(sidiTiming('TakeOff')).toEqual({ fps: SIDI_MOVES.Land.fps, loop: false });
    expect(sidiTiming('Fly').loop).toBe(true);
  });
});

describe('Sidi in a level', async () => {
  const plan = await import('../src/systems/adventure/sidiPlan.js');
  const { scenesPlay, jobTimeline, callSpotNear, decoyGunner, decoyPlace, drawsFire, jobPlace, followPlace, followStep, treeShape, sidiHelpCells } = plan;
  const { SIDI_FOLLOW, SIDI_HELP, SIDI_JOBS } = await import('../src/data/adventure/sidi.js');
  const { SIDI_TEST } = await import('../src/data/adventure/sidiTest.js');
  const { WOOD_LEVEL } = await import('../src/data/adventure/wood.js');
  const { readAdventureMap } = await import('../src/systems/adventureMap.js');
  const { adventureRoutes } = await import('../src/systems/adventureRoutes.js');
  const TILE = 64;

  it('plays her scenes until the level is first finished, and always in a test level', () => {
    expect(scenesPlay({}, null)).toBe(true);
    expect(scenesPlay({}, { stars: 1, coins: 3 })).toBe(false);
    expect(scenesPlay({ test: true }, { stars: 1, coins: 3 })).toBe(true);
  });

  it('plays her scenes every time while developing, finished or not', () => {
    expect(scenesPlay({}, { stars: 3, coins: 40 }, { always: true })).toBe(true);
    expect(scenesPlay({}, null, { always: true })).toBe(true);
  });

  it('flies behind Pix and above him, catching up softly, and straight there from far away', () => {
    const place = followPlace({ x: 1000, y: 800 }, 1, 0);
    expect(place).toEqual({ x: 1000 - SIDI_FOLLOW.behind, y: 800 - SIDI_FOLLOW.above });
    expect(followPlace({ x: 1000, y: 800 }, -1, 0).x).toBe(1000 + SIDI_FOLLOW.behind);
    const step = followStep({ x: 0, y: 0 }, { x: 100, y: 0 }, 16);
    expect(step.x).toBeGreaterThan(0);
    expect(step.x).toBeLessThan(100);
    // Her top speed: never further in a step than it allows.
    expect(followStep({ x: 0, y: 0 }, { x: 1000, y: 0 }, 100).x).toBeCloseTo(SIDI_FOLLOW.maxSpeed / 10);
    expect(followStep({ x: 0, y: 0 }, { x: SIDI_FOLLOW.jumpTo + 1, y: 0 }, 16)).toEqual({ x: SIDI_FOLLOW.jumpTo + 1, y: 0 });
  });

  it('does a job in order, landing for one on the ground, at once in the air', () => {
    for (const kind of Object.keys(SIDI_JOBS)) {
      const t = jobTimeline(kind);
      expect(t.act).toBeGreaterThanOrEqual(t.work);
      expect(t.cheer).toBeGreaterThan(t.act);
      expect(t.done).toBe(t.cheer + SIDI_HELP.cheerMs);
      if (SIDI_JOBS[kind].air) {
        expect(t.work).toBe(0);
        expect(t.takeOff).toBe(null);
      } else {
        expect(t.work).toBeGreaterThan(0);
        expect(t.takeOff).toBeGreaterThan(t.act);
        expect(t.cheer).toBeGreaterThan(t.takeOff);
      }
    }
  });

  it('stands beside what she works on, or hovers with her hands at a rope, facing it', () => {
    expect(jobPlace({ kind: 'lever' }, { x: 500, y: 700 })).toEqual({ x: 500 + SIDI_JOBS.lever.stand, y: 700, facing: 1, air: false });
    expect(jobPlace({ kind: 'ladder', side: -1 }, { x: 500, y: 700 })).toEqual({ x: 500 - SIDI_JOBS.ladder.stand, y: 700, facing: -1, air: false });
    const { hands } = SIDI_JOBS.rope;
    expect(jobPlace({ kind: 'rope', side: -1 }, { x: 500, y: 700 })).toEqual({ x: 500 + hands.x, y: 700 + hands.up, facing: -1, air: true });
  });

  it('fells a tree the way it leans: its rope to a stake on the other side, and it lies its length', () => {
    const shape = treeShape({ col: 10, row: 5, length: 4, falls: -1, rope: { up: 2, across: 1 } }, TILE);
    expect(shape.foot).toEqual({ x: 10.5 * TILE, y: 6 * TILE });
    expect(shape.rope.stake.x).toBeGreaterThan(shape.foot.x);
    expect(shape.fallen).toEqual({ left: 6.5 * TILE, right: 10.5 * TILE, y: 6 * TILE });
    expect(sidiHelpCells({ sidi: { jobs: [{ kind: 'rope', col: 10, row: 5, length: 4, rope: { up: 2, across: 1 } }] } }).floors)
      .toEqual([6, 7, 8, 9, 10].map((col) => ({ col, row: 6 })));
  });

  it('finds the call spot Pix is near, measured from a ladder\'s foot, and not one already done', () => {
    const ladder = { kind: 'ladder', col: 25, row: 4, reachRow: 11, call: true };
    const scene = { kind: 'lever', col: 12, row: 11, scene: {} };
    expect(callSpotNear({ col: 22, row: 11 }, [ladder, scene])).toBe(ladder);
    expect(callSpotNear({ col: 12, row: 11 }, [ladder, scene])).toBe(null); // a scene spot has no sign
    expect(callSpotNear({ col: 35, row: 11 }, [ladder])).toBe(null);
    expect(callSpotNear({ col: 22, row: 11 }, [{ ...ladder, done: true }])).toBe(null);
  });

  it('draws the nearest gunner in reach, hovers on Pix\'s side of it, and only draws fire as a decoy', () => {
    const near = { x: 600, y: 500 };
    const far = { x: 600 + SIDI_HELP.decoy.reach * TILE * 2, y: 500 };
    const cat = { x: 300, y: 700 };
    expect(decoyGunner(cat, [far, near], TILE)).toBe(near);
    expect(decoyGunner(cat, [far], TILE)).toBe(null);
    expect(decoyGunner(cat, [{ ...near, dead: true }], TILE)).toBe(null);
    const spot = decoyPlace(near, cat, TILE);
    expect(spot.x).toBeLessThan(near.x);
    expect(spot.y).toBeLessThan(near.y);
    expect(drawsFire({ ...spot, decoy: true }, near, TILE)).toBe(true);
    expect(drawsFire({ ...spot, decoy: true, dizzy: true }, near, TILE)).toBe(false);
    expect(drawsFire({ ...spot, decoy: false }, near, TILE)).toBe(false);
  });

  it('has a test level whose jobs stand where they can', () => {
    const layout = readAdventureMap(SIDI_TEST.map);
    const solid = (col, row) => layout.tiles[row][col] !== -1;
    for (const gate of SIDI_TEST.sidi.gates) {
      for (let row = gate.rows[0]; row <= gate.rows[1]; row++) expect(solid(gate.col, row), `gate ${gate.col},${row}`).toBe(false);
    }
    for (const job of SIDI_TEST.sidi.jobs) {
      if (job.kind === 'ladder') {
        expect(solid(job.col, job.row), 'the ladder hangs from an island').toBe(true);
        for (let row = job.row + 1; row <= job.bottom; row++) expect(solid(job.col, row), `ladder ${job.col},${row}`).toBe(false);
        expect(solid(job.col, job.bottom + 1), 'its foot is on the ground').toBe(true);
      } else {
        expect(solid(job.col, job.row), `${job.kind} cell`).toBe(false);
        expect(solid(job.col, job.row + 1), `${job.kind} stands on ground`).toBe(true);
        expect(SIDI_TEST.sidi.gates.some((g) => g.name === job.opens)).toBe(true);
      }
    }
  });

  describe('Wood 1\'s falling tree', () => {
    const tree = WOOD_LEVEL.sidi.jobs.find((job) => job.kind === 'rope');
    const layout = readAdventureMap(WOOD_LEVEL.map);
    const solidAt = (x, y) => layout.tiles[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] !== -1;
    const shape = treeShape(tree, TILE);

    it('stands on the bridge, and fallen, reaches back to the Mace Ledge', () => {
      expect(solidAt(shape.foot.x, shape.foot.y + 1), 'its foot').toBe(true);
      expect(solidAt(shape.fallen.left, shape.fallen.y + 1), 'its top end rests on the ledge').toBe(true);
    });

    it('stands clear of every island over it, and its rope\'s stake is on the bridge', () => {
      for (let y = shape.foot.y - shape.length; y < shape.foot.y; y += 8) {
        for (const x of [shape.foot.x - 32, shape.foot.x + 32]) expect(solidAt(x, y), `${x},${y}`).toBe(false);
      }
      expect(solidAt(shape.rope.stake.x, shape.rope.stake.y + 1)).toBe(true);
    });

    it('is the only way on: without it, the water is too wide', () => {
      expect(adventureRoutes(WOOD_LEVEL).portal).toBe(true);
      expect(adventureRoutes({ ...WOOD_LEVEL, sidi: undefined }).portal).toBe(false);
    });
  });
});

describe("Sidi's bombs", () => {
  const T = 64;
  it('fills her energy by itself, a full bar every 15 seconds', () => {
    expect(SIDI_BOMB.chargeMs).toBe(15000);
    expect(energyAfter(0, 7500)).toBeCloseTo(0.5);
    expect(energyAfter(0.9, 5000)).toBe(1);
    expect(energyAfter(0.4, -100)).toBe(0.4);
    expect(secondsToFull(0)).toBe(15);
    expect(secondsToFull(0.5)).toBe(8);
    expect(secondsToFull(1)).toBe(0);
  });

  it('picks the nearest awake enemy within reach of Pix', () => {
    const cat = { x: 0, y: 0 };
    const near = { x: 3 * T, y: 0 };
    const far = { x: 6 * T, y: 0 };
    const stunned = { x: T, y: 0, stunned: true };
    const dead = { x: T, y: 0, dead: true };
    const outOfReach = { x: (SIDI_BOMB.reach + 1) * T, y: 0 };
    expect(bombTarget(cat, [far, near, stunned, dead], T)).toBe(near);
    expect(bombTarget(cat, [outOfReach], T)).toBe(null);
  });

  it('aims ahead of a walking enemy, by how long the bomb takes to fall', () => {
    expect(bombLead(0, 3 * T)).toBe(0);
    const fall = Math.sqrt((2 * 3 * T) / SIDI_BOMB.gravity);
    expect(bombLead(100, 3 * T)).toBeCloseTo(100 * fall);
    expect(bombLead(-100, 3 * T)).toBeLessThan(0);
  });

  it('stuns what its blast reaches, measured to the nearest edge of a body', () => {
    const body = { left: 100, right: 140, top: 50, bottom: 110 };
    expect(inBlast(body, 120, 80, 10)).toBe(true); // inside
    expect(inBlast(body, 160, 80, 30)).toBe(true); // 20 px off its side
    expect(inBlast(body, 200, 80, 30)).toBe(false);
  });
});

describe("Sidi's help button", () => {
  const job = { kind: 'lever' };
  const enemy = { x: 0, y: 0 };
  it('says what the help key would do, a call spot first', () => {
    expect(helpChoice({ job, target: enemy, bombReady: true, gunner: enemy })).toBe('job');
    expect(helpChoice({ target: enemy, bombReady: true, gunner: enemy })).toBe('bomb');
    expect(helpChoice({ target: enemy, bombReady: false, gunner: enemy })).toBe('decoy');
    expect(helpChoice({ target: enemy, bombReady: false, gunner: enemy, resting: true })).toBe(null);
    expect(helpChoice({ target: enemy, bombReady: false })).toBe(null);
    expect(helpChoice({})).toBe(null);
  });

  it('has a word for everything she can do', () => {
    for (const choice of ['job', 'bomb', 'strike', 'decoy']) expect(SIDI_BUTTON.labels[choice]).toBeTruthy();
  });

  it('lays out her face, the key and the word left to right, in the middle', () => {
    const at = sidiButtonLayout(100);
    expect(at.face).toBeCloseTo(-at.width / 2 + 14);
    expect(at.key).toBeGreaterThan(at.face);
    expect(at.label).toBeGreaterThan(at.key);
    expect(at.label + 100).toBeLessThan(at.width / 2);
    expect(sidiButtonLayout(160).width - at.width).toBe(60);
  });
});

describe("the tree Sidi fells", () => {
  it("is the owner's drawing, prepared at its height, its trunk as thick as the stand-in's", async () => {
    const { SIDI_TREE_ART } = await import('../src/data/adventure/sidi.js');
    const { ADVENTURE_ART, adventurePath } = await import('../src/data/adventure/index.js');
    const { TREE_THICK } = await import('../src/systems/adventure/sidiStandIns.js');
    expect(ADVENTURE_ART.wood).toContain(SIDI_TREE_ART.name);
    const file = `public/${adventurePath('wood', SIDI_TREE_ART.name)}`;
    expect(existsSync(file)).toBe(true);
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info.height).toBe(SIDI_TREE_ART.height);
    // Half way up, the trunk: its drawn run, in the picture's middle, about the stand-in's thickness.
    const y = Math.round(info.height * 0.62);
    const xs = [];
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] >= 128) xs.push(x);
    const thick = xs.at(-1) - xs[0] + 1;
    expect(Math.abs(thick - TREE_THICK)).toBeLessThan(10);
    expect(Math.abs((xs[0] + xs.at(-1)) / 2 - info.width / 2)).toBeLessThan(4);
  });
});

describe("Sidi's air strike", () => {
  const TILE = 64;
  const walker = (x, y = 500, more = {}) => ({ x, y, info: { stompable: true }, ...more });

  it('is chosen, with a full bar, for an enemy alone that a stomp knocks out; a group gets the bomb', async () => {
    const { helpChoice, strikeFits } = await import('../src/systems/adventure/sidiPlan.js');
    const { SIDI_STRIKE } = await import('../src/data/adventure/sidi.js');
    const one = walker(1000);
    expect(strikeFits(one, [one], TILE)).toBe(true);
    // Another enemy near it: a group, for the bomb. One far off doesn't count, nor a knocked-out one.
    expect(strikeFits(one, [one, walker(1000 + TILE * (SIDI_STRIKE.alone - 0.5))], TILE)).toBe(false);
    expect(strikeFits(one, [one, walker(1000 + TILE * (SIDI_STRIKE.alone + 1))], TILE)).toBe(true);
    expect(strikeFits(one, [one, walker(1010, 500, { dead: true })], TILE)).toBe(true);
    // A spiky one: no punch.
    const spiky = walker(1000, 500, { info: { stompable: false } });
    expect(strikeFits(spiky, [spiky], TILE)).toBe(false);
    expect(strikeFits(null, [], TILE)).toBe(false);
    expect(helpChoice({ target: one, bombReady: true, strike: true })).toBe('strike');
    expect(helpChoice({ target: one, bombReady: true, strike: false })).toBe('bomb');
    expect(helpChoice({ target: one, bombReady: false, strike: true })).toBe(null);
    expect(helpChoice({ job: {}, target: one, bombReady: true, strike: true })).toBe('job');
  });

  it('starts over the enemy and behind it, on her side, and dives at it', async () => {
    const { strikeStart } = await import('../src/systems/adventure/sidiPlan.js');
    const { SIDI_STRIKE } = await import('../src/data/adventure/sidi.js');
    const enemy = { x: 1000, top: 400, middle: 440 };
    const fromLeft = strikeStart(800, enemy, TILE);
    expect(fromLeft).toEqual({ x: 1000 - SIDI_STRIKE.back * TILE, y: 400 - SIDI_STRIKE.rise * TILE, dir: 1 });
    expect(strikeStart(1300, enemy, TILE).dir).toBe(-1);
    expect(strikeStart(1000, enemy, TILE).dir).toBe(-1); // right over it: from one side
  });

  it("aims so her fist lands on the enemy's middle, on her Lunge's hit frame", async () => {
    const { strikeAim, strikeDiveMs } = await import('../src/systems/adventure/sidiPlan.js');
    const { SIDI_STRIKE, SIDI_MOVES, sidiMoveMs } = await import('../src/data/adventure/sidi.js');
    const enemy = { x: 1000, top: 400, middle: 440 };
    const aim = strikeAim(enemy, 1);
    expect(aim.x + SIDI_STRIKE.fist.x).toBe(enemy.x);
    expect(aim.y - SIDI_STRIKE.fist.up).toBe(enemy.middle);
    expect(strikeAim(enemy, -1).x - SIDI_STRIKE.fist.x).toBe(enemy.x);
    expect(SIDI_STRIKE.hitFrame).toBeLessThanOrEqual(SIDI_MOVES.Lunge.frames);
    expect(strikeDiveMs()).toBeGreaterThan(150); // a dive the player can see
    expect(strikeDiveMs()).toBeLessThan(sidiMoveMs('Lunge'));
  });

  it('has its punch sound', async () => {
    const { ADVENTURE_SOUNDS } = await import('../src/data/adventure/sounds.js');
    const { SIDI_STRIKE } = await import('../src/data/adventure/sidi.js');
    expect(ADVENTURE_SOUNDS[SIDI_STRIKE.sound]?.length).toBeGreaterThan(0);
  });
});
