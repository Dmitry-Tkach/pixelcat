import { RAY, RAY_AIMS, RAY_BLOCK, RAY_DOOR, RAY_LIFT, RAY_LIFT_WIDTH, RAY_LOOK } from '../../data/adventure/rays.js';

// The crystal ray puzzle's rules (data/adventure/rays.js): where the light goes, what a hit does, and
// what's wrong with a level's puzzles. Plain code, no Phaser, so tests can check it; the game shows it with
// systems/adventure/AdventureRays.js.

// The map's letters that stop a ray: the ground, islands, bridges, trapdoors, cracked floor and blocks.
const STOPS = new Set(['#', '=', '-', 'Y', 'Z', 'B', 'X', '?']);
export const stopsRay = (map) => (c, r) => STOPS.has(map[r]?.[c]);

const doorHas = (door, c, r) => c >= door.cols[0] && c <= door.cols[1] && r >= door.rows[0] && r <= door.rows[1];
const middle = ({ col, row }) => ({ x: col + 0.5, y: row + 0.5 });

/**
 * Where the light goes: from the lamp, straight on, turned by each crystal it meets to that crystal's
 * aim, until something stops it. at: each crystal's place in its aims, or null while it's turning, which
 * stops the light in it. solid(c, r): whether a cell stops it (the closed door does by itself).
 * Gives { points: [{ x, y, crystal? }], end }: the corners of its track, in cells, with the crystal
 * (by number) at each; end: 'lock', 'lift' (in the socket of lift number `lift`), 'crystal' (turning, or lit
 * already: a loop) or 'wall'.
 */
export function traceRay({ lamp, crystals, lock, door, lifts = [] }, at, solid, { cols, rows }) {
  const points = [middle(lamp)];
  const lit = new Set();
  let { col, row } = lamp;
  let aim = RAY_AIMS[lamp.aim];
  for (;;) {
    const c = col + aim.dc, r = row + aim.dr;
    // Stopped at the edge between the last empty cell and what's in the way.
    if (c < 0 || r < 0 || c >= cols || r >= rows || solid(c, r) || doorHas(door, c, r)) {
      points.push({ x: col + 0.5 + aim.dc / 2, y: row + 0.5 + aim.dr / 2 });
      return { points, end: 'wall' };
    }
    [col, row] = [c, r];
    if (col === lock.col && row === lock.row) {
      points.push(middle(lock));
      return { points, end: 'lock' };
    }
    const lift = lifts.findIndex(({ socket }) => socket.col === col && socket.row === row);
    if (lift >= 0) {
      points.push(middle(lifts[lift].socket));
      return { points, end: 'lift', lift };
    }
    const i = crystals.findIndex((k) => k.col === col && k.row === row);
    if (i < 0) continue;
    points.push({ ...middle(crystals[i]), crystal: i });
    if (at[i] === null || lit.has(i)) return { points, end: 'crystal' };
    lit.add(i);
    aim = RAY_AIMS[crystals[i].aims[at[i]]];
  }
}

const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// How long a track is (in cells) up to its point number `to`.
export function trackLength(points, to = points.length - 1) {
  let length = 0;
  for (let i = 1; i <= to; i++) length += distance(points[i - 1], points[i]);
  return length;
}

// How much of two tracks is the same, from the lamp (in cells): the light there needn't run again.
export function sharedLength(a, b) {
  let i = 0;
  while (i + 1 < a.length && i + 1 < b.length && a[i + 1].x === b[i + 1].x && a[i + 1].y === b[i + 1].y) i += 1;
  return trackLength(a, i);
}

// One puzzle as it's played: the crystals' aims, the light running along its track, and whether it's
// solved. Once solved, it stays solved, and its crystals no longer turn.
export class RayPuzzle {
  constructor(def, map, tile) {
    this.def = def;
    this.tile = tile;
    this.size = { cols: map[0].length, rows: map.length };
    this.solid = stopsRay(map);
    this.crystals = def.crystals.map(({ start = 0 }) => ({ at: start, turnMs: 0, quietMs: 0 }));
    this.solved = false;
    this.shown = 0; // how far along its track the light has run (px)
    this.lit = new Set(); // the crystals it has reached
    this.powered = null; // the lift its light works now, by number
    this.track = this.trace();
  }

