// Where the battle cat can get to in an adventure level, worked out from its map, so a level can be
// hard but never impossible: tests check that the portal, and every coin, crystal and pickup, can be
// reached from the start. Plain code, no Phaser.
//
// The map is a grid of 64px cells, and the cat is drawn standing in a cell with his feet on its floor.
// He's about 1.4 cells tall, so he needs the cell above him clear too. From where he stands he can:
//   walk to the next cell along, or off an edge and fall to whatever's below;
//   jump, with a double jump, to anywhere within JUMP_REACH (a safe share of what he can really do,
//   from the physics in config/gameConfig.js), if no ground is in the way;
//   climb any ladder he's at, up to the island at its top or down to its foot;
//   ride a moving log: anywhere along its path counts as somewhere to stand, as he can wait for it;
//   the same for a water wheel's seats, all the way round (systems/adventure/wheels.js);
//   stand on crumbling leaves, which hold him long enough to jump on, or fall through them once
//   they crumble; cracked floor the same, but it breaks for good;
//   walk a drawbridge, once it's down (systems/adventure/drawbridges.js);
//   bounce off a mushroom or an angry mushroom (data/adventure/traps.js), much higher than a jump
//   (see mushroomReach);
//   be thrown up by a flat crystal shooting out of the floor (data/adventure/eruption.js), as a mushroom's bounce;
//   go through a cracked wall (data/adventure/geode.js) once he can get to a mine that breaks it;
//   pools (systems/adventure/pools.js): their water costs a heart, as a gap's does, so he never
//   stands or lands in it; a floating bridge on one (floats) is a floor at its surface. In a pool
//   that says { swim: true }, he swims: he moves to any water cell next to him, climbs out onto a
//   bank beside him, or, at its surface, leaps out (SWIM_REACH, less than a jump). A lever raises
//   the water a stage: what he reaches at one stage counts its levers, and the water rises that many
//   stages, until nothing new opens up.
//   hang from a rope (data/adventure/ropes.js): he catches it by jumping to where his feet would be
//   as he hangs (a little less than he can: he really catches it as his paws reach it); he slides
//   along it to the next column (down a sloping rope only; either way along a level one, as he can
//   catch it going either way); from it he drops, or hops off (less than a jump, then his double jump).
//   These places are kept as `col,row,h`: his feet's cell, hanging.
//   swing on a swinging rope (data/adventure/swings.js): caught as a rope is, he passes through every
//   cell its swing takes his feet to, and jumps off from any of them.
//   go through a crystal ray puzzle's door (data/adventure/rays.js) once he can claw every one of its
//   crystals and light its lock; until then it's shut. Its lifts carry him once he can light them: every way of
//   turning the crystals is tried (rayTrack.js playRays). Its glass never lets him through.
// Enemies and gunners don't block him: he can always knock them out or get past them.
import { MOVEMENT } from '../config/gameConfig.js';
import { TRAPS } from '../data/adventure/traps.js';
import { ERUPTION } from '../data/adventure/eruption.js';
import { TILE, moverCells, readAdventureMap } from './adventureMap.js';
import { guardianSolid } from './adventure/trapLogic.js';
import { wheelCells } from './adventure/wheels.js';
import { sidiHelpCells } from './adventure/sidiPlan.js';
import { drawbridgeCells } from './adventure/drawbridges.js';
import { poolAt, poolSurface, raftReach, swimsIn } from './adventure/pools.js';
import { SWIM_REACH } from '../data/adventure/swim.js';
import { HANG } from '../data/adventure/ropes.js';
import { hangCells, hopUpCells, ropeObstacles, ropeSpan, slideWay } from './adventure/ropes.js';
import { swingFeetCells, swingOf } from './adventure/swings.js';
import { minesFor, wallCells } from './adventure/geodeLogic.js';
import { playRays, rayClawable, rayDoorCells, rayGlassCells } from './adventure/rayTrack.js';
import { RAY_LIFT_WIDTH } from '../data/adventure/rays.js';
import { PAWS_FRAME, ROPE_GRIP } from '../data/adventure/heroes.js';
import { ADVENTURE_HERO } from '../data/adventure/index.js';

// How many cells across he can jump, with a double jump, for each number of cells up (or down, as
// negative). He really reaches about 6 up and 8 across at full speed; these leave a margin, so a
// player who isn't perfect still makes it.
export const JUMP_UP = 5;
export const JUMP_REACH = { 5: 2, 4: 3, 3: 4, 2: 5, 1: 5, 0: 6, '-1': 7, '-2': 7, '-3': 7 };
const reachAcross = (up) => JUMP_REACH[up] ?? (up < 0 ? 8 : 0);

