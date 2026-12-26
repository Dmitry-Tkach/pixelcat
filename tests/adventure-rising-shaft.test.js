import { describe, expect, it } from 'vitest';
import { SHAFT, shaftProblems } from '../src/data/adventure/risingShaft.js';
import { arcLanding, crackRaft, dropAllowed, outOfShaft, throwSpeed, throwStand, helperAim, helpersAt, helperWait, pathLength, pileWait, pointAlong, roccoStep, shelfAt, shaftProgress, shaftWater, steerRaft, stoneFallMs, stonePace } from '../src/systems/adventure/risingShaft.js';
import { onShelf, shaftBalcony, shaftShelves, shaftWay } from '../src/systems/adventure/shaftDressing.js';
import { areaAt, areaBox, areaProblems, doorAt } from '../src/systems/adventure/areas.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';
import { balloonRise, boardArc } from '../src/systems/adventure/roccoBalloon.js';
import { ropeSpan, ropeY } from '../src/systems/adventure/ropes.js';
import { ROCCO } from '../src/data/adventure/rocco.js';
import { RAT_HELPER } from '../src/data/adventure/ratHelper.js';

// The Rising Shaft (data/adventure/risingShaft.js): the water rises steadily, the raft is steered
// across the shaft, Rocco's stones come quicker as Pix rises but always with a warning he can dodge.
describe('The Rising Shaft rules', () => {
  it('fills steadily, and stops at the top', () => {
    expect(shaftWater(30, 10, 0)).toBe(30);
    expect(shaftWater(30, 10, 5000)).toBeCloseTo(30 - 5 * SHAFT.rowsPerSecond);
    expect(shaftWater(30, 10, 1e6)).toBe(10);
    expect(shaftProgress(30, 10, 20)).toBeCloseTo(0.5);
  });

  it('throws each stone forward and down at its target, in a curve, not straight down', () => {
    const { gravity, throw: t } = SHAFT.stone;
    // From 100 px left of the target, 500 px over where it lands: it gets there, as gravity bends it.
    const speed = throwSpeed(0, 100, 500);
    expect(speed.vx).toBeGreaterThan(0);
    expect(speed.vy).toBe(t.down);
    const s = speed.ms / 1000;
    expect(speed.vx * s).toBeCloseTo(100);
    expect(speed.vy * s + (gravity * s * s) / 2).toBeCloseTo(500);
    // Never further across than its reach.
    expect(Math.abs(throwSpeed(0, 5000, 500).vx * (throwSpeed(0, 5000, 500).ms / 1000))).toBeCloseTo(t.reach);
    // Its curve comes down where it was aimed, on what's there (here a floor 500 px down).
    const land = arcLanding({ x: 0, y: 0 }, speed, (x, y) => y >= 500, SHAFT, 1);
    expect(land.x).toBeGreaterThan(95);
    expect(land.x).toBeLessThan(105);
  });

  it('has the thrower stand a little to his side of where he aims, on the beam', () => {
    const { aside } = SHAFT.stone.throw;
    expect(throwStand(500, 900, 0, 1000)).toBe(500 + aside); // coming from the right
    expect(throwStand(500, 100, 0, 1000)).toBe(500 - aside); // from the left
    expect(throwStand(980, 990, 0, 1000)).toBe(1000); // kept on the beam
  });

  it('knows when Pix is out of the shaft (they stop throwing and run then)', () => {
    const shaft = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2').shaft;
    const edge = (shaft.cols[1] + 1) * 64;
    expect(outOfShaft(edge - 10, shaft, 64)).toBe(false); // still over the water
    expect(outOfShaft(edge + 10, shaft, 64)).toBe(true); // in the doorway
    expect(outOfShaft(shaft.balcony.cols[0] * 64 + 100, shaft, 64)).toBe(true); // on the balcony
  });

  it('drops stones quicker nearer the top, held up no longer than it takes to lift them', () => {
    const low = stonePace(0), high = stonePace(1);
    expect(high.everyMs).toBeLessThan(low.everyMs);
    expect(high.warnMs).toBeLessThanOrEqual(low.warnMs);
    expect(low.warnMs).toBeLessThanOrEqual(500); // the owner's wish: they throw without waiting
  });

  it('gives him time to steer clear of every stone: its warning and fall move the raft past it', () => {
    // At the top, the stone's shortest drop (from Rocco's hands to the raft, 4 rows): the raft must
    // cross a stone's width and his own in that time.
    const ms = stonePace(1).warnMs + stoneFallMs(4 * 64);
    expect((SHAFT.steer * ms) / 1000).toBeGreaterThan(SHAFT.stone.size + 46); // its width and his
  });

  it('steers the raft within the shaft, and Rocco after him no faster than his speed', () => {
    expect(steerRaft(100, 1, 1000, 0, 200)).toBe(200);
    expect(steerRaft(100, -1, 100, 0, 200)).toBeCloseTo(100 - SHAFT.steer / 10);
    expect(roccoStep(0, 1000, 1000)).toBe(SHAFT.rocco.speed);
    expect(roccoStep(0, 10, 1000)).toBe(10);
  });

  it('walks a route: its length, a point along it (and which way it goes), held to its ends', () => {
    const route = [{ x: 0, y: 0 }, { x: 30, y: 40 }, { x: -20, y: 40 }];
    expect(pathLength(route)).toBe(100);
    expect(pointAlong(route, 25)).toEqual({ x: 15, y: 20, dir: 1 });
    expect(pointAlong(route, 75)).toEqual({ x: 5, y: 40, dir: -1 });
    expect(pointAlong(route, 500)).toEqual({ x: -20, y: 40, dir: -1 });
    expect(pointAlong(route, -5)).toEqual({ x: 0, y: 0, dir: 1 });
  });

  it("keeps the helpers' stones coming as often, though they go to the pile and back", () => {
    expect(pileWait(1, 200)).toBe(helperWait(1) - 200);
    expect(pileWait(1, 99999)).toBe(SHAFT.helpers.pileMinMs);
  });

  it('brings the helpers in partway up, quicker nearer the top, one each side of Pix', () => {
    expect(helpersAt(0)).toBe(0);
    expect(SHAFT.helpers.count).toBe(3);
    expect(helpersAt(SHAFT.helpers.from)).toBe(SHAFT.helpers.count - 1);
    expect(helpersAt(SHAFT.helpers.lastFrom)).toBe(SHAFT.helpers.count); // the last joins later
    expect(helperAim(500, 2, 0, 1000)).toBeLessThan(helperAim(500, 0, 0, 1000)); // the third further out
    expect(helperWait(1)).toBeLessThan(helperWait(SHAFT.helpers.from));
    expect(helperAim(500, 0, 0, 1000)).toBeLessThan(500);
    expect(helperAim(500, 1, 0, 1000)).toBeGreaterThan(500);
    expect(helperAim(20, 0, 32, 1000)).toBe(32);
  });

  it('never lets two stones go too close together', () => {
    expect(dropAllowed(Infinity)).toBe(true);
    expect(dropAllowed(SHAFT.stone.gapMs - 1)).toBe(false);
  });

  it('leaves room between a helper\'s stone and the next: Pix fits between two stones', () => {
    expect(2 * SHAFT.helpers.lead - SHAFT.stone.size).toBeGreaterThan(46 + 20); // his width, and a little
  });

  it('breaks the raft on its last hit', () => {
    let hits = SHAFT.raftHits;
    for (let i = 1; i < SHAFT.raftHits; i++) hits = crackRaft(hits);
    expect(hits).toBe(1);
    expect(crackRaft(hits)).toBe(0);
  });
});

