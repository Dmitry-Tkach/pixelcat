// The small living things of a story shot, without Phaser: smoke rising from chimneys, petals
// falling from a tree, birds crossing the far sky. Each is worked out from the shot's time alone
// (and its own seed), so it moves the same however the time is reached (playing, or the preview's
// slider). Places are in the painting's pixels; AdventureStoryScene puts them on screen.

// Smoke: each chimney sends up SMOKE_PUFFS puffs in turn, each living SMOKE_SECONDS. A puff rises
// SMOKE_RISE painting pixels, drifts SMOKE_DRIFT with the wind and sways SMOKE_SWAY either way,
// grows from SMOKE_SIZE[0] to SMOKE_SIZE[1] across, and is at most SMOKE_ALPHA strong, in
// SMOKE_COLOR: a warm grey, which shows against a bright sky where white wouldn't.
export const SMOKE_PUFFS = 6;
export const SMOKE_SECONDS = 5;
const SMOKE_RISE = 120;
const SMOKE_DRIFT = 40;
const SMOKE_SWAY = 6;
const SMOKE_SIZE = [20, 64];
const SMOKE_ALPHA = 1;
export const SMOKE_COLOR = 0xbab1a8;
// A puff fades in over this share of its life, quickly, so the smoke starts at the chimney's top.
const SMOKE_FADE_IN = 0.08;

// Petals: each falls PETAL_FALL painting pixels over PETAL_SECONDS (times its own speed), blown
// PETAL_WIND sideways and fluttering PETAL_SWAY either way, turning PETAL_SPIN times on the way.
const PETAL_FALL = 420;
const PETAL_SECONDS = 9;
const PETAL_WIND = 160;
const PETAL_SWAY = 18;
const PETAL_SPIN = 2.5;
// It fades in and out over this share of its fall, so none pops in or out.
const PETAL_FADE = 0.12;

// Birds: each crosses its area in BIRD_SECONDS (times its own speed), bobbing BIRD_BOB painting
// pixels, and beats its wings BIRD_FLAPS times a second.
const BIRD_SECONDS = 22;
const BIRD_BOB = 6;
const BIRD_FLAPS = 2.4;

// Dust kicked up at a runner's feet: DUST_PUFFS puffs in turn, each living DUST_SECONDS, thrown
// DUST_BACK painting pixels behind (a share of the runner's height), rising DUST_RISE, growing from
// DUST_SIZE[0] to DUST_SIZE[1] (shares of its height) and at most DUST_ALPHA strong, in DUST_COLOR.
export const DUST_PUFFS = 8;
const DUST_SECONDS = 1.1;
const DUST_BACK = 1.1;
const DUST_RISE = 0.25;
const DUST_SIZE = [0.25, 0.7];
const DUST_ALPHA = 0.95;
export const DUST_COLOR = 0xe6d6b4;

// A waterfall ({ left, right, top, foot } in painting pixels): FALL_STREAKS white streaks running
// down it, each taking FALL_SECONDS (its own speed varies), FALL_STREAK long and at most
// FALL_STREAK_ALPHA strong; FALL_MISTS soft puffs of mist at its foot, each living MIST_SECONDS,
// rising MIST_RISE and growing from MIST_SIZE[0] to MIST_SIZE[1] (shares of the fall's width), at
// most MIST_ALPHA strong; and FALL_DROPS droplets of spray thrown up to DROP_HEIGHT and out
// DROP_REACH (shares of its width) over DROP_SECONDS, falling back.
export const FALL_STREAKS = 9;
const FALL_SECONDS = 0.7;
export const FALL_STREAK = 18;
const FALL_STREAK_ALPHA = 0.7;
export const FALL_MISTS = 7;
const MIST_SECONDS = 2.2;
const MIST_RISE = 22;
const MIST_SIZE = [0.3, 0.75];
const MIST_ALPHA = 0.5;
export const FALL_DROPS = 12;
const DROP_SECONDS = 0.8;
const DROP_HEIGHT = 0.35;
const DROP_REACH = 0.5;

/** The part of a cycle `length` long that `t` is in, 0 to 1. */
const cycle = (t, length) => ((t % length) + length) % length / length;

/** Puff `k` of a chimney at [x, y], at `t` seconds: its place, size across and strength. */
export function puffAt([x, y], k, t) {
  const age = cycle(t + (k * SMOKE_SECONDS) / SMOKE_PUFFS, SMOKE_SECONDS);
  return {
    x: x + age * SMOKE_DRIFT + Math.sin(age * Math.PI * 2 + k) * SMOKE_SWAY * age,
    y: y - age * SMOKE_RISE,
    size: SMOKE_SIZE[0] + age * (SMOKE_SIZE[1] - SMOKE_SIZE[0]),
    alpha: SMOKE_ALPHA * Math.min(1, age / SMOKE_FADE_IN) * (1 - age) ** 1.2,
  };
}

/**
 * Dust puff `k` at a runner's feet [x, y], at `t` seconds, for a runner `height` painting pixels
 * tall, facing right (`back` -1, the dust flies left) or left (`back` 1): its place, size, strength.
 */
