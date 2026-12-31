import { TILE } from '../adventureMap.js';
import { thornLanding, throwArc } from './thornThrow.js';

// A hit on thorns throws the cat off them, onto safe ground (thornThrow.js says where). While he flies he isn't steered,
// and nothing stops him: a pit's wall must not drop him back in.

export class AdventureThornThrow {
  // spikes: a Set of 'col,row'. solids: the blocks and doors that aren't in the map's tiles.
  constructor(scene, cat, { layout, spikes, solids }) {
    Object.assign(this, { scene, cat, layout, spikes, solids });
    this.arc = null;
    this.stoodX = cat.x;
  }

  get active() {
    return Boolean(this.arc);
  }

  /** Each frame he moves by himself: remembers where he last stood safely. */
  watch() {
    const { cat } = this;
    if (!cat.onGround) return;
    const { center, bottom } = cat.body;
    if (!this.spikes.has(`${Math.floor(center.x / TILE)},${Math.floor((bottom - 1) / TILE)}`)) this.stoodX = center.x;
  }

  /** Throws him off the thorns at this cell. */
  start({ col, row }) {
    const { cat } = this;
    const { body } = cat;
    const from = { x: cat.x, feet: body.bottom };
    cat.endSlide();
    const to = thornLanding(this.layout, this.spikes, { col, row }, this.stoodX, (spot) => this.free(spot));
    this.feetBelow = (body.offset.y + body.sourceHeight - cat.displayOriginY) * cat.scaleY; // his feet, under his middle
    this.arc = throwArc(from, to, body.gravity.y);
    this.time = 0;
    cat.moveVelocity = 0;
    cat.slideQueued = false;
    cat.jumpBufferMs = 0;
    cat.setFlipX(to.x > from.x); // blown backwards: he faces what hit him
    body.setAllowGravity(false);
    body.checkCollision.none = true;
    this.place(from);
  }

  update(ms) {
    this.time += ms;
    this.place(this.arc.at(this.time));
    if (this.time >= this.arc.ms) this.end();
  }

  place({ x, feet }) {
    this.cat.body.reset(x, feet - this.feetBelow);
  }

  /** Landed, or something else took him first (a fall, a door, the level's end). */
  end() {
    if (!this.arc) return;
    this.arc = null;
    this.cat.body.checkCollision.none = false;
    this.cat.body.setAllowGravity(true);
    this.cat.hurtMs = 0; // his hurt pose ends as he lands
  }

  // Whether no block or closed door stands there.
  free({ x, feet }) {
    const { halfWidth, height } = this.cat.body;
    return !this.solids.some(({ body }) => body?.enable && x + halfWidth > body.left && x - halfWidth < body.right
      && feet - 2 > body.top && feet - height < body.bottom);
  }
}
