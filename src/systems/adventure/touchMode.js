// Whether the player plays by touch or with a keyboard: the touch buttons, their tips and the bigger screen buttons show only
// by touch. It starts as the device suggests (a phone's or tablet's main pointer is a finger), and follows what he uses: a
// finger on the screen turns touch on, a key turns it off. While developing, ?touch keeps it on, for trying it with a mouse.

export class TouchMode {
  // coarse: the device's main pointer is a finger. forced: always on.
  constructor({ coarse = false, forced = false } = {}) {
    this.forced = forced;
    this.on = coarse || forced;
    this.listeners = new Set();
  }

  /** The player used a finger ('touch') or a key ('key'). */
  used(what) {
    const on = this.forced || what === 'touch';
    if (on === this.on) return;
    this.on = on;
    for (const listener of this.listeners) listener(on);
  }

  /** Calls `listener(on)` each time it changes. Gives a function that stops it. */
  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

const inBrowser = typeof window !== 'undefined' && typeof window.matchMedia === 'function';

/** The game's one touch mode. */
export const touchMode = new TouchMode(inBrowser ? {
  coarse: window.matchMedia('(pointer: coarse)').matches,
  forced: Boolean(import.meta.env?.DEV) && new URLSearchParams(window.location.search).has('touch'),
} : {});

if (inBrowser) {
  window.addEventListener('pointerdown', (event) => { if (event.pointerType === 'touch') touchMode.used('touch'); }, { capture: true });
  window.addEventListener('keydown', () => touchMode.used('key'), { capture: true });
}
