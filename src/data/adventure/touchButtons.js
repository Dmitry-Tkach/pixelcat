// The touch buttons, for phones and tablets (the owner's choice, 2026-12-30: arrows in circles, drawn in code). Ink-blue
// circles with a gold rim and cream pictures, as the story's boxes. ui/AdventureTouchPad.js shows them, adventure-touch.css
// places them; the "How to play" card shows the same pictures.

// Each picture, drawn in a 48 x 48 square: strokes in the button's colour, unless a shape says it's filled.
const arrow = (turn) => `<path transform="rotate(${turn} 24 24)" d="M35 24H14M22 14 12 24l10 10"/>`;
export const TOUCH_ICONS = {
  left: arrow(0),
  up: arrow(90),
  right: arrow(180),
  down: arrow(270),
  // Up off the ground.
  jump: '<path d="M24 33V11M14 20 24 10l10 10M13 40h22"/>',
  // Three claw marks.
  claw: '<path d="M15 11c1 9-1 18-6 26M27 10c1 10-1 20-6 29M39 11c1 9-1 18-6 26"/>',
  // A gun's sight.
  shoot: '<circle cx="24" cy="24" r="11"/><path d="M24 7v9M24 32v9M7 24h9M32 24h9"/><circle cx="24" cy="24" r="1.5"/>',
  // Rushing ahead, the wind behind.
  dash: '<path d="M24 13l11 11-11 11M34 13l11 11-11 11M3 16h11M7 24h13M3 32h11"/>',
};

/** One of the pictures, as an SVG for the page. */
export const touchIcon = (name) => `<svg viewBox="0 0 48 48" aria-hidden="true">${TOUCH_ICONS[name]}</svg>`;

// The buttons: `id` (what it does), its picture, its name for a screen reader, and the thumb it's for. Climbing up
// shows only at a ladder, and Sidi's only where she can help.
export const TOUCH_BUTTONS = [
  { id: 'left', icon: 'left', name: 'Run left', thumb: 'left' },
  { id: 'right', icon: 'right', name: 'Run right', thumb: 'left' },
  { id: 'down', icon: 'down', name: 'Slide, or climb down', thumb: 'left' },
  { id: 'up', icon: 'up', name: 'Climb up', thumb: 'left' },
  { id: 'jump', icon: 'jump', name: 'Jump', thumb: 'right' },
  { id: 'fire', icon: 'claw', name: 'Claw, or shoot', thumb: 'right' },
  { id: 'dash', icon: 'dash', name: 'Dash', thumb: 'right' },
  { id: 'sidi', icon: null, name: 'Call Sidi', thumb: 'right' },
];

// The arrows: a thumb slides from one to another without lifting.
export const TOUCH_ARROWS = ['left', 'right', 'up', 'down'];

// The screen's own things (hearts, coins, rounds, the menu button), bigger by touch: a phone's screen is small, and a
// finger needs more room than a pointer.
export const TOUCH_HUD = { scale: 1.25, menuButton: 1.6, skip: 1.7 };

// The "How to play" card's rows by touch (the keys' are controls.js): pictures, what it does, and a word more.
export const TOUCH_CONTROLS = [
  { icons: ['left', 'right'], does: 'Run' },
  { icons: ['jump'], does: 'Jump', note: 'again in the air to jump higher' },
  { icons: ['up', 'down'], does: 'Climb ladders' },
  { icons: ['down'], does: 'Slide', note: 'or dive, in the air' },
  { icons: ['dash'], does: 'Dash' },
  { icons: ['claw'], does: 'Claw swipe' },
  { icons: ['shoot'], does: 'Shoot', note: 'with the minigun: hold for a burst' },
  { words: 'Your rounds', does: 'Change rounds', note: 'tap the kind you want' },
  { words: "Sidi's face", does: 'Call Sidi', note: 'where she can help' },
];
