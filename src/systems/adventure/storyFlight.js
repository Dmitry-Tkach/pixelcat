// Things that fly by magic in a story shot (the wizard's book, off its shelf to float before Pix and
// Sidi), without Phaser: where one is at a time, how big, how it tips and how much it shows.
// AdventureStoryScene draws it, with its glow and a trail of sparkles; tools/story-frame.mjs draws
// the same. A shot's `flying`: [{ picture, path: [{ t, x, y, width, through }], ground, glow, away }].
// `away`: it goes back where it came from and fades as it gets there (the book back on its shelf).
// `into`: it appears where it starts and goes into something at its end, fading as it gets there
// (the flying pack onto Sidi's back, where her pose with it takes over).

import { cameraAt } from './storyParallax.js';

// Once it has arrived, it floats: up and down by this much (painting pixels), this many times a
// second, and tips from side to side by FLOAT_TIP (radians).
export const FLOAT_BOB = 7;
export const FLOAT_SPEED = 0.45;
export const FLOAT_TIP = 0.05;
// It appears where it starts (it glows out of the shelf) over this long, in seconds.
export const FLIGHT_APPEAR = 0.5;
// While flying it leans into its way, by this much (radians) for each painting pixel a second it
// goes sideways, up to FLIGHT_LEAN_MAX.
export const FLIGHT_LEAN = 0.0006;
export const FLIGHT_LEAN_MAX = 0.3;

/**
 * Where a flying thing is at `t` seconds along its `path` ({ t, x, y, width, through }): it eases
 * from key to key as the camera does (storyParallax.js cameraAt: it stops at each key, or passes
 * through one marked `through` without slowing), then floats where its path ends. Returns { x, y,
 * width, tip, alpha }: its middle in the painting, its width there, how far it tips (radians) and how
 * much it shows (0 before its first key, then fading in over FLIGHT_APPEAR; going `away`, it fades
 * out over the FLIGHT_APPEAR before its last key instead, and doesn't float; going `into`
 * something, it fades in at the start and out at the end, and doesn't float).
 */
export function flightAt(path, t, away = false, into = false) {
  const keys = path.map((k) => ({ t: k.t, x: k.x, y: k.y, zoom: k.width, through: k.through }));
  const at = (time) => cameraAt(keys, time);
  const now = at(t);
  const start = path[0].t;
  const end = path[path.length - 1].t;
  // Its sideways speed, from a moment before to a moment after.
  const dt = 0.05;
  const speed = (at(t + dt).x - at(t - dt).x) / (dt * 2);
  const lean = Math.max(-FLIGHT_LEAN_MAX, Math.min(FLIGHT_LEAN_MAX, speed * FLIGHT_LEAN));
  // Floating once it has arrived, easing into it so it doesn't jump.
  const floating = away || into ? 0 : Math.min(1, Math.max(0, t - end));
  const phase = (t - end) * FLOAT_SPEED * Math.PI * 2;
  return {
    x: now.x,
    y: now.y - Math.sin(phase) * FLOAT_BOB * floating,
    width: now.zoom,
    tip: lean + Math.sin(phase * 0.7) * FLOAT_TIP * floating,
    alpha: Math.min(
      away ? 1 : (t < start ? 0 : Math.min(1, (t - start) / FLIGHT_APPEAR)),
      away || into ? Math.min(1, Math.max(0, (end - t) / FLIGHT_APPEAR)) : 1,
    ),
  };
}

/**
 * How dark the screen is at `t` seconds of a shot `seconds` long with `fade` ({ in, out }: seconds
 * of fading in from black at its start, and out to black at its end): 0 clear, 1 black. Shots that
 * lead into each other (the wizard's room and his book) fade through black.
 */
export function fadeAt(fade, seconds, t) {
  if (!fade) return 0;
  const fromStart = fade.in ? 1 - Math.min(1, t / fade.in) : 0;
  const toEnd = fade.out ? Math.min(1, Math.max(0, (t - (seconds - fade.out)) / fade.out)) : 0;
  return Math.max(fromStart, toEnd);
}
