// The controls card: every key of the adventure (data/adventure/controls.js) in a picture, each as the
// keycap the tutorial's tips show over Pix (systems/adventure/keycaps.js), what it does beside it. For
// the overlay's content: the pause menu's and the settings' "How to play".
import './adventure-controls.css';
import { ADVENTURE_CONTROLS, controlsLines } from '../data/adventure/controls.js';
import { KEYCAP, cssColour, keycapWidth } from '../systems/adventure/keycaps.js';

// One key, as an element styled from KEYCAP, so it matches the tips. `small`: the "or" keys, smaller.
function keycap(label, small = false) {
  const key = document.createElement('kbd');
  key.className = `controls-key${small ? ' small' : ''}`;
  key.textContent = label;
  key.style.setProperty('--key-width', `${keycapWidth(label)}px`);
  return key;
}

/** The card, as an element. */
export function controlsCard() {
  const card = document.createElement('div');
  card.className = 'controls-card';
  card.setAttribute('aria-label', controlsLines().join('. '));
  Object.entries({
    '--key-face': cssColour(KEYCAP.face), '--key-side': cssColour(KEYCAP.side), '--key-edge': cssColour(KEYCAP.edge),
    '--key-text': KEYCAP.text, '--key-height': `${KEYCAP.height}px`, '--key-depth': `${KEYCAP.depth}px`,
    '--key-radius': `${KEYCAP.radius}px`, '--key-font': KEYCAP.font, '--key-font-size': `${KEYCAP.fontSize}px`,
  }).forEach(([name, value]) => card.style.setProperty(name, value));
  for (const { keys, or, does, note } of ADVENTURE_CONTROLS) {
    const row = document.createElement('div');
    row.className = 'controls-row';
    const caps = document.createElement('span');
    caps.className = 'controls-keys';
    caps.append(...keys.map((k) => keycap(k)));
    if (or) {
      const also = document.createElement('span');
      also.className = 'controls-or';
      also.append('or', ...or.map((k) => keycap(k, true)));
      caps.append(also);
    }
    const what = document.createElement('span');
    what.className = 'controls-does';
    const name = document.createElement('strong');
    name.textContent = does;
    what.append(name);
    if (note) {
      const small = document.createElement('small');
      small.textContent = note;
      what.append(small);
    }
    row.append(caps, what);
    card.append(row);
  }
  return card;
}
