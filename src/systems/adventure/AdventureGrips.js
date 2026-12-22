// Everything Pix hangs from, as one: the zip lines (AdventureRopes.js), the swinging ropes
// (AdventureSwings.js), and whatever comes next (chains, vines...). Each has the same few calls:
// `hanging`, update(ms, { canGrab, still }), hop() (Jump), drop() (Down) and release() (he's hurt,
// or the level ends). The scene asks this one list, so a new thing to hang from is added here, not
// all through the scene.
export class AdventureGrips {
  constructor(list) {
    this.list = list;
  }

  /** Whether he hangs from any of them. */
  get hanging() {
    return this.list.some((grip) => grip.hanging);
  }

  // The one he hangs from, or null.
  get holder() {
    return this.list.find((grip) => grip.hanging) ?? null;
  }

  // Each, every frame. He can catch only one thing at a time: once he hangs from one, the others
  // can't catch him.
  update(ms, { canGrab, still }) {
    for (const grip of this.list) grip.update(ms, { canGrab: canGrab && !this.hanging, still });
  }

  hop() {
    this.holder?.hop();
  }

  drop() {
    this.holder?.drop();
  }

  release() {
    for (const grip of this.list) grip.release();
  }
}
