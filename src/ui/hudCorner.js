import { TOUCH_HUD } from '../data/adventure/touchButtons.js';
import { touchMode } from '../systems/adventure/touchMode.js';
import { screenInsets } from './screenInsets.js';

// The top left corner of the screen in a level: hearts, Sidi's energy, coins, crystals, keys and rounds. Each is given
// its place as on a computer; this puts them all clear of a phone's notch, and bigger by touch.

/** Where a corner's things start and how big they are: { x, y, s }, from the covered edges and whether it's by touch. */
export const cornerPlace = (insets, touch) => ({ x: insets.left, y: insets.top, s: touch ? TOUCH_HUD.scale : 1 });

export class HudCorner {
  constructor() {
    this.things = new Map(); // object → its place and size as on a computer
    this.at = cornerPlace(screenInsets(), touchMode.on);
  }

  /** How much bigger than on a computer things are now. */
  get s() {
    return this.at.s;
  }

  /** Takes in an object, placed and sized as on a computer. Gives it back. */
  add(object) {
    this.things.set(object, { x: object.x, y: object.y, scale: object.scaleX });
    this.place(object);
    return object;
  }

  /** Moves one of its objects to (x, y), as on a computer. */
  move(object, x, y) {
    Object.assign(this.things.get(object), { x, y });
    this.place(object);
  }

  /** A place (x, y) as on a computer, where it is on this screen. */
  point(x, y) {
    const { at } = this;
    return { x: at.x + x * at.s, y: at.y + y * at.s };
  }

  /** The window or the way of playing changed. */
  layout() {
    this.at = cornerPlace(screenInsets(), touchMode.on);
    for (const object of this.things.keys()) this.place(object);
  }

  place(object) {
    const { x, y, scale } = this.things.get(object);
    const at = this.point(x, y);
    object.setPosition(at.x, at.y).setScale(scale * this.s);
    if (object.setResolution && object.style.resolution !== this.s) object.setResolution(this.s); // words stay sharp when bigger
  }
}
