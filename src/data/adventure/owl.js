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
// Its little owls' recoloured parts, in each colour (owlet/<colour>/, cut-storm-owl.mjs); the rest are
// its own.
export const owletPartKey = (colour, name) => `owlet-${colour}-${name}`;

// Its little owls (the owner's idea, 2026-11-29; systems/adventure/owletFlight.js flies them,
// AdventureOwlets.js shows them): its own design, each green, yellow or blue (the owner's choice; the
// colours cut-storm-owl.mjs makes), at `size` of its parts' drawn size (a little over a third of the
// owl's: the owner, smaller); their own voice (data/adventure/voices.js, owlets: the owner's recording),
// at `rate` (1: as recorded; its squawk a touch higher, `squawk` times) and `volume`; and now and then
// one chatters as they circle (seconds between, at least and at most).
export const OWLETS = { size: 0.22, voice: { rate: 1, squawk: 1.15, volume: 0.7 }, chatterS: [3, 6] };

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

// Its fights in the chase (the owner's plan, 2026-11-28): three places on the way (the level's
// `owl.fights`: [{ left, right }], the columns of each place's two edges) where the camera stops, he
// can't leave the picture, and he must fight it: dodge its attacks, and hit it (claws or rounds) in its weak
// moments, after its mistakes. `hits` of them win a fight: it flies off hurt, the camera follows him again,
// and the chase goes on. The third beats it. Its health bar counts all three fights together.
//   wake: he must be this many cells inside a place, on the ground, for its fight to start.
//   frame: the camera, held on the place, shows this much above its floor and below (px).
//   comeS: after a fight it's gone this long before it chases again.
//   stages: each fight's own owl, in order: its behaviours, round and round (FLIGHT.order's names), and
//   which of its swoops and rams go wrong (patterns: true, the nth time); the last one enraged from the
//   start. The first is gentle, for learning it: only its feathers and its swoop, every swoop a miss.
//   The second adds its pass, its charge and its feather rockets (the owner's wish, 2026-11-29), and
//   after its second hit it calls its little owls (owlets: { afterHits }) and watches them fight.
//   The third opens with its feather storm (the owner's choice, 2026-11-29), worn out after every one;
//   and it's the hardest (the owner's choice, 2026-11-29): its weak moments shorter (weak: a share of
//   their length), its feathers and rockets lighting fires on the ground where they land (groundFire:
//   systems/adventure/groundFires.js), and after its second hit its last stand (rally: its fury, and
//   little owls fighting beside it, `squad`: OwletSquad's settings, fewer and slower).
export const OWL_FIGHT = {
  hits: 3,
  // The floating islands in its fight places: how many of its rockets or storm feathers break one
  // (the owner's wish, 2026-11-29; systems/adventure/AdventureFightIslands.js).
  islands: { hits: 3 },
  wake: 3,
  frame: { above: 600, below: 120 },
  comeS: 2.5,
  name: 'Storm Owl',
  stages: [
    { order: ['hover', 'swoop', 'glide', 'feathers', 'hover'], patterns: { stuck: [true] } },
    { order: ['hover', 'feathers', 'hover', 'swoop', 'pass', 'guns', 'hover', 'ram', 'hover'], patterns: { stuck: [true, false], crash: [true] }, owlets: { afterHits: 2 } },
    { order: ['hover', 'storm', 'hover', 'guns', 'hover', 'swoop', 'hover', 'ram', 'depth', 'feathers'], patterns: { stuck: [true, false], crash: [true, false], dizzy: [true] }, enraged: true,
      weak: 0.7, groundFire: true, rally: { afterHits: 2, squad: { count: 2, together: 2, attacking: 1, gapS: 2 } } },
  ],
};