// What the camera shows of the way ahead, in cells, when he stands at an edge and it peeks over (see
// LOOK in scenes/AdventureScene.js): this far ahead, this far below him, and this far above.
export const VIEW = { ahead: 11, below: 9, up: 4 };

// How far a bounce off a mushroom takes him: { up, across } in cells, from the mushroom's cell.
// `kind`: the bounce mushroom, or the angry mushroom (it bounces only while calm or warning, so a
// player times it, but the reach is the same). Worked out from its cap's height, its bounce and
// his second jump, then cut to SAFE_SHARE, as the jump limits are,
// so a player who isn't perfect still makes it. Across, he drifts a few cells as he rises.
const SAFE_SHARE = 0.8;
export const MUSHROOM_ACROSS = 3;
export const BOUNCE_KINDS = ['mushroom', 'angryMushroom'];
// Its cap's height over its feet (px): the angry mushroom's lowest while it bounces.
const capHeight = (r, kind) => (kind === 'mushroom' ? r.height * r.capTop : Math.min(...r.order.calm.map((f) => r.tops[f])) - r.cap.dip);
export function mushroomReach(world, kind = 'mushroom') {
  const mushroom = TRAPS[world]?.[kind];
  if (!mushroom) return null;
  const { GRAVITY, AIR_JUMP_VELOCITY } = MOVEMENT;
  const px = capHeight(mushroom, kind) + (mushroom.bounce ** 2 + AIR_JUMP_VELOCITY ** 2) / (2 * GRAVITY);
  return { up: Math.floor((px * SAFE_SHARE) / TILE), across: MUSHROOM_ACROSS };
}
// The same, off a flat crystal: it throws him from the floor, as it starts to come up.
export function flatCrystalReach() {
  const { GRAVITY, AIR_JUMP_VELOCITY } = MOVEMENT;
  const px = (ERUPTION.flat.throwUp ** 2 + AIR_JUMP_VELOCITY ** 2) / (2 * GRAVITY);
  return { up: Math.floor((px * SAFE_SHARE) / TILE), across: MUSHROOM_ACROSS };
}

const SOLID_OBJECTS = new Set(['box', 'stone', 'bonus']);
const PICKUPS = new Set(['coin', 'gem', 'heart', 'weapon', 'ammo-standard', 'ammo-explosive', 'ammo-laser', 'ammo-freeze', 'ammo-fire', 'key', 'chest', 'silver-key', 'silver-chest', 'checkpoint']);

// closed: cell rectangles ({ cols, rows }) to treat as solid, to check one path of a level on its own.
// bridgesUp: the drawbridges not lowered yet, to check their switches can be reached without them.
// stage: the water stage to check at (its pools' surfaces); left out, it's worked out from the levers
// he reaches, stage by stage. The result's `stage` is the one it ended at.
export function adventureRoutes(level, options = {}) {
  // Cracked walls: shut until he can get to a mine that breaks them, which may open the way to the next.
  let walls = level.crackedWalls ?? [];
  for (;;) {
    const result = rayRoutes(level, { ...options, closed: [...(options.closed ?? []), ...walls.map(wallCells)] });
    const still = walls.filter((wall) => !minesFor(level, wall).some(({ col, row }) => result.nearReached(col, row, 1)));
    if (still.length === walls.length) return result;
    walls = still;
  }
}

// The same, its cracked walls as they are.
function rayRoutes(level, options) {
  // Ray puzzles' doors: shut until he can claw all their crystals, which may open the way to the next.
  let shut = level.rays ?? [];
  const glass = shut.flatMap(rayGlassCells);
  const lifts = new Set(); // those he can get working
  for (;;) {
    const routes = (working) => waterRoutes(level, { ...options, lifts: [...working], closed: [...(options.closed ?? []), ...glass, ...shut.map(rayDoorCells)] });
    const result = routes(lifts);
    const before = lifts.size;
    const still = shut.filter((puzzle) => {
      const own = puzzle.lifts ?? [];
      const others = [...lifts].filter((lift) => !own.includes(lift));
      const claws = (i) => rayClawable(puzzle, (own.length ? routes(i === null ? others : [...others, own[i]]) : result).reached);
      const played = playRays(puzzle, level.map, claws);
      for (const i of played.lifts) lifts.add(own[i]);
      return !played.solved;
    });
    if (still.length === shut.length && lifts.size === before) return result;
    shut = still;
  }
}