describe("The Hidden Dam's Rising Shaft", () => {
  const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
  it('has no flood any more, and its shaft is sound', () => {
    expect(dam.pools.some((pool) => pool.flood)).toBe(false);
    expect(shaftProblems(dam)).toEqual([]);
  });

  it('reaches the exit only by riding the raft up', () => {
    const exit = readAdventureMap(dam.map).objects.find((o) => o.type === 'portal');
    expect(adventureRoutes(dam).nearReached(exit.col, exit.row, 1)).toBe(true);
    const noRaft = { ...dam, floats: dam.floats.filter((f) => !f.steer) };
    expect(adventureRoutes(noRaft).nearReached(exit.col, exit.row, 1)).toBe(false);
  });

  it('starts dry, the raft lying on the floor, a tile over it', () => {
    const pool = dam.pools[dam.shaft.pool];
    const raft = dam.floats.find((f) => f.steer);
    expect(pool.surface).toBe(pool.bottom + 1); // empty
    expect(raft.aground).toBe(pool.bottom + 1); // on the floor's row
  });

  it('has Sidi start it in a scene (the camera shows her) once he is in, past the door, floor or raft', () => {
    const job = dam.sidi.jobs.find((j) => j.starts === 'shaft');
    const raft = dam.floats.find((f) => f.steer);
    expect(job.scene.when.rows).toEqual([raft.aground - 2, raft.aground - 1]); // his feet on the raft, on the floor
    expect(job.scene.when.cols[0]).toBeGreaterThan(dam.shaft.door.cols[1] + 1); // the door's shut by then
    // The shot shows her at the lever, Rocco's beam and the pipe: all in view at the tower's zoom.
    const zoom = dam.camera.zones[0].zoom, halfRows = 720 / zoom / 64 / 2, halfCols = 1280 / zoom / 64 / 2;
    for (const row of [job.row, dam.shaft.pipe.row, dam.shaft.beamRow]) expect(Math.abs(row - job.scene.look.row)).toBeLessThan(halfRows - 1);
    for (const col of [job.col, dam.shaft.cols[0]]) expect(Math.abs(col - job.scene.look.col)).toBeLessThan(halfCols - 1); // the pipe's on the left wall, by the lever
  });

  it("has Sidi's lever high on the tower's left wall, under the beam, and her flight to it clear of walls", () => {
    const job = dam.sidi.jobs.find((j) => j.starts === 'shaft');
    expect(job.col).toBe(dam.shaft.cols[0]); // by the left wall, inside
    expect(job.row).toBeGreaterThan(dam.shaft.beamRow); // under the beam
    expect(job.row).toBeLessThan(dam.shaft.top - 2); // over the water's top: dry when it's full
    expect(dam.map[job.row][job.col]).toBe('.');
    // From where the scene starts (his feet's cell, inside) to beside the lever: no tile in the way.
    const solid = (x, y) => (dam.map[Math.floor(y / 64)]?.[Math.floor(x / 64)] ?? '.') === '#';
    const a = { x: (job.scene.when.cols[0] + 0.5) * 64, y: (job.scene.when.rows[0] - 0.5) * 64 };
    const b = { x: (job.col + 1.5) * 64, y: (job.row + 0.5) * 64 };
    for (let k = 0; k <= 1; k += 0.01) expect(solid(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k)).toBe(false);
  });

  it("gives Pix a way out 4 tiles tall, its sill on the clifftop", () => {
    const out = dam.shaft.pillars.right.doors.at(-1);
    expect(out[1] - out[0] + 1).toBe(4);
    expect(out[1]).toBe(dam.shaft.top - 1); // he stands on the clifftop's row
    for (let r = out[0]; r <= out[1]; r++) for (const c of dam.shaft.pillars.right.cols) expect(dam.map[r][c]).toBe('.');
  });

  it('knows each shelf on the walls, and which one a stone hit: cover only once (it breaks)', () => {
    const shelves = shaftShelves(dam, 64);
    expect(shelves).toHaveLength(9);
    for (const shelf of shelves) expect(shelf.cells.every(([c, r]) => dam.map[r][c] === '=')).toBe(true);
    const [c, r] = shelves[1].cells[1];
    expect(shelfAt(shelves, c, r)).toBe(shelves[1]);
    expect(shelfAt(shelves, c, r - 1)).toBe(null);
    expect(SHAFT.shelfHits).toBe(1);
  });

  it("gives Rocco and his helpers their way: a doorway on the beam, their own balcony, the pile on it", () => {
    const { ratsBalcony, balcony, away } = dam.shaft;
    expect(ratsBalcony.row).toBe(dam.shaft.beamRow);
    expect(away).toBe(ratsBalcony.cols[1]); // they run off to its end
    for (let r = ratsBalcony.row - 2; r < ratsBalcony.row; r++) expect(dam.map[r][dam.shaft.pillars.right.cols[0]]).toBe('.'); // the doorway's open
    // A picture only, high over Pix's: no tiles, no one else stands on it.
    for (let c = ratsBalcony.cols[0]; c <= ratsBalcony.cols[1]; c++) expect(dam.map[ratsBalcony.row][c]).toBe('.');
    expect(ratsBalcony.row).toBeLessThan(balcony.row - 2);
    expect(shaftProblems(dam)).toEqual([]);
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, ratsBalcony: { ...ratsBalcony, row: ratsBalcony.row + 1 } } })).not.toEqual([]);
    const way = shaftWay(dam.shaft, 64, 105);
    expect(way.route[0]).toEqual(way.pile);
    expect(way.out).toEqual([way.route.at(-1), way.away]); // out the doorway, along it to its end
    expect(way.away.y).toBe(ratsBalcony.row * 64); // up there: not down to the ground
    // The pile on their balcony, close to Rocco.
    expect(way.pile.y).toBe(dam.shaft.beamRow * 64);
    expect(way.pile.x).toBeGreaterThan(way.landing.left + 30);
    expect(way.pile.x).toBeLessThan(way.landing.right - 30);
    expect(pathLength(way.route)).toBeLessThan(4 * 64);
    expect(way.out.at(-1)).toEqual(way.away);
    expect(way.route.at(-1).y).toBe(dam.shaft.beamRow * 64); // in on the beam, where Rocco walks
    expect(way.route.at(-1).x).toBeLessThan(dam.shaft.pillars.right.cols[0] * 64 + 64);
  });
  it('drowns him in the filling water only once it is over his head', () => {
    const shaftPool = dam.pools[dam.shaft.pool];
    const body = { top: 1900, bottom: 1984 };
    expect(drowned(shaftPool, 1960, body, WATER)).toBe(false); // to his knees
    expect(drowned(shaftPool, 1895, body, WATER)).toBe(false); // to his ears
    expect(drowned(shaftPool, 1880, body, WATER)).toBe(true); // over his head
    expect(drowned({ cols: [0, 1] }, 1930, body, WATER)).toBe(true); // other water: once his feet are well under
  });
  it('locks him in: he comes in at the door on the back wall, onto the checkpoint, and there is no way back out', () => {
    const [inDoor, outDoor] = dam.doors;
    const checkpoint = readAdventureMap(dam.map).objects.find((o) => o.type === 'checkpoint' && o.col >= dam.shaft.cols[0] && o.col <= dam.shaft.cols[1]);
    expect(inDoor.to).toEqual({ col: checkpoint.col, row: checkpoint.row });
    expect(checkpoint.col).toBe(dam.shaft.door.cols[1] + 1); // beside it (its flag not in front of it)
    expect(dam.shaft.door.back).toBe(true);
    expect(areaAt(dam, outDoor.at.cols[0], outDoor.at.row).id).toBe('tower'); // the only door out: off the clifftop at the top
    expect(areaAt(dam, outDoor.to.col, outDoor.to.row).id).toBe('level');
  });

  it('builds the tower twice its first height, a room of its own the level never shows', () => {
    expect(dam.pools[dam.shaft.pool].bottom - dam.shaft.top + 1).toBe(41); // 40 rows of rising water, and its first
    expect(areaProblems(dam)).toEqual([]);
    const tower = dam.areas.find((a) => a.id === 'tower'), level = dam.areas.find((a) => a.id === 'level');
    expect(tower.cols[0]).toBeGreaterThan(level.cols[1] + 1); // rock between them
    expect(dam.shaft.cols[0]).toBeGreaterThan(tower.cols[0]);
    expect(dam.camera.zones[0].cols).toEqual(tower.cols); // zoomed out inside
  });

  it("finds a shaft without a raft, or one that doesn't rise", () => {
    expect(shaftProblems({ ...dam, floats: [] })).toHaveLength(1);
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, top: 60 } })).toHaveLength(1);
  });
});

