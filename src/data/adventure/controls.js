// The adventure's keys, for the controls card in the menus (ui/adventureControlsCard.js: the pause
// menu's and the settings' "How to play"). Each row: the keys (as the game shows them, keycaps.js), the
// other keys that do the same (`or`), what it does, and a word more (`note`). The tutorial's tips
// (data/adventure/tutorial.js) teach the same keys while playing. By touch, the card shows the touch buttons instead
// (data/adventure/touchButtons.js, TOUCH_CONTROLS).
export const ADVENTURE_CONTROLS = [
  { keys: ['←', '→'], or: ['A', 'D'], does: 'Run' },
  { keys: ['Space'], or: ['↑', 'W'], does: 'Jump', note: 'again in the air to jump higher' },
  { keys: ['↑', '↓'], or: ['W', 'S'], does: 'Climb ladders' },
  { keys: ['↓'], or: ['S'], does: 'Slide', note: 'or dive, in the air' },
  { keys: ['Shift'], does: 'Dash' },
  { keys: ['X'], does: 'Claw swipe', note: 'with the minigun: shoot, hold for a burst' },
  { keys: ['Q'], or: ['1', '2', '3', '4', '5'], does: 'Change rounds' },
  { keys: ['E'], does: 'Call Sidi', note: 'where she can help' },
  { keys: ['Esc'], or: ['P'], does: 'Menu' },
];

/** The card as plain lines (for a screen reader, and for the tests): "Space (or ↑, W): Jump, again in the air...". */
export const controlsLines = () => ADVENTURE_CONTROLS.map(({ keys, or, does, note }) =>
  `${keys.join(' ')}${or ? ` (or ${or.join(', ')})` : ''}: ${does}${note ? `, ${note}` : ''}`);