  trace() {
    return traceRay(this.def, this.crystals.map((k) => (k.turnMs > 0 ? null : k.at)), this.solid, this.size);
  }

  // The track has changed: the light stays where it's the same as it was, and runs on from there.
  retrace() {
    const before = this.track;
    this.track = this.trace();
    this.powered = null;
    this.shown = Math.min(this.shown, sharedLength(before.points, this.track.points) * this.tile);
    this.lit = this.reached();
  }

  /** A hit on crystal i: it turns to its next aim. round: a round, not a claw (RAY.quietMs). Whether it turned. */
  hit(i, { round = false } = {}) {
    const crystal = this.crystals[i];
    const busy = this.solved || crystal.turnMs > 0 || (round && crystal.quietMs > 0);
    if (round) crystal.quietMs = RAY.quietMs;
    if (busy) return false;
    crystal.at = (crystal.at + 1) % this.def.crystals[i].aims.length;
    crystal.turnMs = RAY.turnMs;
    this.retrace();
    return true;
  }

  /** Each frame. Gives what happened: { lit: [the crystals just reached], solved: whether just solved }. */
  update(ms) {
    let turned = false;
    for (const crystal of this.crystals) {
      crystal.quietMs = Math.max(0, crystal.quietMs - ms);
      if (crystal.turnMs === 0) continue;
      crystal.turnMs = Math.max(0, crystal.turnMs - ms);
      if (crystal.turnMs === 0) turned = true;
    }
    if (turned) this.retrace();
    const length = trackLength(this.track.points) * this.tile;
    this.shown = Math.min(length, this.shown + (RAY.speed * ms) / 1000);
    const before = this.lit;
    this.lit = this.reached();
    this.powered = this.track.end === 'lift' && this.shown >= length ? this.track.lift : null;
    const solved = !this.solved && this.track.end === 'lock' && this.shown >= length;
    if (solved) this.solved = true;
    return { lit: [...this.lit].filter((i) => !before.has(i)), solved };
  }

  // The crystals the light has run as far as.
  reached() {
    const lit = new Set();
    this.track.points.forEach(({ crystal }, p) => {
      if (crystal !== undefined && trackLength(this.track.points, p) * this.tile <= this.shown + 0.01) lit.add(crystal);
    });
    return lit;
  }

  /** The lit part of the track, as straight pieces in px: [{ x, y, length, angle }], from the lamp on. */
  pieces() {
    const { points } = this.track;
    const pieces = [];
    let left = this.shown;
    for (let i = 1; i < points.length && left > 0; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const length = Math.min(left, distance(a, b) * this.tile);
      pieces.push({ x: a.x * this.tile, y: a.y * this.tile, length, angle: Math.atan2(b.y - a.y, b.x - a.x) });
      left -= length;
    }
    return pieces;
  }
}

/** Every way to aim the crystals that solves a puzzle, each as a list of places in their aims. */
export function raySolutions(def, map) {
  const size = { cols: map[0].length, rows: map.length };
  const solid = stopsRay(map);
  const ways = def.crystals.reduce((lists, { aims }) => lists.flatMap((list) => aims.map((_, i) => [...list, i])), [[]]);
  return ways.filter((at) => traceRay(def, at, solid, size).end === 'lock');
}

// A lift: where it's going (0 its floor, 1 its top), and how long until it may set off.
export const newLift = () => ({ to: 0, waitMs: 0 });
/** A lift's next moment. lit: its light is on; ridden: he's on it. Changes it, and gives whether it moves now. */
export function stepLift(lift, { lit, ridden }, ms) {
  const to = lit && ridden ? 1 : 0;
  if (to !== lift.to) {
    lift.to = to;
    lift.waitMs = to ? RAY_LIFT.boardMs : RAY_LIFT.backMs;
  }
  lift.waitMs = Math.max(0, lift.waitMs - ms);
  return lift.waitMs === 0;
}

