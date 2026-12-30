import { RAY, RAY_AIMS, RAY_BLOCK, RAY_DOOR, RAY_LIFT, RAY_LIFT_WIDTH, RAY_LOOK, RAY_MIRROR } from '../../data/adventure/rays.js';

// The crystal ray puzzle's rules (data/adventure/rays.js): where the light goes, what a hit does, and
// what's wrong with a level's puzzles. Plain code, no Phaser, so tests can check it; the game shows it with
// systems/adventure/AdventureRays.js.

// The map's letters that stop a ray: the ground, islands, bridges, trapdoors, cracked floor and blocks.
const STOPS = new Set(['#', '=', '-', 'Y', 'Z', 'B', 'X', '?']);
export const stopsRay = (map) => (c, r) => STOPS.has(map[r]?.[c]);

// Whether a dark mirror stands in a cell, one of those still whole (their numbers; all, if left out).
const mirrorHas = ({ col, row }, c, r) => c >= col && c < col + RAY_MIRROR.cols && r <= row && r > row - RAY_MIRROR.rows;
export const withMirrors = (solid, { mirrors = [] }, whole = mirrors.keys()) => {
  const standing = [...whole].map((i) => mirrors[i]);
  return standing.length ? (c, r) => solid(c, r) || standing.some((mirror) => mirrorHas(mirror, c, r)) : solid;
};
const doorHas = (door, c, r) => c >= door.cols[0] && c <= door.cols[1] && r >= door.rows[0] && r <= door.rows[1];
const middle = ({ col, row }) => ({ x: col + 0.5, y: row + 0.5 });

/** A puzzle's locks: its door opens once light is in all of them at the same time. */
export const rayLocks = ({ lock, locks = [lock] }) => locks;

// The eight ways, turning round: a split crystal's two tips are each one step to a side of the way it points.
const ROUND = ['right', 'downRight', 'down', 'downLeft', 'left', 'upLeft', 'up', 'upRight'];
/** The ways light leaves a crystal (of a puzzle's `crystals`) that points `aim`: one, or a split crystal's two. */
export function crystalWays({ split = false }, aim) {
  if (!split) return [aim];
  const i = ROUND.indexOf(aim);
  return [ROUND[(i + 7) % 8], ROUND[(i + 1) % 8]];
}

/**
 * Where the light goes: from the lamp, straight on, turned by each crystal it meets to that crystal's aim (or cut in
 * two by a split one), until something stops it. at: each crystal's place in its aims, or null while it's
 * turning, which stops the light in it. solid(c, r): whether a cell stops it (the closed door does by itself).
 * Gives its straight parts, each after the one it comes from: [{ a, b, from, crystal?, job? }]: a and b its ends, in
 * cells ({ x, y }); from: the number of the part it goes on from (-1: the lamp); crystal: the crystal it ends at, by
 * number (it goes no further from one that's turning, or lit already: a loop); job: what it ends in and works,
 * { kind: 'lock', 'lift' or 'hatch', i }: that lock, or that lift's socket or its hatch's.
 */
export function traceLight(def, at, solid, { cols, rows }) {
  const { lamp, crystals, door, lifts = [] } = def;
  const is = (place, c, r) => place && place.col === c && place.row === r;
  const jobAt = (c, r) => {
    for (const [kind, places] of [['lock', rayLocks(def)], ['lift', lifts.map((l) => l.socket)], ['hatch', lifts.map((l) => l.hatch?.socket)]]) {
      const i = places.findIndex((place) => is(place, c, r));
      if (i >= 0) return { kind, i };
    }
    return null;
  };
  const parts = [];
  const lit = new Set();
  const queue = [{ col: lamp.col, row: lamp.row, way: lamp.aim, from: -1 }];
  for (let q = 0; q < queue.length; q++) {
    let { col, row } = queue[q];
    const { way, from } = queue[q];
    const { dc, dr } = RAY_AIMS[way];
    const a = middle({ col, row });
    for (;;) {
      const c = col + dc, r = row + dr;
      // Stopped at the edge between the last empty cell and what's in the way.
      if (c < 0 || r < 0 || c >= cols || r >= rows || solid(c, r) || doorHas(door, c, r)) {
        parts.push({ a, b: { x: col + 0.5 + dc / 2, y: row + 0.5 + dr / 2 }, from });
        break;
      }
      [col, row] = [c, r];
      const job = jobAt(c, r);
      if (job) { parts.push({ a, b: middle({ col, row }), from, job }); break; }
      const i = crystals.findIndex((k) => is(k, c, r));
      if (i < 0) continue;
      parts.push({ a, b: middle({ col, row }), from, crystal: i });
      if (at[i] !== null && !lit.has(i)) {
        lit.add(i);
        for (const next of crystalWays(crystals[i], crystals[i].aims[at[i]])) queue.push({ col, row, way: next, from: parts.length - 1 });
      }
      break;
    }
  }
  return parts;
}

