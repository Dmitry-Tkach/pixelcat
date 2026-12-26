// The giant behind the trees (the owner's idea, 2026-11-26): the Walking Oak walks through the
// background of the Autumn world's boss level, keeping pace with the cat, and now and then attacks
// him, each attack warned first so it's fair:
// - THROW: it lifts a rock or a branch and throws it; a glowing ring shows where it will land;
// - CLAW: a giant claw reaches in and sweeps along the ground: jump over it. Sometimes it gets STUCK
//   at the end of its sweep (its mistake): the cat can hit it;
// - ROOTS: it stamps; a glowing crack runs along the ground, then roots burst up: get up high;
// - SEARCH: its glowing eyes search the forest; hidden in a bush, the cat is safe; seen, it throws.
// Some throws are set pieces: a log thrown at the cat lands across a gap, a bridge (`bridges`).
// It falls behind now and then (trees in its way) and catches up, roaring: a rhythm, not a flood.
// systems/adventure/bosses/giantBrain.js decides; systems/adventure/AdventureGiant.js shows it.
// A level turns it on with `giant: { ... }` (data/adventure/autumn3.js): its bushes, bridges, where
// it starts and stops, and which attacks are allowed where.

// Its pictures until the owner draws its own (a walk, a throw, the claw reaching in, a stamp): it
// walks with its awake frames, bobbing; the effects and the claw are cut from the owner's v2 sheets
// (oak-effects-v2.png, oak-chase-v2.png, cut on the walking-oak branch, commit 5c19ebc).
export const GIANT_PATH = 'assets/adventure/autumn/giant';
export const GIANT_ART = ['acorn', 'branch', 'dirt-burst', 'spikes-crack', 'spikes-rising', 'spikes-full', 'splinters', 'stone', 'hand-claw', 'hand-fist', 'leaf-swirl', 'arm'];
export const giantKey = (name) => `giant-${name}`;
// The Walking Oak's frames (tools/cut-walking-oak.mjs, with their list, walking-oak.json), loaded by
// scenes/adventureLoading.js.
export const OAK_FRAMES = 'assets/adventure/autumn/walking-oak/v2';
export const oakFrameKey = (move, i) => `oak-${move}-${i}`;

export const GIANT = {
  // In the background, between the far trees (depth -9) and the mist (-8), smaller and a little
  // misty: far away. y: its feet, as a share of the screen's height down; rise: how far it moves up
  // and down with the camera, as the middle layer does (data/adventure/backdrop.js).
  look: { depth: -8.5, height: 300, tint: 0xd9b8a0, y: 0.7, rise: 0.07, fps: 4 },
  // Its walk while it has no walk frames: a bob (px) and a sway (degrees) for each step.
  walk: { stepMs: 700, bob: 7, sway: 1.5 },
  // Where it walks, on the screen (shares of its width): keeping pace a little behind the cat,
  // falling behind (half off the screen), and how fast it closes in (a share of the gap a second).
  pace: { keep: -0.12, behind: -0.55, catchUp: 1.6, follow: 0.9 },
  // How long it keeps pace, falls behind, and the roar as it catches up (seconds).
  rhythm: { keepS: [14, 22], behindS: [5, 7], roarS: 1.2 },
  // Seconds between attacks, and how long after the cat comes back from a lost heart it waits.
  attackEveryS: [7, 12], afterRespawnS: 4,
  // The attacks it picks from, by weight (a level can allow fewer, by place).
  weights: { throw: 4, claw: 3, roots: 2, search: 2 },
  throw: {
    windupS: 0.9, flightS: 1.05, // lifting it, then its flight to the ring
    lead: 0.6, // it aims where the cat will be: his speed times this, ahead
    radius: 54, // px from the ring's middle that's hit
    arc: 260, // px it rises over its straight line in flight
    from: 0.25, to: 0.7, // its size leaving the giant's hand, and landing (a share of its picture)
    pictures: ['stone', 'branch', 'acorn'],
    debrisS: 0.8,
  },
  claw: {
    warnS: 1.1, // the ground shaking and dust where it will come in
    sweepS: 1.0, // across the screen
    across: 11, // tiles it sweeps
    hit: { w: 150, h: 70 }, // its box, low along the ground (px)
    stuckChance: 0.45, stuckS: 2.6, // its mistake: stuck at the end of its sweep
    hitsToFree: 3, // rounds (a claw or a stomp counts as 3) that make it pull free, hurt
    scale: 1.1,
  },
  roots: {
    crackS: 1.2, // the glowing crack spreading towards the cat
    burstS: 0.7, // the roots up
    tiles: 7, // the crack's length, to past the cat
    hitTop: 70, // px over the ground the roots reach
  },
  search: { sweepS: 2.6, beamWidth: 3.5, angle: 0.5 }, // its eyes' beam: tiles wide, how far it swings
  // A set piece's log: the bridge it becomes.
  bridge: { flightS: 1.3, picture: 'branch' },
  // The cat in a bush is hidden: his middle inside its box (tiles across, up from its foot).
  cover: { w: 1.6, h: 1.4, picture: 'bush-1', tint: 0xf0a860, scale: 1.5, depth: 6.5 },
};