/**
 * Plays a puzzle every way it can be played, turn by turn, to see what can happen in it.
 * claws(lift): the crystals (a Set of numbers) he can claw with no lift (null), or with lift number `lift` working.
 * From the floor he claws what's in reach there, or, while a lift's lit, rides it up; up there he claws what
 * only that lift takes him to, lit or not, and drops back down to the floor.
 * Gives { solved: whether it can be solved, steps: the shortest way, as [{ hit: crystal } | { ride: lift }],
 * lifts: the lifts he can get working, stuck: whether he can get somewhere it can't be solved from }.
 */
export function playRays(def, map, claws) {
  const size = { cols: map[0].length, rows: map.length };
  const solid = stopsRay(map);
  const onFloor = claws(null);
  const upThere = (def.lifts ?? []).map((_, i) => [...claws(i)].filter((k) => !onFloor.has(k)));
  const name = ({ at, on }) => `${at.join()}|${on}`;
  const first = { at: def.crystals.map(({ start = 0 }) => start), on: null, steps: [] };
  const seen = new Map([[name(first), first]]);
  const from = new Map(); // each place's own ways in, to walk back from the solved ones
  const queue = [first], solved = [], lifts = new Set();
  for (let q = 0; q < queue.length; q++) {
    const state = queue[q];
    const { end, lift } = traceRay(def, state.at, solid, size);
    if (end === 'lock') { solved.push(state); continue; }
    if (end === 'lift') lifts.add(lift);
    const next = [...(state.on === null ? onFloor : upThere[state.on])].map((hit) => ({
      at: state.at.map((a, i) => (i === hit ? (a + 1) % def.crystals[i].aims.length : a)), on: state.on, step: { hit },
    }));
    if (state.on === null && end === 'lift') next.push({ at: state.at, on: lift, step: { ride: lift } });
    if (state.on !== null) next.push({ at: state.at, on: null });
    for (const { at, on, step } of next) {
      const key = name({ at, on });
      from.set(key, [...(from.get(key) ?? []), state]);
      if (seen.has(key)) continue;
      const made = { at, on, steps: step ? [...state.steps, step] : state.steps };
      seen.set(key, made);
      queue.push(made);
    }
  }
  const good = new Set(solved.map(name));
  const back = [...solved];
  while (back.length) for (const state of from.get(name(back.pop())) ?? []) if (!good.has(name(state))) { good.add(name(state)); back.push(state); }
  return { solved: solved.length > 0, steps: solved[0]?.steps ?? null, lifts, stuck: good.size < seen.size };
}

/** The cells a puzzle's glass fills, as the route checker's `closed` wants them. */
export const rayGlassCells = ({ glass = [] }) => glass;

/** The cells a puzzle's closed door fills, as the route checker's `closed` wants them. */
export const rayDoorCells = ({ door }) => ({ cols: door.cols, rows: door.rows });

/** The crystals of a puzzle (by number) he can claw, from the cells he can stand in (`col,row` strings). */
export function rayClawable({ crystals }, reached) {
  return new Set(crystals.flatMap(({ col, row }, i) => ([-1, 0, 1].some((dc) => reached.has(`${col + dc},${row + RAY_LOOK.standUnder - 1}`)) ? [i] : [])));
}

/** Whether a cell is where a puzzle's lamp, crystal or lock stands (or beside it), or one of its doors: nothing grows there. */
export function byRayThings(rays, col, row) {
  return rays.some(({ lamp, crystals, lock, door, entry, lifts = [] }) => doorHas(door, col, row) || (entry && doorHas(entry, col, row))
    || lifts.some((lift) => row === lift.row && col >= lift.col && col < lift.col + (lift.width ?? RAY_LIFT_WIDTH))
    || [lamp, lock, ...crystals, ...lifts.map((lift) => lift.socket)].some((k) => Math.abs(k.col - col) <= 1 && k.row + RAY_LOOK.standUnder - 1 === row));
}