// The same, its ray doors as they are, with the water rising as he pulls the levers.
function waterRoutes(level, options) {
  if (options.stage !== undefined || !level.levers?.length) return routesAt(level, options, options.stage ?? 0);
  // A lever once pulled stays pulled, though the risen water may cover where he stood to pull it
  // (Sidi's dam levers: the raft's deck at an earlier stage).
  let stage = 0;
  const pulled = new Set();
  for (;;) {
    const result = routesAt(level, options, stage);
    level.levers.forEach((lever, i) => { if (leverReached(level, result, lever, i)) pulled.add(i); });
    if (pulled.size <= stage) return result;
    stage = pulled.size;
  }
}

// Whether he gets lever i pulled: by reaching it, or, Sidi's (sidi: true), by reaching where she
// pulls it for him (her job's spot, the cells he stands in).
function leverReached(level, result, lever, i) {
  if (!lever.sidi) return result.nearReached(lever.col, lever.row, 1);
  const job = level.sidi?.jobs?.find((j) => j.pulls === i);
  const when = job?.auto?.when ?? job?.scene?.when;
  if (!when) return false;
  for (let c = when.cols[0]; c <= when.cols[1]; c++) for (let r = when.rows[0]; r <= when.rows[1]; r++) if (result.reached.has(`${c},${r}`)) return true;
  return false;
}

