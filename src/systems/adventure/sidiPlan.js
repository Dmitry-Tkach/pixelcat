// Sidi's plans in a level, with no Phaser, so they can be tested: where she flies beside Pix, when her
// scenes play, where she is for a job and how long it takes, where a cut tree falls, which call spot
// is near Pix, and which gunner she draws. AdventureSidi.js and AdventureSidiJobs.js (the scene's
// side) follow them. Her settings are in data/adventure/sidi.js.
import { SIDI_BOMB, SIDI_FOLLOW, SIDI_HELP, SIDI_JOBS, SIDI_STRIKE, sidiMoveMs, sidiTiming } from '../../data/adventure/sidi.js';

/**
 * Whether a level's scenes play: until the level is first finished (its result is saved), and
 * always in a test level, which is never saved. `always`: they play every time, finished or not
 * (while developing, so the owner can try them again and again).
 */
export function scenesPlay(level, result, { always = false } = {}) {
  return always || Boolean(level.test) || !result;
}

// ----- Following Pix -----

/**
 * Her place beside Pix (px): behind him and above his feet, bobbing. `feet` is his feet's point,
 * `facing` 1 (right) or -1, `ms` the time, for the bob.
 */
export function followPlace(feet, facing, ms, follow = SIDI_FOLLOW) {
  const bob = Math.sin((ms / follow.bobMs) * Math.PI * 2) * follow.bob;
  return { x: feet.x - facing * follow.behind, y: feet.y - follow.above + bob };
}

/**
 * One step of her flight towards her place: a soft catch-up (the further, the faster, up to her
 * top speed), or straight there if it's too far (he went back to a checkpoint).
 */
export function followStep(at, place, ms, follow = SIDI_FOLLOW) {
  const dx = place.x - at.x;
  const dy = place.y - at.y;
  const distance = Math.hypot(dx, dy);
  if (distance > follow.jumpTo) return { x: place.x, y: place.y };
  let share = 1 - Math.exp(-ms / follow.smoothMs);
  const most = (follow.maxSpeed * ms) / 1000;
  if (distance * share > most) share = most / distance;
  return { x: at.x + dx * share, y: at.y + dy * share };
}

/** How long (ms) she takes to fly between two points (px). */
export function flightMs(from, to, help = SIDI_HELP) {
  return Math.max(help.flyMinMs, (Math.hypot(to.x - from.x, to.y - from.y) / help.flySpeed) * 1000);
}

// ----- Jobs -----

/**
 * Where she is to do a job, and which way she faces (1 right, -1 left). `at` is the point she works
 * on: the foot of a lever, button or ladder (she lands beside it), or a rope's cut (she hovers with
 * her hands at it). A job's `side` (1 or -1, default 1) puts her on its left facing right, or on
 * its right facing left.
 */
export function jobPlace(job, at) {
  const side = job.side ?? 1;
  const info = SIDI_JOBS[job.kind];
  if (info.air) return { x: at.x - side * info.hands.x, y: at.y + info.hands.up, facing: side, air: true };
  return { x: at.x + side * info.stand, y: at.y, facing: side, air: false };
}

/**
 * A job's timeline once she's at it (ms). On the ground: she lands, works (the job happens at
 * `act`), holds a moment, takes off and cheers. In the air there's no landing: she works at once.
 * `done`: she flies back to Pix.
 */
export function jobTimeline(kind, help = SIDI_HELP) {
  const job = SIDI_JOBS[kind];
  const land = job.air ? 0 : sidiMoveMs('Land');
  const work = sidiMoveMs(job.move);
  const act = land + ((job.actAt - 1) / sidiTiming(job.move).fps) * 1000;
  const takeOff = job.air ? null : land + work + help.jobBeatMs;
  const cheer = job.air ? land + work + help.jobBeatMs : takeOff + sidiMoveMs('TakeOff');
  return { land: 0, work: land, act, takeOff, cheer, done: cheer + help.cheerMs };
}

/**
 * A rope job's tree (px; `tile` the cell size): its foot (`foot`, the middle of its cell, on the
 * ground), the rope's two ends (from the trunk `rope.up` cells up, to a stake `rope.across` cells
 * away on the side it doesn't fall to) and its middle (`cut`), and where it lies once fallen:
 * `fallen` is its span across, at its foot's height.
 */
export function treeShape(job, tile) {
  const foot = { x: job.col * tile + tile / 2, y: (job.row + 1) * tile };
  const falls = job.falls ?? -1;
  const length = job.length * tile;
  const top = { x: foot.x, y: foot.y - job.rope.up * tile };
  const stake = { x: foot.x - falls * job.rope.across * tile, y: foot.y };
  const cut = { x: (top.x + stake.x) / 2, y: (top.y + stake.y) / 2 };
  const ends = [foot.x, foot.x + falls * length].sort((a, b) => a - b);
  return { foot, falls, length, rope: { top, stake }, cut, fallen: { left: ends[0], right: ends[1], y: foot.y } };
}

