import './adventure-touch.css';
import { SIDI_BUTTON, sidiFramePath } from '../data/adventure/sidi.js';
import { TOUCH_ARROWS, TOUCH_BUTTONS, touchIcon } from '../data/adventure/touchButtons.js';
import { TouchFingers, nearestButton } from '../systems/adventure/touchFingers.js';
import { touchMode } from '../systems/adventure/touchMode.js';

// The touch buttons in a level (data/adventure/touchButtons.js): the arrows under the left thumb; jump, claw, dash and
// Sidi under the right. They're on the page, over the game's picture, so they're sharp, the right size for a thumb on any
// screen, and clear of a phone's notch. Any number of fingers work at once. The scene asks what's held, as it asks the keys.

const FACE_ON_BUTTON = 0.62; // how wide Sidi's face is, against her frame's cut-out, in px a px

export class AdventureTouchPad {
  // onPress(button): a button was pressed (its id).
  constructor({ onPress }) {
    this.fingers = new TouchFingers({ slides: TOUCH_ARROWS, onPress });
    this.root = document.createElement('div');
    this.root.className = 'touch-pad';
    this.root.hidden = true;
    this.buttons = {};
    const thumbs = Object.fromEntries(['left', 'right'].map((side) => {
      const thumb = document.createElement('div');
      thumb.className = `touch-thumb touch-thumb-${side}`;
      this.root.append(thumb);
      return [side, thumb];
    }));
    for (const { id, icon, name, thumb } of TOUCH_BUTTONS) {
      const button = document.createElement('div');
      button.className = `touch-button touch-${id}`;
      button.dataset.button = id;
      button.setAttribute('role', 'button');
      button.setAttribute('aria-label', name);
      if (icon) button.innerHTML = touchIcon(icon);
      thumbs[thumb].append(button);
      this.buttons[id] = button;
    }
    this.icon = 'claw';
    this.makeSidi();
    this.listen();
    document.body.append(this.root);
  }

  get on() {
    return touchMode.on;
  }

  held(button) {
    return this.on && this.fingers.held(button);
  }

  tapped(button) {
    return this.on && this.fingers.tapped(button);
  }

  settle() {
    this.fingers.settle();
  }

  /**
   * Each frame, played or not. playing: the buttons show. ladder: he's at a ladder. shooting: he has rounds to fire.
   * sidi: what she'd do now ("Bomb!"), or null.
   */
  update({ playing, ladder, shooting, sidi }) {
    const shown = playing && this.on;
    if (this.root.hidden === shown) {
      this.root.hidden = !shown;
      this.release();
    }
    if (!shown) return;
    this.show('up', ladder || this.fingers.held('up'));
    this.show('sidi', Boolean(sidi));
    if (sidi && this.sidiWord.textContent !== sidi) this.sidiWord.textContent = sidi;
    const icon = shooting ? 'shoot' : 'claw';
    if (icon !== this.icon) {
      this.icon = icon;
      this.buttons.fire.innerHTML = touchIcon(icon);
    }
  }

  /** Makes these buttons glow, for a tip about them; none: no glow. */
  glow(ids = []) {
    for (const [id, button] of Object.entries(this.buttons)) button.classList.toggle('glowing', ids.includes(id));
  }

  release() {
    this.fingers.release();
    this.light();
  }

  destroy() {
    this.stop.abort();
    this.root.remove();
  }

  show(id, on) {
    this.buttons[id].classList.toggle('away', !on);
  }

  // Her face, the same as on her button with keys (AdventureSidiButton.js), and what she'd do under it.
  makeSidi() {
    const { x, y, w, h } = SIDI_BUTTON.face;
    const face = document.createElement('span');
    face.className = 'touch-face';
    Object.assign(face.style, {
      width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px`, marginTop: `${-h / 2}px`, transform: `scale(${FACE_ON_BUTTON})`,
      backgroundImage: `url(${sidiFramePath('Stand', 1)})`, backgroundPosition: `${-x}px ${-y}px`,
    });
    this.sidiWord = document.createElement('span');
    this.sidiWord.className = 'touch-word';
    this.buttons.sidi.append(face, this.sidiWord);
  }

  listen() {
    const { root, fingers } = this;
    this.stop = new AbortController();
    const { signal } = this.stop;
    const press = (finger, target, x, y) => {
      let id = target.closest?.('[data-button]')?.dataset.button;
      if (!id) return;
      if (TOUCH_ARROWS.includes(id)) id = nearestButton(this.arrowSpots(), x, y); // between two arrows: the nearer
      fingers.down(finger, id);
    };
    const move = (finger, x, y) => {
      if (fingers.canSlide(finger)) fingers.slide(finger, nearestButton(this.arrowSpots(), x, y));
    };
    // Every touch event, wherever it happens, lists all the fingers on the screen now. So one whose lifting was never told
    // (the phone can lose it, and then the gun fired for ever) is let go by the next.
    for (const type of ['touchstart', 'touchend', 'touchcancel']) {
      window.addEventListener(type, (event) => {
        fingers.keep(Array.from(event.touches, (touch) => touch.identifier));
        this.light();
      }, { signal, capture: true, passive: true });
    }
    root.addEventListener('touchstart', (event) => {
      for (const { identifier, target, clientX, clientY } of event.changedTouches) press(identifier, target, clientX, clientY);
      this.light();
    }, { signal, passive: true });
    root.addEventListener('touchmove', (event) => {
      for (const { identifier, clientX, clientY } of event.changedTouches) move(identifier, clientX, clientY);
      this.light();
    }, { signal, passive: true });
    // A mouse, for trying them on a computer (?touch).
    const byMouse = (handle) => (event) => { if (event.pointerType === 'mouse') { handle(event); this.light(); } };
    root.addEventListener('pointerdown', byMouse((e) => press('mouse', e.target, e.clientX, e.clientY)), { signal });
    window.addEventListener('pointermove', byMouse((e) => move('mouse', e.clientX, e.clientY)), { signal });
    window.addEventListener('pointerup', byMouse(() => fingers.up('mouse')), { signal, capture: true });
    // The game's picture under them mustn't feel these touches, nor the page zoom, select or scroll with them.
    for (const type of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'contextmenu']) {
      root.addEventListener(type, (event) => { if (event.cancelable) event.preventDefault(); event.stopPropagation(); }, { signal, passive: false });
    }
    window.addEventListener('blur', () => this.release(), { signal });
    document.addEventListener('visibilitychange', () => this.release(), { signal }); // a phone may not say blur
  }

  // The middles of the arrows that show, on the page.
  arrowSpots() {
    return TOUCH_ARROWS.filter((id) => !this.buttons[id].classList.contains('away')).map((id) => {
      const { left, top, width, height } = this.buttons[id].getBoundingClientRect();
      return { button: id, x: left + width / 2, y: top + height / 2 };
    });
  }

  // The buttons under a finger, lit up.
  light() {
    const held = new Set(this.fingers.fingers.values());
    for (const [id, button] of Object.entries(this.buttons)) button.classList.toggle('pressed', held.has(id));
  }
}
