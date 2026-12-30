// The adventure's tutorial (the owner's choice, 2026-12-26): useful keys taught while playing, as
// the best platformers do, with no page to read. When a key is first useful, Sidi says what it does in
// a speech bubble, and the key's picture floats over Pix's head until he presses it. A key he has
// pressed is learned (kept in the browser, apart from the levels' progress), and never shown again.
// systems/adventure/tutorialTips.js decides when; systems/adventure/AdventureTutorial.js shows them.
// All the keys are on the controls card too (data/adventure/controls.js), in the menus.
//
// A tip: { id, keys, codes, say, when }.
//   keys: the key pictures shown, in a row (the label on each: a letter, 'Space', '←').
//   hold: shows "hold" under the keys, for a key to keep pressed.
//   codes: the keys (KeyboardEvent.code) that count as using it: any of them learns it.
//   say: Sidi's line.
//   touch: the same for a phone or tablet: { buttons, say }: the touch buttons that glow instead of the keys' pictures
//     (data/adventure/touchButtons.js), any of which learns it ('swap': a tap on his rounds), and her line.
//   when: what brings it on, the first time it's true in a level:
//     start: as the level starts (after TUTORIAL.startMs);
//     level, cols: Pix is between these columns of that level (its place, any height);
//     enemyNear: an enemy is within TUTORIAL.enemyNear tiles of him;
//     armed: he has the minigun; ammoKinds: he carries this many kinds of rounds or more;
//     sidiHelp: Sidi's help button shows (she can help here).

export const TUTORIAL_KEY = 'cat-escape-adventure-tips';

// Timing and placing. Times in ms; sizes in screen px.
export const TUTORIAL = {
  startMs: 1200, // the first tip waits this long into the level
  showMs: 7000, // a tip not acted on goes after this long (it comes back the next time it's useful)
  gapMs: 900, // between one tip and the next
  enemyNear: 6, // tiles
  above: 26, // the keys' bottom, this far over Pix's head
};

const ARROWS = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'];
const JUMP = ['Space', 'ArrowUp', 'KeyW'];

export const TUTORIAL_TIPS = [
  { id: 'run', keys: ['←', '→'], codes: ARROWS, say: 'Run with the arrow keys, Pix!', touch: { buttons: ['left', 'right'], say: 'Run with the arrows, Pix!' }, when: { start: true } },
  { id: 'jump', keys: ['Space'], codes: JUMP, say: 'Jump with Space!', touch: { buttons: ['jump'], say: 'Jump with the big button!' }, when: { level: 'wood-1', cols: [8, 11] } },
  { id: 'claw', keys: ['X'], codes: ['KeyX'], say: 'Swipe at it with X!', touch: { buttons: ['fire'], say: 'Swipe at it with your claws!' }, when: { enemyNear: true } },
  { id: 'climb', keys: ['↑', '↓'], codes: ['ArrowUp', 'KeyW', 'ArrowDown', 'KeyS'], say: 'Climb the ladder with up and down!', touch: { buttons: ['up', 'down'], say: 'Climb the ladder with up and down!' }, when: { level: 'wood-1', cols: [29, 31] } },
  { id: 'doubleJump', keys: ['Space', 'Space'], codes: JUMP, say: 'Press Space again in the air to jump higher!', touch: { buttons: ['jump'], say: 'Jump again in the air to go higher!' }, when: { level: 'wood-1', cols: [35, 37] } },
  { id: 'shoot', keys: ['X'], hold: true, codes: ['KeyX'], say: 'The minigun! Hold X to shoot!', touch: { buttons: ['fire'], say: 'The minigun! Hold the button to shoot!' }, when: { armed: true } },
  { id: 'dash', keys: ['Shift'], codes: ['ShiftLeft', 'ShiftRight'], say: 'Dash ahead with Shift!', touch: { buttons: ['dash'], say: 'Dash ahead!' }, when: { level: 'wood-1', cols: [50, 54] } },
  { id: 'swap', keys: ['Q'], codes: ['KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'], say: 'Change your rounds with Q!', touch: { buttons: ['swap'], say: 'Tap your rounds to change them!' }, when: { ammoKinds: 2 } },
  { id: 'sidi', keys: ['E'], codes: ['KeyE'], say: "Press E, and I'll help!", touch: { buttons: ['sidi'], say: "Tap my face, and I'll help!" }, when: { sidiHelp: true } },
];