// Where the tower's pictures go (systems/adventure/shaftDressing.js), and that they're all there.
import { existsSync } from 'node:fs';
import { drowned } from '../src/systems/adventure/pools.js';
import { WATER } from '../src/data/adventure/water.js';
import { shaftDressing } from '../src/systems/adventure/shaftDressing.js';
import { TOWER_TRAP_ART } from '../src/data/adventure/towerTrapArt.js';

describe("The Rising Shaft's look", () => {
  const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
  const sizes = { 'shaft-pillar-foot': { w: 120, h: 60 }, 'shaft-beam-left': { w: 165, h: 56 }, 'shaft-beam-right': { w: 186, h: 56 }, 'shaft-beam-middle': { w: 123, h: 56 } };
  const look = shaftDressing(dam, sizes, 64);
  const { cols: [c0, c1], pillars } = dam.shaft;

  it('has every picture cut', () => {
    for (const name of TOWER_TRAP_ART) expect(existsSync(`public/assets/adventure/autumn/${name}.png`), name).toBe(true);
  });

  it("leaves the right pillar's two doorways open (Rocco's on the beam, Pix's way out), and hides no tile in them", () => {
    const [inner, outer] = pillars.right.cols;
    const right = look.pillars.filter((p) => p.x === outer * 64);
    const [rats, out] = pillars.right.doors;
    expect(right).toHaveLength(3);
    expect(right[0].bottom).toBe(rats[0] * 64);
    expect(right[1].top).toBe((rats[1] + 1) * 64);
    expect(right[1].bottom).toBe(out[0] * 64);
    expect(right[2].top).toBe((out[1] + 1) * 64);
    const hidden = look.pillars.flatMap((p) => p.cells.map(([c, r]) => `${c},${r}`));
    for (const [first, last] of [rats, out]) for (let r = first; r <= last; r++) expect(hidden).not.toContain(`${inner},${r}`);
    const under = out[1] + 3; // under Pix's doorway
    expect(hidden).toContain(`${outer},${under}`); // open sky beside it now: the whole wall is the picture
    expect(hidden).toContain(`${inner},${under}`);
  });

  it("knows the plants and vines on each shelf, so they fall with it", () => {
    const shelf = { cells: [[295, 18], [296, 18], [297, 18]] };
    expect(onShelf(shelf, { x: 296 * 64 + 32 + 14, y: 18 * 64 + 6, hang: false }, 64)).toBe(true); // a plant on its top
    expect(onShelf(shelf, { x: 295 * 64 + 20, y: 19 * 64 - 10, hang: true }, 64)).toBe(true); // a vine under it
    expect(onShelf(shelf, { x: 298 * 64 + 32, y: 18 * 64 + 6, hang: false }, 64)).toBe(false); // beside it
    expect(onShelf(shelf, { x: 296 * 64 + 32, y: 19 * 64 + 6, hang: false }, 64)).toBe(false); // a row under it
    expect(onShelf(shelf, { x: 296 * 64 + 32, y: 18 * 64 - 10, hang: true }, 64)).toBe(false); // a vine from the row over it
  });

  it('puts a stone balcony outside the top doorways, with open sky under it, down to the land', () => {
    const { balcony, ratsBalcony } = dam.shaft;
    const map = dam.map;
    for (let c = balcony.cols[0]; c <= balcony.cols[1]; c++) {
      expect(map[balcony.row][c]).toBe('#');
      expect(map[balcony.row + 1][c]).toBe('.'); // sky under it
    }
    const stones = shaftBalcony(dam.shaft, 64, 113, 120);
    expect(stones.y).toBe(balcony.row * 64);
    expect(stones.left).toBeLessThan(balcony.cols[0] * 64); // tucked behind the pillar: no gap
    expect(stones.blocks.at(-1) + 120).toBeGreaterThanOrEqual(stones.right);
    expect(stones.corbels.length).toBeGreaterThan(0);
    // Rocco's, laid the same way, up on the beam's row.
    const theirs = shaftBalcony(dam.shaft, 64, 113, 120, ratsBalcony);
    expect(theirs.y).toBe(ratsBalcony.row * 64);
    expect(theirs.left).toBe(stones.left);
    expect(shaftProblems(dam)).toEqual([]);
  });

  it("runs the beam across the shaft, its ends behind the pillars", () => {
    expect(look.beam.left).toBeLessThan(c0 * 64);
    expect(look.beam.right + sizes['shaft-beam-right'].w).toBeGreaterThan((c1 + 1) * 64);
    expect(look.beam.middle.w).toBeGreaterThan(0);
  });

  it('turns each island in the shaft into a shelf', () => {
    expect(look.shelves.map((s) => s.cells.length)).toEqual([3, 3, 3, 3, 3, 3, 3, 3, 3]);
    for (const s of look.shelves) expect(s.w).toBe(192);
  });
});