function routesAt(level, { closed = [], bridgesUp = false, lifts = [] }, stage) {
  const { rows, cols, tiles, ladders, objects } = readAdventureMap(level.map);
  const key = (c, r) => `${c},${r}`;
  const blocks = new Set(objects.filter((o) => SOLID_OBJECTS.has(o.type)).map((o) => key(o.col, o.row)));
  // A stone guardian's body is solid too (data/adventure/traps.js).
  for (const trap of (level.traps ?? []).filter((t) => t.kind === 'guardian' && TRAPS[level.world]?.guardian)) {
    const { left, right, top, bottom } = guardianSolid(trap, TRAPS[level.world].guardian);
    for (let c = Math.floor(left / TILE); c <= Math.floor((right - 1) / TILE); c++) {
      for (let r = Math.floor(top / TILE); r <= Math.floor((bottom - 1) / TILE); r++) blocks.add(key(c, r));
    }
  }
  // (Spikes on a roof don't stop him: he walks under them.)
  const spikes = new Set(objects.filter((o) => o.type === 'spike').map((o) => key(o.col, o.row)));
  const isClosed = (c, r) => closed.some(({ cols: [c0, c1], rows: [r0, r1] }) => c >= c0 && c <= c1 && r >= r0 && r <= r1);
  // Sidi's help (systems/adventure/sidiPlan.js): the trees she fells, and the ladders she drops.
  const help = sidiHelpCells(level, TILE);
  const ladderCells = new Set([...ladders, ...help.ladders].filter((l) => !isClosed(l.col, l.row)).map((l) => key(l.col, l.row)));
  const inside = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows;
  const isGround = (c, r) => inside(c, r) && level.map[r][c] === '#';
  // What he can't pass through: the ground and blocks. Islands and bridges he jumps up through.
  // Worked out once for every cell (a table), as the search asks it millions of times.
  const solidAt = (c, r) => isGround(c, r) || blocks.has(key(c, r)) || isClosed(c, r);
  const solidTable = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) solidTable[r * cols + c] = solidAt(c, r) ? 1 : 0;
  const solid = (c, r) => inside(c, r) && solidTable[r * cols + c] === 1;
  const logs = new Set([
    ...[...(level.movers ?? []), ...lifts.map((lift) => ({ width: RAY_LIFT_WIDTH, ...lift }))].flatMap((mover) => [...moverCells(mover)]),
    ...(level.wheels ?? []).flatMap((wheel) => [...wheelCells(wheel)]),
    ...help.floors.map(({ col, row }) => key(col, row)),
  ]);
  const leaves = new Set(objects.filter((o) => o.type === 'leaves' || o.type === 'cracked').map((o) => key(o.col, o.row)));
  // Drawbridges, once down, are bridges.
  // A bridge with no switch is always down.
  for (const bridge of (level.drawbridges ?? []).filter((b) => !bridgesUp || !b.switch)) for (const { col, row } of drawbridgeCells(bridge)) logs.add(key(col, row));
  // The giant's logs (data/adventure/giant.js): thrown across their gaps as he comes near, bridges.
  for (const { from, to, row } of level.giant?.bridges ?? []) for (let c = from; c <= to; c++) logs.add(key(c, row));
  // Each mushroom's cell, and how far its bounce takes him.
  const bounces = new Map((level.traps ?? []).filter((t) => BOUNCE_KINDS.includes(t.kind))
    .map((t) => [key(t.col, t.row), mushroomReach(level.world, t.kind)]));
  for (const { row, patches } of level.eruptions ?? []) for (const { col, kind } of patches) if (kind === 'flat') bounces.set(key(col, row), flatCrystalReach());
  // Pools' water, at this stage: he swims in a pool that says so; any other's costs a heart (water
  // he can't stand in or land in, as a gap's). A floating bridge (floats) rides its pool's surface:
  // he stands on it, a row over the surface, at this stage's height.
  const pools = level.pools ?? [];
  const deadly = (c, r) => { const pool = poolAt(pools, c, r, stage); return pool !== null && !swimsIn(pool); };
  // A raft (a float with rocks) carries him as far as it drifts at this stage (pools.js raftReach).
  for (const float of level.floats ?? []) {
    const surface = poolSurface(pools[float.pool], stage);
    // A steered raft on a rising pool (the Rising Shaft) carries him anywhere across its range, at
    // any height the water rises to.
    if (float.steer) {
      const top = level.shaft?.pool === float.pool ? level.shaft.top : surface;
      for (let c = float.range[0]; c <= float.range[1]; c++) for (let r = top; r <= surface; r++) logs.add(key(c, r));
      continue;
    }
    const { from, to } = float.rocks ? raftReach(float, surface, TILE) : float;
    for (let c = from; c <= to; c++) logs.add(key(c, surface));
  }
  const floor = (c, r) => inside(c, r) && (tiles[r][c] >= 0 || blocks.has(key(c, r)) || logs.has(key(c, r)) || leaves.has(key(c, r)));
  const standableAt = (c, r) => inside(c, r) && r > 0 && !solid(c, r) && !solid(c, r - 1) && !spikes.has(key(c, r)) && !deadly(c, r) && floor(c, r + 1);
  const standTable = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) standTable[r * cols + c] = standableAt(c, r) ? 1 : 0;
  const standable = (c, r) => inside(c, r) && standTable[r * cols + c] === 1;
  // Water he swims in, at this stage: a swimming pool's cell that isn't solid.
  // He's taller than a cell (about 1.4), so in the water, as on land, he needs the cell above clear.
  const swimmable = (c, r) => inside(c, r) && !solid(c, r) && !solid(c, r - 1) && swimsIn(poolAt(pools, c, r, stage));
  const atSurface = (c, r) => swimmable(c, r) && r === poolSurface(poolAt(pools, c, r, stage), stage);
  // Ropes: where his feet are as he hangs, in each column along each rope, with room for him (as on
  // land, the cell over his feet clear too). `ropeNext` links each to the next column's on its rope,
  // the way he slides.
  const hangDepth = (PAWS_FRAME.feet - ROPE_GRIP) * ADVENTURE_HERO.scale;
  const hangAt = new Set();
  const ropeNext = new Map();
  for (const rope of level.ropes ?? []) {
    const span = ropeSpan(rope, level.world);
    const way = slideWay(span, 0, 0, HANG.slide); // 0: a level rope, slid either way
    const cells = hangCells(span, { inset: HANG.endInset, hangDepth, obstacles: ropeObstacles(rope) }) // none where it's broken
      .filter(({ col, row }) => inside(col, row) && !solid(col, row) && !solid(col, row - 1));
    cells.forEach(({ col, row }, i) => {
      hangAt.add(key(col, row));
      const links = [cells[i - 1], cells[i + 1]].filter((n) => n && Math.abs(n.col - col) === 1 && (way === 0 || n.col - col === way)).map((n) => key(n.col, n.row));
      ropeNext.set(key(col, row), [...(ropeNext.get(key(col, row)) ?? []), ...links]);
    });
  }
  // Swinging ropes (systems/adventure/swings.js): the cells his feet pass through as he swings, each
  // linked to all the others: he swings through them all. A hop off one is reckoned as a zip line's
  // (less than his real jump off, which the rope's speed carries further).
  for (const def of level.swings ?? []) {
    const cells = swingFeetCells(swingOf(def, TILE), TILE).filter(({ col, row }) => inside(col, row) && !solid(col, row) && !solid(col, row - 1));
    const keys = cells.map(({ col, row }) => key(col, row));
    for (const k of keys) {
      hangAt.add(k);
      ropeNext.set(k, [...(ropeNext.get(k) ?? []), ...keys.filter((other) => other !== k)]);
    }
  }
  const hanging = (c, r) => hangAt.has(key(c, r));
  // Hopping off a rope: up to hopUp cells up, and across as far as a jump that much higher would go.
  const hopUp = hopUpCells(HANG.hopShare);
  const hopAcross = (up) => reachAcross(up + JUMP_UP - hopUp);

  // Where he lands, falling from this cell: the first cell down with a floor, or null if he falls out.
  const landing = (c, r) => {
    for (let y = r; y < rows; y++) {
      if (solid(c, y) || spikes.has(key(c, y)) || deadly(c, y)) return null;
      if (standable(c, y) || swimmable(c, y)) return key(c, y);
    }
    return null;
  };
  // Whether a jump's straight line between two places runs into ground, checked at his middle.
  const clearLine = (c1, r1, c2, r2) => {
    const steps = Math.max(Math.abs(c2 - c1), Math.abs(r2 - r1)) * 2;
    for (let i = 1; i < steps; i++) {
      const c = Math.round(c1 + ((c2 - c1) * i) / steps);
      const r = Math.round(r1 + ((r2 - r1) * i) / steps);
      if (solid(c, r) || solid(c, r - 1)) return false;
    }
    return true;
  };

  const start = objects.find((o) => o.type === 'start');
  const startCell = landing(start.col, start.row) ?? key(start.col, start.row);
  const reached = new Set([startCell]);
  const queue = [startCell];
  const visit = (k) => {
    if (k && !reached.has(k)) { reached.add(k); queue.push(k); }
  };
  // Doors (systems/adventure/areas.js): stepping onto one's cells takes him to its other end.
  const doorTo = new Map();
  for (const { at, to } of level.doors ?? []) {
    for (let c = at.cols[0]; c <= at.cols[1]; c++) doorTo.set(key(c, at.row), landing(to.col, to.row) ?? key(to.col, to.row));
  }
  for (let next = 0; next < queue.length; next++) { // a queue read in order, never shortened
    const [c, r, onRope] = queue[next].split(',').map((v) => (v === 'h' ? true : Number(v)));
    if (onRope !== true && doorTo.has(key(c, r))) visit(doorTo.get(key(c, r)));
    // Hanging from a rope: along it, down off it, or a hop off it onto somewhere to stand or another rope.
    if (onRope === true) {
      for (const along of ropeNext.get(key(c, r)) ?? []) visit(`${along},h`);
      visit(landing(c, r));
      for (let up = hopUp; up >= -12; up--) {
        const across = hopAcross(up);
        for (let dc = -across; dc <= across; dc++) {
          const c2 = c + dc, r2 = r - up;
          if (!(dc || up) || !clearLine(c, r - 1, c2, r2 - 1)) continue;
          if (standable(c2, r2)) visit(key(c2, r2));
          if (hanging(c2, r2)) visit(`${key(c2, r2)},h`);
        }
      }
      continue;
    }
    const onLadder = ladderCells.has(key(c, r)) || ladderCells.has(key(c, r + 1));
    // In the water: to any water cell next to him, out onto a bank beside him, and from the
    // surface a leap out.
    if (swimmable(c, r)) {
      for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (swimmable(c + dc, r + dr) || standable(c + dc, r + dr)) visit(key(c + dc, r + dr));
      }
      if (atSurface(c, r)) {
        for (let up = 0; up <= SWIM_REACH.up; up++) {
          for (let dc = -SWIM_REACH.across; dc <= SWIM_REACH.across; dc++) {
            const c2 = c + dc, r2 = r - up;
            if (standable(c2, r2) && !swimmable(c2, r2) && clearLine(c, r - 1, c2, r2 - 1)) visit(key(c2, r2));
          }
        }
      }
    }
    if (standable(c, r)) {
      for (const dc of [-1, 1]) {
        if (standable(c + dc, r)) visit(key(c + dc, r));
        else if (!solid(c + dc, r) && !solid(c + dc, r - 1)) visit(landing(c + dc, r));
      }
      // Crumbling leaves or cracked floor under him give way, and he falls through. (In the adventure,
      // Down never drops him through an island: it slides, or climbs down a ladder he stands on.)
      if (leaves.has(key(c, r + 1))) visit(landing(c, r + 1));
      // Underwater he swims, not jumps: a floor in a pool gives no jump.
      if (!swimmable(c, r)) {
        for (let up = JUMP_UP; up >= -12; up--) {
          const across = reachAcross(up);
          for (let dc = -across; dc <= across; dc++) {
            const c2 = c + dc, r2 = r - up;
            if (!(dc || up) || solid(c, r - 2) || !clearLine(c, r - 1, c2, r2 - 1)) continue;
            if (standable(c2, r2)) visit(key(c2, r2));
            if (hanging(c2, r2)) visit(`${key(c2, r2)},h`); // a jump up to a rope: he catches it
          }
        }
      }
      // On a mushroom, he's thrown up high, and can land anywhere within its reach.
      const bounce = bounces.get(key(c, r));
      if (bounce) {
        for (let up = 1; up <= bounce.up; up++) {
          for (let dc = -bounce.across; dc <= bounce.across; dc++) {
            const c2 = c + dc, r2 = r - up;
            if (standable(c2, r2) && clearLine(c, r - 1, c2, r2 - 1)) visit(key(c2, r2));
          }
        }
      }
    }
    // Ladders: up and down the column, stepping off onto the island at the top or the floor below.
    if (onLadder) {
      for (const dr of [-1, 1]) {
        const r2 = r + dr;
        if (ladderCells.has(key(c, r2)) || ladderCells.has(key(c, r2 + 1))) visit(key(c, r2));
      }
      if (standable(c, r)) visit(key(c, r));
    }
    if (ladderCells.has(key(c, r))) visit(landing(c, r - 1));
  }

  // A pickup counts as reached if it's within a jump of somewhere he can stand, with no ground in
  // the way: he jumps through it. `up` limits how far above his feet it can be.
  const nearReached = (col, row, up = JUMP_UP + 1) => {
    if (swimmable(col, row) && reached.has(key(col, row))) return true; // underwater: he swims to it
    for (const cell of reached) {
      const [c, r] = cell.split(',').map(Number);
      const above = r - row; // how far above his feet it is
      // From a rope: a hop's reach, or anything he passes as he hangs.
      if (cell.endsWith(',h')) {
        if (above >= -1 && above <= Math.min(up, hopUp + 1) && Math.abs(col - c) <= hopAcross(Math.max(0, above - 1)) && clearLine(c, r - 1, col, row)) return true;
        continue;
      }
      if (above < -1 || above > up || !standable(c, r)) continue;
      if (Math.abs(col - c) <= reachAcross(Math.max(0, above - 1)) && clearLine(c, r - 1, col, row)) return true;
    }
    return false;
  };
  const portal = objects.find((o) => o.type === 'portal');
  const unreachable = objects.filter((o) => PICKUPS.has(o.type) && !nearReached(o.col, o.row))
    .concat(objects.filter((o) => o.type === 'bonus' && !nearReached(o.col, o.row + 1, 3)));
  // Blind edges: the edge of somewhere he can stand where, looking the way he'd step off, there's
  // nowhere to land that the camera shows (see VIEW). A level shouldn't have any: a jump down
  // should never be a leap of faith.
  const blindEdges = [];
  // Only the edges of ground, islands and leaves count: he gets onto a block's top on purpose, and
  // jumps off a moving log on purpose, onto where it's taking him.
  for (const cell of reached) {
    if (cell.endsWith(',h')) continue; // hanging from a rope, not standing
    const [c, r] = cell.split(',').map(Number);
    if (!standable(c, r) || blocks.has(key(c, r + 1)) || logs.has(key(c, r + 1))) continue;
    for (const dir of [-1, 1]) {
      const next = c + dir;
      if (next < 0 || next >= cols || standable(next, r) || solid(next, r) || solid(next, r - 1)) continue;
      let seen = false;
      for (let across = 1; across <= VIEW.ahead && !seen; across++) {
        for (let down = -VIEW.up; down <= VIEW.below && !seen; down++) {
          const target = key(c + dir * across, r + down);
          if (target !== cell && reached.has(target) && (standable(c + dir * across, r + down) || swimmable(c + dir * across, r + down))) seen = true;
          if (reached.has(`${target},h`)) seen = true; // a rope ahead: he sees where he's going
        }
      }
      if (!seen) blindEdges.push({ col: c, row: r, dir });
    }
  }
  return { reached, portal: portal ? nearReached(portal.col, portal.row, 1) : false, unreachable, blindEdges, stage, nearReached };
}