/** What's wrong with a level's ray puzzles, as messages. */
export function rayProblems(level) {
  const errors = [];
  const { map } = level;
  const solid = stopsRay(map);
  const empty = (c, r) => map[r]?.[c] === '.';
  (level.rays ?? []).forEach((def, n) => {
    const name = `ray puzzle ${n + 1}`;
    const before = errors.length;
    const standing = [['lamp', def.lamp], ['lock', def.lock], ...def.crystals.map((k, i) => [`crystal ${i + 1}`, k]), ...(def.lifts ?? []).map((k, i) => [`lift ${i + 1}'s socket`, k.socket])];
    for (const [what, { col, row }] of standing) {
      if (!empty(col, row)) errors.push(`${name}'s ${what} must be in an empty cell`);
      if (!solid(col, row + RAY_LOOK.standUnder) || solid(col, row + 1)) errors.push(`${name}'s ${what} must have its floor ${RAY_LOOK.standUnder} rows under it`);
    }
    if (!RAY_AIMS[def.lamp.aim]) errors.push(`${name}'s lamp has an unknown aim, ${def.lamp.aim}`);
    def.crystals.forEach(({ aims, start = 0 }, i) => {
      for (const aim of aims.filter((a) => !RAY_AIMS[a])) errors.push(`${name}'s crystal ${i + 1} has an unknown aim, ${aim}`);
      if (aims.length < 2) errors.push(`${name}'s crystal ${i + 1} needs at least two aims to turn between`);
      if (!(start in aims)) errors.push(`${name}'s crystal ${i + 1} starts at an aim it doesn't have`);
    });
    const { cols: [left, right], rows: [top, bottom] } = def.door;
    if (right - left + 1 !== RAY_DOOR.cols || bottom - top + 1 !== RAY_DOOR.rows) errors.push(`${name}'s door must be ${RAY_DOOR.cols} cells wide and ${RAY_DOOR.rows} high, as its picture is`);
    for (let c = left; c <= right; c++) {
      for (let r = top; r <= bottom; r++) if (!empty(c, r) && map[r]?.[c] !== 'E') errors.push(`${name}'s door must be in empty cells`); // the level may end in it (E)
      if (map[top - 1]?.[c] !== '#') errors.push(`${name}'s door needs ground over it, so there's no way round`);
    }
    const hidden = (c, r) => (level.hiddenTiles ?? []).some(({ cols, row }) => row === r && c >= cols[0] && c <= cols[1]);
    for (const { col, row } of def.blocks ?? []) {
      for (let c = col; c < col + RAY_BLOCK.cols; c++) {
        for (let r = row; r < row + RAY_BLOCK.rows; r++) if (map[r]?.[c] !== '#' || !hidden(c, r)) errors.push(`${name}'s block at ${col}, ${row} must be on hidden ground`);
      }
    }
    (def.lifts ?? []).forEach(({ col, row, width = RAY_LIFT_WIDTH, up }, i) => {
      if (width !== RAY_LIFT_WIDTH) errors.push(`${name}'s lift ${i + 1} must be ${RAY_LIFT_WIDTH} cells wide, as its picture is`);
      for (let c = col; c < col + width; c++) for (let r = row - up - 2; r <= row; r++) if (solid(c, r) || map[r]?.[c] === undefined) errors.push(`${name}'s lift ${i + 1} runs into something at ${c}, ${r}`);
    });
    for (const { cols, rows } of def.glass ?? []) for (let c = cols[0]; c <= cols[1]; c++) for (let r = rows[0]; r <= rows[1]; r++) if (!empty(c, r)) errors.push(`${name}'s glass must be in empty cells`);
    if (errors.length > before) return;
    const solutions = raySolutions(def, map);
    if (!solutions.length) errors.push(`${name} can't be solved`);
    if (solutions.some((at) => at.every((a, i) => a === (def.crystals[i].start ?? 0)))) errors.push(`${name} is solved from the start`);
  });
  return errors;
}
