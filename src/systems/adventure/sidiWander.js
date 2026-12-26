import { SIDI_FOLLOW, SIDI_WANDER } from '../../data/adventure/sidi.js';
import { followPlace } from './sidiPlan.js';

// Sidi's free flight near Pix: what she's doing (wandering, keeping up, looking at something,
// resting) and where she's going, decided each moment. Plain logic, no Phaser, so it can be tested;
// AdventureSidi.js flies her there and plays her moves. Settings: SIDI_WANDER in data/adventure/sidi.js.

/** A fresh mind: wandering, nothing looked at yet. */
export function newWander() {
  return { mode: 'wander', offset: null, untilMs: 0, look: null, seen: new Set(), nextLookMs: 0, stillMs: 0 };
}

const between = ([low, high], rnd) => low + (high - low) * rnd();

/**
 * Decides one moment. `world`:
 * - `cat`: { x, feet (y of his feet), facing (1 or -1), speed (px a second), still (standing) };
 * - `sidi`: { x, y }, where she is;
 * - `time`: ms;
 * - `things()`: what's near to look at: [{ id, x, y, kind }] (asked only when she's curious);
 * - `perchAt(x, feet)`: the ground point to stand on at x, at his feet's height, or null.
 * Returns { mode, target: { x, y }, face (1 or -1), pace }, `pace` the flight settings to use.
 * `state` is changed in place.
 */
export function wanderPlan(state, world, ms, rnd = Math.random, w = SIDI_WANDER) {
  const { cat, sidi, time } = world;
  state.stillMs = cat.still ? state.stillMs + ms : 0;
  const toward = (x) => (x < sidi.x ? -1 : 1);

  // Resting on the ground beside him, until he moves.
  if (state.mode === 'rest') {
    if (cat.still) return { mode: 'rest', target: state.perch, face: toward(cat.x), pace: w.pace };
    state.mode = 'wander';
    state.offset = null;
  }
  if (state.stillMs >= w.rest.afterMs) {
    const perch = world.perchAt(cat.x - cat.facing * w.rest.side, cat.feet) ?? world.perchAt(cat.x + cat.facing * w.rest.side, cat.feet);
    if (perch) {
      state.mode = 'rest';
      state.perch = perch;
      return { mode: 'rest', target: perch, face: toward(cat.x), pace: w.pace };
    }
  }

  // Keeping up: he's running, or she's too far.
  const far = Math.hypot(sidi.x - cat.x, sidi.y - (cat.feet - w.up[0])) > w.leash;
  if (Math.abs(cat.speed) > w.keepUpSpeed || far) {
    state.mode = 'keepUp';
    state.look = null;
    state.offset = null;
    return { mode: 'keepUp', target: followPlace({ x: cat.x, y: cat.feet }, cat.facing, time), face: cat.facing, pace: SIDI_FOLLOW };
  }

  // Looking at something.
  if (state.look && time < state.untilMs) {
    const { x, y, kind } = state.look;
    return { mode: 'look', target: overGunLine({ x, y: y - (w.look.over[kind] ?? w.look.over.item) }, cat, w), face: toward(x), pace: w.pace };
  }
  state.look = null;
  if (time >= state.nextLookMs) {
    state.nextLookMs = time + w.look.everyMs;
    const thing = nearestUnseen(world.things(), cat, state.seen, w.look.reach);
    if (thing) {
      state.seen.add(thing.id);
      state.look = thing;
      state.mode = 'look';
      state.untilMs = time + w.look.ms;
      return wanderPlan(state, world, 0, rnd, w);
    }
  }

  // Wandering: a spot near him, kept as an offset from him, so it moves with him.
  if (state.mode !== 'wander' || !state.offset || time >= state.untilMs) {
    state.mode = 'wander';
    state.offset = { x: cat.facing * (-w.back + (w.back + w.ahead) * rnd()), up: between(w.up, rnd) };
    state.untilMs = time + between(w.hoverMs, rnd) + 600;
  }
  const bob = Math.sin((time / SIDI_FOLLOW.bobMs) * Math.PI * 2) * SIDI_FOLLOW.bob;
  const target = { x: cat.x + state.offset.x, y: cat.feet - state.offset.up + bob };
  const dx = target.x - sidi.x;
  return { mode: 'wander', target, face: Math.abs(dx) > 6 ? Math.sign(dx) : cat.facing, pace: w.pace };
}

/** The nearest thing within reach of Pix that she hasn't looked at. */
export function nearestUnseen(things, cat, seen, reach) {
  let best = null;
  let bestDistance = reach;
  for (const thing of things) {
    if (seen.has(thing.id)) continue;
    const distance = Math.hypot(thing.x - cat.x, thing.y - cat.feet);
    if (distance <= bestDistance) {
      best = thing;
      bestDistance = distance;
    }
  }
  return best;
}

/** In front of Pix she keeps over his gun's line: no lower than the lowest of her wandering heights. */
export function overGunLine(point, cat, w = SIDI_WANDER) {
  const ahead = (point.x - cat.x) * cat.facing > 0;
  return ahead ? { x: point.x, y: Math.min(point.y, cat.feet - w.up[0]) } : point;
}