export function dustAt([x, y], k, t, height, back = -1) {
  const age = cycle(t + (k * DUST_SECONDS) / DUST_PUFFS, DUST_SECONDS);
  // Each puff goes off a little differently: higher or lower, nearer or further.
  const spread = Math.sin(k * 2.3);
  return {
    x: x + back * age * DUST_BACK * height * (0.8 + 0.2 * spread),
    y: y - age * DUST_RISE * height * (1 + 0.4 * spread),
    size: (DUST_SIZE[0] + age * (DUST_SIZE[1] - DUST_SIZE[0])) * height,
    alpha: DUST_ALPHA * Math.min(1, age / 0.1) * (1 - age) ** 0.8,
  };
}

/** A number 0-1 that looks random but is always the same for `k` (so each streak or drop differs). */
const scatter = (k) => {
  const v = Math.sin(k * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};

/** Streak `k` running down a waterfall at `t` seconds: its place (its middle), and strength. */
export function streakAt({ left, right, top, foot }, k, t) {
  const speed = 0.8 + 0.4 * scatter(k + 1);
  const age = cycle(t * speed + scatter(k) * FALL_SECONDS, FALL_SECONDS);
  return {
    x: left + (right - left) * (0.1 + 0.8 * scatter(k + 7)),
    y: top + age * (foot - top),
    alpha: FALL_STREAK_ALPHA * Math.sin(Math.PI * age),
  };
}

/** Mist puff `k` at a waterfall's foot at `t` seconds: its place, size across and strength. */
export function mistAt({ left, right, foot }, k, t) {
  const age = cycle(t + (k * MIST_SECONDS) / FALL_MISTS, MIST_SECONDS);
  const width = right - left;
  return {
    x: left + width * (0.1 + 0.8 * scatter(k + 3)) + Math.sin(age * 3 + k) * width * 0.05,
    y: foot - age * MIST_RISE,
    size: (MIST_SIZE[0] + age * (MIST_SIZE[1] - MIST_SIZE[0])) * width,
    alpha: MIST_ALPHA * Math.sin(Math.PI * age),
  };
}

/** Spray droplet `k` at a waterfall's foot at `t` seconds: its place and strength. */
export function dropAt({ left, right, foot }, k, t) {
  const width = right - left;
  const age = cycle(t + scatter(k + 11) * DROP_SECONDS, DROP_SECONDS);
  const out = (scatter(k + 5) - 0.5) * 2 * DROP_REACH * width;
  const up = DROP_HEIGHT * width * (0.5 + 0.5 * scatter(k + 9));
  return {
    x: left + width * (0.2 + 0.6 * scatter(k + 2)) + out * age,
    // Up and back down again: a throw under gravity.
    y: foot - 4 * up * age * (1 - age),
    alpha: 1 - age,
  };
}

/**
 * A petal at `t` seconds. `seed`: its own numbers, 0-1 each ({ x, phase, speed }), so petals differ.
 * `area`: [left, top, width, height] in the painting, where petals start (along its top part).
 * Returns its place, its turn (radians), its flutter (-1 to 1, its width as it turns over) and
 * strength.
 */
export function petalAt(area, seed, t) {
  const [left, top, width, height] = area;
  const age = cycle(t * (0.7 + 0.6 * seed.speed) + seed.phase * PETAL_SECONDS, PETAL_SECONDS);
  const fade = Math.min(1, age / PETAL_FADE, (1 - age) / PETAL_FADE);
  return {
    x: left + seed.x * width + age * PETAL_WIND + Math.sin(age * 9 + seed.phase * 6) * PETAL_SWAY,
    y: top + seed.speed * height * 0.3 + age * PETAL_FALL,
    turn: age * PETAL_SPIN * Math.PI * 2 + seed.phase * 6,
    flutter: Math.cos(t * 3 + seed.phase * 6),
    alpha: Math.max(0, fade),
  };
}

/**
 * A bird at `t` seconds, crossing `area` ([left, top, width, height]) from left to right. `seed`:
 * { y, phase, speed }, 0-1 each. Returns its place and its wings' beat (-1 to 1).
 */
export function birdAt(area, seed, t) {
  const [left, top, width, height] = area;
  const along = cycle(t * (0.8 + 0.4 * seed.speed) + seed.phase * BIRD_SECONDS, BIRD_SECONDS);
  return {
    x: left + along * width,
    y: top + seed.y * height + Math.sin(t * 0.8 + seed.phase * 6) * BIRD_BOB,
    flap: Math.sin((t * BIRD_FLAPS + seed.phase) * Math.PI * 2),
  };
}

/**
 * The haze's strength at painting row `y`: none above `top`, rising smoothly to `alpha` at `bottom`
 * (where the far hills meet the meadow), and that strength below it.
 */
export function hazeAt({ top, bottom, alpha }, y) {
  const k = Math.min(1, Math.max(0, (y - top) / (bottom - top)));
  return alpha * k * k * (3 - 2 * k);
}
