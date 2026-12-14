// Sidi's plans in a level, with no Phaser, so they can be tested: when her scenes play, how long a
// job takes, where she stands for it, which call spot is near Pix, and which gunner she draws.
// AdventureSidi.js (the scene's side) follows them. Her settings are in data/adventure/sidi.js.
import { SIDI_HELP, SIDI_JOBS, sidiMoveMs, sidiTiming } from '../../data/adventure/sidi.js';

/**
 * Whether a level's scenes play: until the level is first finished (its result is saved), and
 * always in a test level, which is never saved.
 */
export function scenesPlay(level, result) {
  return Boolean(level.test) || !result;
}

/** How long (ms) she takes to fly between two points (px). */
export function flightMs(from, to, help = SIDI_HELP) {
  return Math.max(help.flyMinMs, (Math.hypot(to.x - from.x, to.y - from.y) / help.flySpeed) * 1000);
}

/**
 * Where she stands to do a job: her feet (px), and which way she faces (1 right, -1 left). `at` is
 * the middle of the thing she works on, at its foot. A job's `side` (1 or -1) puts her on the
 * other side of it.
 */
export function jobPlace(job, at) {
  const side = job.side ?? 1;
  return { x: at.x + side * SIDI_JOBS[job.kind].stand, y: at.y, facing: side };
}

/**
 * A job's timeline once she's at it (ms from when she starts to land): she lands, does the job
 * (it happens at `act`), holds a moment, takes off and cheers (`done`: she flies on ahead).
 */
export function jobTimeline(kind, help = SIDI_HELP) {
  const job = SIDI_JOBS[kind];
  const land = sidiMoveMs('Land');
  const work = sidiMoveMs(job.move);
  const act = land + ((job.actAt - 1) / sidiTiming(job.move).fps) * 1000;
  const takeOff = land + work + help.jobBeatMs;
  const cheer = takeOff + sidiMoveMs('TakeOff');
  return { land: 0, work: land, act, takeOff, cheer, done: cheer + help.cheerMs };
}

/**
 * The call spot Pix is near (cells), whose job isn't done yet, or null. A job's `reachRow` is the row
 * he's measured from, if not its own (a ladder's foot, for one he'll climb).
 */
export function callSpotNear(cat, jobs, reach = SIDI_HELP.callReach) {
  let best = null;
  for (const job of jobs) {
    if (!job.call || job.done) continue;
    const across = Math.abs(cat.col - job.col);
    const up = Math.abs(cat.row - (job.reachRow ?? job.row));
    if (across > reach.across || up > reach.up) continue;
    if (!best || across < Math.abs(cat.col - best.col)) best = job;
  }
  return best;
}

/** The gunner she'd draw: the nearest still standing within reach of Pix (all in px), or null. */
export function decoyGunner(cat, gunners, tile, decoy = SIDI_HELP.decoy) {
  let best = null;
  let bestDistance = Infinity;
  for (const gunner of gunners) {
    if (gunner.dead) continue;
    const distance = Math.hypot(gunner.x - cat.x, gunner.y - cat.y);
    if (distance <= decoy.reach * tile && distance < bestDistance) {
      best = gunner;
      bestDistance = distance;
    }
  }
  return best;
}

/** Where she hovers as a decoy: over the gunner, a little to Pix's side of him (px). */
export function decoyPlace(gunner, cat, tile, decoy = SIDI_HELP.decoy) {
  const side = cat.x < gunner.x ? -1 : 1;
  return { x: gunner.x + side * decoy.side * tile, y: gunner.y - decoy.above * tile };
}

/** Whether a gunner shoots at her (she's a decoy, not dizzy, and within its pull) rather than Pix. */
export function drawsFire(sidi, gunner, tile, decoy = SIDI_HELP.decoy) {
  if (!sidi.decoy || sidi.dizzy) return false;
  return Math.hypot(gunner.x - sidi.x, gunner.y - sidi.y) <= decoy.pulls * tile;
}