// The door and the pipe (the owner's second sheet): where their pictures meet, measured from them.
import sharp from 'sharp';
import { shaftPipe } from '../src/systems/adventure/shaftDressing.js';
import { SHAFT_FIT } from '../src/data/adventure/towerTrapArt.js';

const ART = 'public/assets/adventure/autumn';
async function alphaOf(name) {
  const { data, info } = await sharp(`${ART}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, shows: (x, y) => data[(y * info.width + x) * 4 + 3] > 128 };
}
const columnSpan = (p, x) => { let top = -1, bottom = -1; for (let y = 0; y < p.h; y++) if (p.shows(x, y)) { if (top < 0) top = y; bottom = y; } return [top, bottom]; };
const rowSpan = (p, y) => { let left = -1, right = -1; for (let x = 0; x < p.w; x++) if (p.shows(x, y)) { if (left < 0) left = x; right = x; } return [left, right]; };

describe('the Rising Shaft: its door and pipe', () => {
  const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');
  it('splits the door so its parts line up: one box, and the wooden door hinged where it starts', async () => {
    const [arch, leaf, dark] = await Promise.all(['shaft-door-arch', 'shaft-door-leaf', 'shaft-door-dark'].map(alphaOf));
    expect([leaf.w, leaf.h]).toEqual([arch.w, arch.h]);
    expect([dark.w, dark.h]).toEqual([arch.w, arch.h]);
    expect(arch.h).toBe((dam.shaft.door.rows[1] - dam.shaft.door.rows[0] + 1) * 64); // as tall as its doorway
    let hinge = leaf.w;
    for (let y = 0; y < leaf.h; y++) hinge = Math.min(hinge, rowSpan(leaf, y)[0] < 0 ? leaf.w : rowSpan(leaf, y)[0]);
    expect(Math.abs(hinge - SHAFT_FIT.door.hinge)).toBeLessThanOrEqual(2);
    // The arch and the door don't overlap: each pixel is one or the other's.
    let both = 0;
    for (let y = 0; y < arch.h; y++) for (let x = 0; x < arch.w; x++) if (arch.shows(x, y) && leaf.shows(x, y)) both++;
    expect(both).toBe(0);
  });

  it('knows where the pipe pieces meet', async () => {
    const bend = await alphaOf('shaft-pipe-bend');
    const middle = (p, x) => { const [t, b] = columnSpan(p, x); return (t + b) / 2; };
    expect(Math.abs(middle(bend, 80) - SHAFT_FIT.bend.arm)).toBeLessThanOrEqual(2); // its arm's
    const mouth = rowSpan(bend, SHAFT_FIT.bend.mouthY - 4);
    expect(Math.abs((mouth[0] + mouth[1]) / 2 - SHAFT_FIT.bend.mouthX)).toBeLessThanOrEqual(3);
    expect(columnSpan(bend, Math.round(SHAFT_FIT.bend.mouthX))[1]).toBeGreaterThanOrEqual(SHAFT_FIT.bend.mouthY - 2); // its mouth's bottom
  });

  it('lays the pipe in one piece, out of the left wall, the lever on it, its water clear of the lanterns', async () => {
    const [pillar, bend] = await Promise.all(['shaft-pillar', 'shaft-pipe-bend'].map(alphaOf));
    const at = shaftPipe(dam.shaft, { 'shaft-pillar': { w: pillar.w }, 'shaft-pipe-bend': { w: bend.w } }, 64, SHAFT_FIT);
    const face = (dam.shaft.pillars.left.cols[0] + dam.shaft.pillars.left.cols[1] + 1) / 2 * 64 + pillar.w / 2;
    expect(at.flip).toBe(true); // drawn coming from the right: flipped
    expect(at.bend.x).toBeLessThan(face); // its end goes into the pillar
    expect(at.mouth.x).toBeGreaterThan(face); // its mouth is out over the shaft
    expect(at.mouth.x).toBeLessThan((dam.shaft.cols[1] + 1) * 64);
    expect(at.mouth.y).toBeLessThan(dam.shaft.top * 64); // over the water's highest
    // Sidi's lever stands on it: its foot on the pipe's arm's top (5 px under the picture's top), a
    // couple of px into it, at most.
    const lever = dam.sidi.jobs.find((j) => j.starts === 'shaft');
    expect(lever.bracket).toBeUndefined();
    const armTop = at.bend.y + 5;
    expect((lever.row + 1) * 64 - armTop).toBeGreaterThanOrEqual(0);
    expect((lever.row + 1) * 64 - armTop).toBeLessThanOrEqual(4);
    const leverX = (lever.col + 0.5) * 64;
    expect(leverX).toBeGreaterThan(at.bend.x + 20); // over the arm, clear of the collar in the wall
    expect(leverX).toBeLessThan(at.mouth.x);
    // No lantern in the water pouring from it (the pour 64 px wide; a lantern ~40).
    for (const d of dam.shaft.decor.filter((d) => d.art === 'shaft-lantern')) expect(Math.abs(d.col * 64 - at.mouth.x)).toBeGreaterThan(32 + 20);
  });
});

// Areas and doors (systems/adventure/areas.js), as any level may use them.
describe('areas and doors', () => {
  const map = [
    '..........',
    '..........',
    '##########',
  ];
  const level = { map, areas: [{ id: 'a', cols: [0, 4], rows: [0, 2] }, { id: 'b', cols: [6, 9], rows: [0, 2] }], doors: [{ at: { cols: [3, 4], row: 1 }, to: { col: 7, row: 1 } }] };

  it('knows which area a cell is in, and keeps the camera in its box', () => {
    expect(areaAt(level, 2, 1).id).toBe('a');
    expect(areaAt(level, 5, 1)).toBe(null);
    expect(areaBox(level, 7, 1, 64, 10, 3)).toEqual({ x: 384, y: 0, w: 256, h: 192, bottom: 192 });
    expect(areaBox(level, 7, 9, 64, 10, 3).x).toBe(384); // fallen under it: still its
    expect(areaBox({ map }, 7, 1, 64, 10, 3)).toEqual({ x: 0, y: 0, w: 640, h: 192, bottom: 192 }); // no areas: the whole map
  });

  it('finds the door he steps onto', () => {
    expect(doorAt(level, 4, 1)).toBe(level.doors[0]);
    expect(doorAt(level, 4, 0)).toBe(null);
  });

  it('finds doors that go nowhere, or put him in a wall, and areas that overlap', () => {
    expect(areaProblems(level)).toEqual([]);
    expect(areaProblems({ ...level, doors: [{ at: { cols: [3, 3], row: 1 }, to: { col: 2, row: 1 } }] })).toHaveLength(1); // the same area
    expect(areaProblems({ ...level, doors: [{ at: { cols: [3, 3], row: 1 }, to: { col: 7, row: 2 } }] })).toHaveLength(1); // in the ground
    expect(areaProblems({ ...level, areas: [...level.areas, { id: 'c', cols: [4, 6], rows: [0, 0] }] }).length).toBeGreaterThan(0);
  });
});

// Rocco's balloon (systems/adventure/AdventureRoccoBalloon.js): the gang get away in it at the end.
describe("the Rising Shaft: Rocco's balloon", () => {
  const dam = ADVENTURE_LEVELS.find((level) => level.id === 'autumn-2');

  it('jumps each rat into the basket in a curve, from where he is to his place', () => {
    const from = { x: 0, y: 600 }, to = { x: 200, y: 680 };
    expect(boardArc(from, to, 0, 70)).toEqual(from);
    const end = boardArc(from, to, 1, 70);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    // His highest: 70 px over the higher end (the balcony's), never lower than that.
    let top = Infinity;
    for (let k = 0; k <= 1; k += 0.01) top = Math.min(top, boardArc(from, to, k, 70).y);
    expect(top).toBeCloseTo(530, 0);
  });

  it('rises slowly at first, then steadily, drifting on as it goes', () => {
    const rules = { accel: 80, top: 190, drift: 0.4 };
    expect(balloonRise(0, rules)).toEqual({ dx: 0, dy: -0 });
    const early = balloonRise(1000, rules), later = balloonRise(10000, rules), more = balloonRise(11000, rules);
    expect(early.dy).toBeCloseTo(-40);
    expect(later.dy - more.dy).toBeCloseTo(190); // its top speed, a second
    expect(more.dx).toBeCloseTo(-more.dy * 0.4);
  });

  it("waits off the end of Rocco's own balcony, up high, and they run off to its end to jump in", () => {
    expect(shaftProblems(dam)).toEqual([]);
    const { ratsBalcony: rats, balcony } = dam.shaft;
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, balloon: { col: rats.cols[1] + 2, row: rats.row } } })).toHaveLength(1); // too close
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, balloon: { col: rats.cols[1] + 4, row: rats.row - 1 } } }).join()).toContain('under Rocco\'s balcony\'s floor'); // over the floor
    expect(shaftProblems({ ...dam, shaft: { ...dam.shaft, away: rats.cols[1] - 2 } })).not.toEqual([]);
    // Over Pix's balcony, not down by it.
    expect(dam.shaft.balloon.row).toBeLessThan(balcony.row - 3);
  });

  it("hangs clear of the zip line: its basket over the rope, all the way across", () => {
    const zip = dam.ropes[0];
    const span = ropeSpan(zip, dam.world);
    const { rimX, rimY } = SHAFT_FIT.balloon;
    const x = dam.shaft.balloon.col * 64, bottom = dam.shaft.balloon.row * 64 + (560 - rimY); // its basket's bottom (560: measured)
    for (const dx of [-rimX, 0, 325 - rimX]) {
      const at = x + dx;
      if (at < span.x1 || at > span.x2) continue;
      expect(ropeY(span, at, at, 0)).toBeGreaterThan(bottom);
    }
  });

  it('is split so the rats stand in its basket, and it fits the room', async () => {
    const [back, front] = await Promise.all(['rocco-balloon', 'rocco-balloon-front'].map(alphaOf));
    expect([front.w, front.h]).toEqual([back.w, back.h]); // one box: they line up
    const { rimX, rimY } = SHAFT_FIT.balloon;
    // Its front wall starts at the rim's front edge, in the middle: nothing of it above.
    expect(Math.abs(columnSpan(front, rimX)[0] - rimY)).toBeLessThanOrEqual(3);
    expect(columnSpan(back, rimX)[0]).toBeLessThan(rimY - 300); // the whole balloon over it, in the other
    // Deep enough: Rocco and his helpers stand on nothing over its bottom, their heads over its rim.
    const depth = columnSpan(front, rimX - 40)[1] - rimY; // beside its middle: the cut rope hangs under that
    for (const ch of [ROCCO, RAT_HELPER]) expect(ch.height - 64).toBeLessThan(depth);
    // In the room, under its top.
    expect(dam.shaft.balloon.row * 64 - rimY).toBeGreaterThan(0);
  });
});

describe("Sidi guarding Pix in the Rising Shaft", async () => {
  const { guardPick } = await import('../src/systems/adventure/risingShaft.js');
  const { SHAFT } = await import('../src/data/adventure/risingShaft.js');
  const spare = SHAFT.guard.spareMs;

  it('punches the stone that would hit the raft or Pix soonest, of those she can still reach', () => {
    const stones = [
      { threat: false, ms: 500, needMs: 100 }, // lands in the water: no need
      { threat: true, ms: 2000, needMs: 600 },
      { threat: true, ms: 900, needMs: 600 }, // soonest she can reach
      { threat: true, ms: 650, needMs: 600 }, // too late to reach
    ];
    expect(guardPick(stones)).toBe(2);
    expect(guardPick([{ threat: true, ms: 600 + spare, needMs: 600 }])).toBe(0);
    expect(guardPick([{ threat: true, ms: 600 + spare - 1, needMs: 600 }])).toBe(-1);
    expect(guardPick([{ threat: false, ms: 5000, needMs: 100 }])).toBe(-1);
    expect(guardPick([])).toBe(-1);
  });

  it('saves Pix every 5 seconds, the owner\'s wish', () => {
    expect(SHAFT.guard.everyMs).toBe(5000);
  });
});
