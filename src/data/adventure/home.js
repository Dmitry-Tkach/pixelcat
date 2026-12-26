// The adventure's home screen, "Adventure Paws": what's in it and where (ui/adventureHome.js draws
// it). The art is cut from the owner's ChatGPT pictures by tools/adventure-paws-home-art.mjs, into
// public/assets/ui/adventure-home.

// The adventure's name, on its home screen and its card on the first screen. Chosen by the owner
// "for now": changing it here changes it everywhere.
export const ADVENTURE_NAME = 'Adventure Paws';

export const HOME_ART = 'assets/ui/adventure-home';

// The landscape, in its own pixels. Everything on it is placed in these pixels.
//   keep: the stretch across that's always shown, edge to edge, so nobody standing near the sides is
//         cut off on a narrower screen; there, the picture shrinks a little and sky fills the top.
//   sky:  the colour at the top of its sky, which fills the window above it.
export const HOME_SCENE = { w: 1672, h: 941, keep: { left: 40, right: 1640 }, sky: '#0078fc' };

// The characters (the owner's layout, 2026-12-26): the heroes on the left, Pix, Sidi flying over
// him and the wizard on the high ledge; the villains on the right, the troll on the high cliff, and
// on the cliff below, Rocco, a rat with a stone behind him and a rat on the slope. All inside the
// `keep` stretch, so every screen shows them whole.
//   x, y: the top left of the picture; w, h: its size there (each smaller than it's drawn).
//   shadow: a soft shadow under the feet, for those standing on the ground. glow: a light round him.
//   flip: turned to face the other way (the troll, drawn facing right, faces the heroes).
//   orb: a glowing stone on a staff, in its picture, as shares of its width and height, whose light
//     swells and dims, in `colour` (pink, or cyan: the wizard's crystal).
//   float: she flies, so she floats slowly up and down, `px` (landscape pixels) each way, once every
//     `seconds`.
//   breathe: a villain's idle, from his feet: he grows taller by `amount` (a share) and a little
//     narrower, and back, every `seconds`, starting `delay` seconds in, so they never move together;
//     `sway`: he leans this many degrees as he does.
//   pastEdge: px it may reach past the `keep` stretch, cut off on nearly square screens only (the
//     troll's shoulder spikes, so both his feet fit on the high cliff's narrow grass).
// The moves are small, as the owner wants them mostly still (float and breathe: the owner's wishes,
// 2026-12-26). In this order, back to front.
export const HOME_CHARACTERS = [
  { name: 'story-wizard', x: 59, y: 320, w: 242, h: 250, shadow: true, flip: true, orb: { x: 0.116, y: 0.139, colour: 'cyan' } },
  { name: 'sidi', x: 392, y: 165, w: 154, h: 200, float: { px: 12, seconds: 3.2 } }, // flying over Pix: no shadow
  { name: 'cat', x: 143, y: 581, w: 228, h: 207, glow: true },
  // The right: the troll on the high cliff; on the cliff in front, a rat with a stone at the back and
  // Rocco at its edge; a rat on the slope below; every foot on the grass.
  { name: 'troll', x: 1475, y: 203, w: 188, h: 178, shadow: true, flip: true, pastEdge: 23, breathe: { amount: 0.025, seconds: 2.6, delay: 0 } },
  { name: 'rat-stone', x: 1529, y: 582, w: 110, h: 145, shadow: true, breathe: { amount: 0.03, seconds: 1.5, delay: 0.4 } },
  { name: 'rocco', x: 1288, y: 422, w: 215, h: 350, shadow: true, breathe: { amount: 0.02, seconds: 2.2, delay: 0.9, sway: 1.2 } },
  { name: 'rat-1', x: 1432, y: 703, w: 162, h: 150, shadow: true, breathe: { amount: 0.03, seconds: 1.3, delay: 0.2 } },
];

// Leaves drifting down from the trees at the sides, in the landscape's pixels: where each starts,
// how far it falls and drifts across, how long it takes, and when it first sets off.
export const HOME_LEAVES = [
  { x: 70, y: 60, fall: 430, drift: 120, seconds: 11, delay: 0 },
  { x: 1590, y: 40, fall: 380, drift: -140, seconds: 12.5, delay: 4 },
  { x: 230, y: 170, fall: 360, drift: 90, seconds: 10, delay: 7.5 },
];

// The menu's buttons, top to bottom: each picture's name and what it opens (see ui/adventureHome.js).
export const HOME_BUTTONS = [
  { name: 'play', action: 'play', label: 'Play', big: true },
  { name: 'levels', action: 'levels', label: 'Level select' },
  { name: 'story', action: 'story', label: 'Story' }, // the opening story again
  { name: 'settings', action: 'settings', label: 'Settings' },
  { name: 'achievements', action: 'achievements', label: 'Achievements' },
  { name: 'credits', action: 'credits', label: 'Credits' },
  { name: 'exit', action: 'exit', label: 'Exit' },
];

// The credits page, a line each.
export const CREDITS = [
  'Game and art direction: Dmitry Tkach',
  'Characters and home screen art: drawn with ChatGPT',
  'Levels: the World Tree Roots tileset, by CraftPix.net',
  'Enemies and gunners: the Gangsta Cats pack, by CraftPix.net',
  'The troll: the Troll Bosses pack, by CraftPix.net',
  'Code: written with Claude Code',
  'Made with Phaser',
];
