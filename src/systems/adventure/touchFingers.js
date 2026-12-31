// The fingers on the touch buttons (ui/AdventureTouchPad.js): which button each holds, and which were just pressed. Plain
// code, without the page, so it can be tested. A finger on an arrow may slide to another arrow without lifting, as
// thumbs do; a finger on any other button stays on that one until it lifts.

export class TouchFingers {
  // slides: the buttons a finger can slide between. onPress(button): called as each is pressed.
  constructor({ slides, onPress = () => {} }) {
    this.slides = new Set(slides);
    this.onPress = onPress;
    this.fingers = new Map(); // finger id → the button it holds
    this.pressed = new Set(); // pressed since the last settle()
  }

  down(id, button) {
    this.fingers.set(id, button);
    this.press(button);
  }

  /** The finger moved, and is now nearest to `button`, one of those it can slide between. */
  slide(id, button) {
    const holds = this.fingers.get(id);
    if (!this.slides.has(holds) || !this.slides.has(button) || holds === button) return;
    this.fingers.set(id, button);
    this.press(button);
  }

  up(id) {
    this.fingers.delete(id);
  }

  /** Only these fingers are still on the screen: any other has lifted, even if nothing said so. */
  keep(ids) {
    const there = new Set(ids);
    for (const id of this.fingers.keys()) if (!there.has(id)) this.fingers.delete(id);
  }

  press(button) {
    this.pressed.add(button);
    this.onPress(button);
  }

  /** Whether a finger's on it, or tapped it since the last frame, however short the tap. */
  held(button) {
    return this.pressed.has(button) || [...this.fingers.values()].includes(button);
  }

  /** Whether it was just pressed. */
  tapped(button) {
    return this.pressed.has(button);
  }

  canSlide(id) {
    return this.slides.has(this.fingers.get(id));
  }

  /** The end of a frame: what was pressed has been dealt with. */
  settle() {
    this.pressed.clear();
  }

  /** Every finger off: the game paused, or its window left. */
  release() {
    this.fingers.clear();
    this.pressed.clear();
  }
}

/** Of `spots` ([{ button, x, y }], their middles), the one nearest to a finger at (x, y). */
export function nearestButton(spots, x, y) {
  let best = null, least = Infinity;
  for (const spot of spots) {
    const away = Math.hypot(spot.x - x, spot.y - y);
    if (away < least) { least = away; best = spot.button; }
  }
  return best;
}
