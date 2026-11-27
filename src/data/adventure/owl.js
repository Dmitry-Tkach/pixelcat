// The Storm Owl in a level (the owner's boss for the Autumn world's level 3, 2026-11-27): in the
// chase it flies along with the cat, attacking (its feathers and its charge), laughing when it hits
// him and fuming when he gets away (systems/adventure/owlFlight.js decides, owlRig.js poses it,
// owlEffects.js adds its effects; systems/adventure/AdventureOwl.js shows it in the level).
// A level turns it on with `owl: { from, to, attacks }` (data/adventure/autumn3.js): the columns
// between which it chases the cat, and the stretches (columns [from, to]) where it may come forward and
// attack; elsewhere it only chases him in the background, while he deals with the level's obstacles.
// Its parts and effects are cut by tools/cut-storm-owl.mjs.
export const OWL_PATH = 'assets/adventure/autumn/storm-owl';
export const owlPartKey = (name) => `owl-${name}`;
export const owlFxKey = (name) => `owl-fx-${name}`;

export const OWL_CHASE = {
  // Its size in the level: a share of its pictures' drawn size (as on the preview page).
  size: 0.6,
  // Its drawing order, near: its shadow and the effects behind it (over the ground, under the cat: he's
  // depth 6), the owl, its feathers, and the effects in front. Far away (in the background), it flies
  // in front of the backdrop (its fog -8, light rays -7, fireflies -6: it's never seen through them,
  // the owner's wish) and behind everything in the level (0.4 up).
  depth: { back: 5.2, owl: 5.5, shots: 5.7, front: 5.8, far: -5 },
  // What hurts the cat: its body while it dives or charges (px across its middle, at its pictures'
  // size), and a feather's tip (px round it).
  body: 190, feather: 14,
  // Back at a checkpoint after a lost heart, how long before it comes back (seconds).
  afterRespawnS: 3,
};
