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

// ----- Call spots and the decoy -----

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

// ----- Bombs -----

/** Her energy (0 to 1, a full bar is a bomb) after `ms` more of filling by itself. */
export function energyAfter(energy, ms, bomb = SIDI_BOMB) {
  return Math.min(1, energy + Math.max(0, ms) / bomb.chargeMs);
}

/** The seconds left until her bar is full. */
export function secondsToFull(energy, bomb = SIDI_BOMB) {
  return Math.ceil(((1 - energy) * bomb.chargeMs) / 1000);
}

/** The enemy she'd bomb: the nearest awake one within reach of Pix (px), or null. */
export function bombTarget(cat, enemies, tile, bomb = SIDI_BOMB) {
  let best = null;
  let bestDistance = Infinity;
  for (const enemy of enemies) {
    if (enemy.dead || enemy.stunned || enemy.frozen) continue;
    const distance = Math.hypot(enemy.x - cat.x, enemy.y - cat.y);
    if (distance <= bomb.reach * tile && distance < bestDistance) {
      best = enemy;
      bestDistance = distance;
    }
  }
  return best;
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
 * Whether she'd strike `target` rather than bomb it: a stomp knocks it out (`info.stompable`), and no
 * other enemy awake is within `alone` cells of it (a group gets her bomb).
 */
export function strikeFits(target, enemies, tile, strike = SIDI_STRIKE) {
  if (!target?.info?.stompable) return false;
  return !enemies.some((e) => e !== target && !e.dead && Math.hypot(e.x - target.x, e.y - target.y) <= strike.alone * tile);
}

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

/**
 * What the help key would send her to do now: 'job' (a call spot is near), 'strike' or 'bomb' (an
 * enemy is in reach and her energy is full: `strike`, it's one she'd strike, see strikeFits),
 * 'decoy' (a gunner is near and she has caught her breath), or null (nothing). The key and the help
 * button both go by it, so they never disagree.
 */
export function helpChoice({ job, target, bombReady, strike = false, gunner, resting }) {
  if (job) return 'job';
  if (target && bombReady) return strike ? 'strike' : 'bomb';
  if (gunner && !resting) return 'decoy';
  return null;
}