/**
 * The cells Sidi's help adds to a level, for the route checker (systems/adventureRoutes.js): the
 * floor of each fallen tree (the cells under it, which it lies on), and each dropped ladder's
 * cells. Her help is always there for the player: scenes always play, and a call spot waits.
 */
export function sidiHelpCells(level, tile = 64) {
  const floors = [];
  const ladders = [];
  for (const job of level.sidi?.jobs ?? []) {
    if (job.kind === 'rope') {
      const { fallen } = treeShape(job, tile);
      for (let col = Math.floor(fallen.left / tile); col <= Math.floor((fallen.right - 1) / tile); col++) floors.push({ col, row: job.row + 1 });
    }
    if (job.kind === 'ladder') for (let row = job.row; row <= job.bottom; row++) ladders.push({ col: job.col, row });
  }
  return { floors, ladders };
}

// ----- Tours -----

/**
 * A tour (a level's sidi.tours, AdventureSidi.js) as she'll fly it from `from` (px): for each stop, the points she
 * flies through ({ x, y }, its `via` cells' middles, then its own), how long that takes (flyMs), and when it starts
 * and she's there (startMs, thereMs). `done`: when the last stop is over (ms).
 */
export function tourPlan({ stops }, from, tile, help = SIDI_HELP) {
  const point = ({ col, row }) => ({ x: (col + 0.5) * tile, y: (row + 0.5) * tile });
  let at = from;
  let ms = 0;
  const legs = stops.map((stop) => {
    const points = [...(stop.via ?? []), stop].map(point);
    const startMs = ms;
    for (const to of points) { ms += flightMs(at, to, help); at = to; }
    const thereMs = ms;
    ms += stop.ms;
    return { stop, points, flyMs: thereMs - startMs, startMs, thereMs };
  });
  return { legs, done: ms };
}

// ----- Call spots -----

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

// ----- Bombs -----

/** Her energy (0 to 1, a full bar is a bomb) after `ms` more of filling by itself. */
export function energyAfter(energy, ms, bomb = SIDI_BOMB) {
  return Math.min(1, energy + Math.max(0, ms) / bomb.chargeMs);
}

/** The seconds left until her bar holds `cost` (1: full). */
export function secondsToFull(energy, bomb = SIDI_BOMB, cost = 1) {
  return Math.ceil((Math.max(0, cost - energy) * bomb.chargeMs) / 1000);
}

/** How far ahead (px) to drop on an enemy moving at `speed` (px a second), from `height` px over it. */
export function bombLead(speed, height, bomb = SIDI_BOMB) {
  return speed * Math.sqrt((2 * Math.max(0, height)) / bomb.gravity);
}

/** Whether a body (left, right, top, bottom, px) is within `radius` px of a blast at (x, y). */
export function inBlast(body, x, y, radius) {
  const nearX = Math.min(Math.max(x, body.left), body.right);
  const nearY = Math.min(Math.max(y, body.top), body.bottom);
  return Math.hypot(x - nearX, y - nearY) <= radius;
}

// ----- Her air strike -----

/**
 * Where her strike starts: `rise` cells over the enemy's head and `back` cells behind it, on the
 * side she's on (or behind it from Pix, right over it). `dir`: the way she dives (1 right, -1 left).
 */
export function strikeStart(sidiX, enemy, tile, strike = SIDI_STRIKE) {
  const side = Math.sign(sidiX - enemy.x) || 1;
  return { x: enemy.x + side * strike.back * tile, y: enemy.top - strike.rise * tile, dir: -side };
}

/** Where she is as her fist reaches the enemy's middle, diving the way `dir` says. */
export function strikeAim(enemy, dir, strike = SIDI_STRIKE) {
  return { x: enemy.x - dir * strike.fist.x, y: enemy.middle + strike.fist.up };
}

/** How long her dive takes (ms): from her Lunge's start to its `hitFrame`, when her fist lands. */
export function strikeDiveMs(strike = SIDI_STRIKE) {
  return ((strike.hitFrame - 1) / sidiTiming('Lunge').fps) * 1000;
}


// ----- Watching her at work -----

// While she does a job by herself, the camera shows her and Pix: px of view kept under his feet.
export const SIDI_WATCH = { feetRoom: 24 };

/**
 * Where the camera keeps its middle (px, up and down) to show both Sidi (`top`, over her head) and
 * Pix (`feet`, his feet), in a view `viewH` px high: halfway between them; if they don't both fit,
 * as high as it can go with his feet still in view (he's the one being played).
 */
export function sidiWatchMiddle(top, feet, viewH, watch = SIDI_WATCH) {
  return Math.max((top + feet) / 2, feet + watch.feetRoom - viewH / 2);
}