// What light works: { lock, lift, hatch }, each the Set of those lit, by number. reached(n): whether it has run to
// the end of part n (all of them, if left out).
export function litJobs(parts, reached = () => true) {
  const lit = { lock: new Set(), lift: new Set(), hatch: new Set() };
  parts.forEach(({ job }, n) => { if (job && reached(n)) lit[job.kind].add(job.i); });
  return lit;
}
const allLocked = (def, lit) => lit.lock.size === rayLocks(def).length;

const lengthOf = ({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y);
// A part of the light is the same one as before if it starts at the same place and goes the same way.
const sameAs = ({ a, b }) => `${a.x},${a.y}|${Math.sign(b.x - a.x)},${Math.sign(b.y - a.y)}`;

// One puzzle as it's played: the crystals' aims, the light running along its track, and whether it's
// solved. Once solved, it stays solved, and its crystals no longer turn.
export class RayPuzzle {
  constructor(def, map, tile) {
    this.def = def;
    this.tile = tile;
    this.size = { cols: map[0].length, rows: map.length };
    this.rock = stopsRay(map);
    this.whole = new Set((def.mirrors ?? []).keys()); // the dark mirrors still whole
    this.solid = withMirrors(this.rock, def, this.whole);
    this.crystals = def.crystals.map(({ start = 0 }) => ({ at: start, turnMs: 0, quietMs: 0 }));
    this.solved = false;
    this.moved = 0; // goes up each time the light has changed, for drawing it only then
    this.parts = this.trace();
    this.run = this.parts.map(() => 0); // how far the light has run along each part (cells)
    this.reach();
  }

  trace() {
    return traceLight(this.def, this.crystals.map((k) => (k.turnMs > 0 ? null : k.at)), this.solid, this.size);
  }

  // The track has changed: the light stays where it's the same as it was, and runs on from there.
  retrace() {
    const before = new Map(this.parts.map((part, n) => [sameAs(part), this.run[n]]));
    this.parts = this.trace();
    this.run = [];
    for (const [n, part] of this.parts.entries()) {
      this.run[n] = part.from < 0 || this.full(part.from) ? Math.min(before.get(sameAs(part)) ?? 0, lengthOf(part)) : 0;
    }
    this.moved += 1;
    this.reach();
  }

  /** A dark mirror breaks: the light goes on through it. */
  breakMirror(i) {
    this.whole.delete(i);
    this.solid = withMirrors(this.rock, this.def, this.whole);
    this.retrace();
  }

  // Whether the light has run to the end of part n.
  full(n) {
    return this.run[n] >= lengthOf(this.parts[n]) - 1e-6;
  }

  // What the light has run as far as: the crystals (lit), what it works (working), and the
  // lifts that take him up (lifting).
  reach() {
    this.lit = new Set(this.parts.flatMap(({ crystal }, n) => (crystal !== undefined && this.full(n) ? [crystal] : [])));
    this.working = litJobs(this.parts, (n) => this.full(n));
    this.lifting = new Set(liftsWorking(this.def, this.working));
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
    // The light runs on along every part at once; what's left of this step at a part's end goes on into the next.
    const step = (RAY.speed * ms) / 1000 / this.tile;
    const over = [];
    let moved = false;
    this.parts.forEach((part, n) => {
      const own = part.from < 0 ? step : over[part.from], left = lengthOf(part) - this.run[n];
      const goes = Math.min(own, left);
      if (goes > 0) { this.run[n] += goes; moved = true; }
      over[n] = this.full(n) ? own - goes : 0;
    });
    if (moved) this.moved += 1;
    const before = this.lit;
    this.reach();
    const solved = !this.solved && allLocked(this.def, this.working);
    if (solved) this.solved = true;
    return { lit: [...this.lit].filter((i) => !before.has(i)), solved };
  }

  /** The lit part of the track, as straight pieces in px: [{ x, y, length, angle, tip }]. tip: the light ends there. */
  pieces() {
    const goesOn = new Set(this.parts.flatMap(({ from }, n) => (this.run[n] > 0 ? [from] : [])));
    return this.parts.flatMap(({ a, b }, n) => (this.run[n] > 0 ? [{
      x: a.x * this.tile, y: a.y * this.tile, length: this.run[n] * this.tile, angle: Math.atan2(b.y - a.y, b.x - a.x), tip: !goesOn.has(n),
    }] : []));
  }
}

/**
 * Every way to aim the crystals that solves a puzzle, each as a list of places in their aims. whole: the dark mirrors
 * not broken yet, by number; none, if left out.
 */
export function raySolutions(def, map, whole = []) {
  const size = { cols: map[0].length, rows: map.length };
  const solid = withMirrors(stopsRay(map), def, whole);
  const ways = def.crystals.reduce((lists, { aims }) => lists.flatMap((list) => aims.map((_, i) => [...list, i])), [[]]);
  return ways.filter((at) => allLocked(def, litJobs(traceLight(def, at, solid, size))));
}

// The lifts that take him up in a light (litJobs): lit, and with their hatch, if they have one, open.
const liftsWorking = ({ lifts = [] }, lit) => lifts.flatMap(({ hatch }, i) => (lit.lift.has(i) && (!hatch || lit.hatch.has(i)) ? [i] : []));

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
 * Plays a puzzle every way it can be played, turn by turn, to see what can happen in it, its dark mirrors broken.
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
    const lit = litJobs(traceLight(def, state.at, solid, size));
    if (allLocked(def, lit)) { solved.push(state); continue; }
    const working = liftsWorking(def, lit);
    for (const lift of working) lifts.add(lift);
    const next = [...(state.on === null ? onFloor : upThere[state.on])].map((hit) => ({
      at: state.at.map((a, i) => (i === hit ? (a + 1) % def.crystals[i].aims.length : a)), on: state.on, step: { hit },
    }));
    if (state.on === null) for (const lift of working) next.push({ at: state.at, on: lift, step: { ride: lift } });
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
  return rays.some(({ lamp, crystals, door, entry, lifts = [], mirrors = [], ...def }) => mirrors.some((k) => k.row === row && col >= k.col - 1 && col <= k.col + RAY_MIRROR.cols) || doorHas(door, col, row) || (entry && doorHas(entry, col, row))
    || lifts.some((lift) => row === lift.row && col >= lift.col && col < lift.col + (lift.width ?? RAY_LIFT_WIDTH))
    || [lamp, ...rayLocks(def), ...crystals, ...lifts.map((lift) => lift.socket)].some((k) => Math.abs(k.col - col) <= 1 && k.row + RAY_LOOK.standUnder - 1 === row));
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
    const standing = [['lamp', def.lamp], ...rayLocks(def).map((k, i) => [`lock ${i + 1}`, k]), ...def.crystals.map((k, i) => [`crystal ${i + 1}`, k]), ...(def.lifts ?? []).map((k, i) => [`lift ${i + 1}'s socket`, k.socket])];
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
      const { hatch } = def.lifts[i];
      if (hatch) {
        const { col: c, row: r } = hatch.socket;
        if (!empty(c, r)) errors.push(`${name}'s hatch ${i + 1}'s socket must be in an empty cell`);
        if (!solid(c, r - RAY_LOOK.standUnder) || solid(c, r - 1)) errors.push(`${name}'s hatch ${i + 1}'s socket must hang from a roof ${RAY_LOOK.standUnder} rows over it`);
        if (hatch.row !== row - up) errors.push(`${name}'s hatch ${i + 1} must be level with its lift's top`);
      }
      for (let c = col; c < col + width; c++) for (let r = row - up - 2; r <= row; r++) if (solid(c, r) || map[r]?.[c] === undefined) errors.push(`${name}'s lift ${i + 1} runs into something at ${c}, ${r}`);
    });
    for (const { cols, rows } of def.glass ?? []) for (let c = cols[0]; c <= cols[1]; c++) for (let r = rows[0]; r <= rows[1]; r++) if (!empty(c, r)) errors.push(`${name}'s glass must be in empty cells`);
    (def.mirrors ?? []).forEach(({ col, row }, i) => {
      for (let c = col; c < col + RAY_MIRROR.cols; c++) {
        for (let r = row; r > row - RAY_MIRROR.rows; r--) if (!empty(c, r)) errors.push(`${name}'s mirror ${i + 1} must be in empty cells`);
        if (!solid(c, row + 1)) errors.push(`${name}'s mirror ${i + 1} must stand on the floor`);
      }
    });
    if (def.mirrors?.length && level.golem?.puzzle !== n) errors.push(`${name} has dark mirrors, and no golem to break them`);
    if (errors.length > before) return;
    (def.mirrors ?? []).forEach((_, i) => { if (raySolutions(def, map, [i]).length) errors.push(`${name}'s mirror ${i + 1} isn't in the light's way`); });
    const solutions = raySolutions(def, map);
    if (!solutions.length) errors.push(`${name} can't be solved`);
    if (solutions.some((at) => at.every((a, i) => a === (def.crystals[i].start ?? 0)))) errors.push(`${name} is solved from the start`);
  });
  return errors;
}
