// How the Stone Golem behaves (data/adventure/golem.js), moment by moment. Plain code, no Phaser, so tests can play him;
// the game shows him with systems/adventure/AdventureGolem.js.
//
// His states, in order: 'hidden' in his mirror, 'cracking' it, 'burst' out of it; then round and round: 'walk' after Pix (or 'punch', if
// he's near), 'ready', 'charge', 'crash' (into the room's end), 'thrown', 'dizzy'. Once the puzzle's solved (finish): 'fall', then 'gone'.

const HARMLESS = new Set(['hidden', 'cracking', 'ready', 'crash', 'thrown', 'dizzy', 'fall', 'gone']);

export class GolemBrain {
  /**
   * mirrors: [{ x, half }] each one's middle and half its width (px). home: the one he waits in, by number.
   * left, right: how far he may go, his middle (px).
   */
  constructor(rules, { mirrors, home, left, right }) {
    Object.assign(this, { rules, mirrors, home, left, right });
    this.whole = new Set(mirrors.keys());
    this.x = mirrors[home].x;
    this.facing = -1;
    this.moving = false;
    this.upMs = 0; // how long Pix has been up out of his reach
    this.go('hidden');
  }

  // One of the numbers in his rules, for how angry he is: how many mirrors he has broken since he came out.
  angry(numbers) {
    const broken = this.mirrors.length - this.whole.size - 1;
    return numbers[Math.min(numbers.length - 1, Math.max(0, broken))];
  }

  /** The puzzle's solved: he falls apart. Gives what happened, as update does. */
  finish() {
    if (['fall', 'gone'].includes(this.state)) return [];
    this.go('fall');
    return [{ falls: true }];
  }

  go(state) {
    this.state = state;
    this.ms = 0; // since this state began
  }

  /**
   * Each frame. cat: { x, up }: his middle, and how high his feet are over the floor (px).
   * Gives what happened, as a list: { crack: mirror }, { breaks: mirror }, { wall: true }, { ready: true }, { charge: true },
   * { slam: true } (his punch lands; with quake: true, it shakes the roof over Pix), { falls: true }, { gone: true }.
   */
  update(ms, cat) {
    this.ms += ms;
    this.moving = false;
    const { rules: r } = this;
    switch (this.state) {
      case 'hidden':
        if (Math.abs(cat.x - this.x) > r.wakeWithin) return [];
        this.go('cracking');
        return [{ crack: this.home }];
      case 'cracking':
        this.face(cat);
        if (this.ms < r.crackMs) return [];
        this.go('burst');
        this.whole.delete(this.home);
        return [{ breaks: this.home }];
      case 'burst': return this.after(r.burstMs, 'walk');
      case 'walk': return this.walk(ms, cat);
      case 'punch': {
        const lands = this.ms >= r.punch.from && this.ms - ms < r.punch.from;
        if (this.ms >= r.punch.ms) this.go('walk');
        return lands ? [{ slam: true, ...(this.quake ? { quake: true } : {}) }] : [];
      }
      case 'ready':
        if (this.ms < this.angry(r.readyMs)) return [];
        this.stopAt = null;
        this.go('charge');
        return [{ charge: true }];
      case 'charge': return this.charge(ms);
      case 'crash': return this.after(r.crashMs, 'thrown');
      case 'thrown': return this.after(r.thrownMs, 'dizzy');
      case 'dizzy':
        return this.after(this.dizzyMs, 'walk');
      case 'fall':
        if (this.ms < r.fallMs + r.pileMs) return [];
        this.go('gone');
        return [{ gone: true }];
      default: return [];
    }
  }

  after(ms, next) {
    if (this.ms >= ms) this.go(next);
    return [];
  }

  face(cat) {
    if (Math.abs(cat.x - this.x) > 1) this.facing = Math.sign(cat.x - this.x);
  }

  // After Pix, along the floor, wherever he is, but he only charges or punches while Pix is down there with him.
  walk(ms, cat) {
    const { rules: r } = this;
    const away = Math.abs(cat.x - this.x);
    if (away > r.walk.near) this.face(cat);
    this.upMs = cat.up < r.level ? 0 : this.upMs + ms;
    if (this.upMs >= r.quake.after) {
      this.upMs = 0;
      this.quake = true;
      this.go('punch');
      return [];
    }
    if (cat.up < r.level) {
      if (this.ms >= this.angry(r.walk.ms)) {
        this.face(cat);
        this.go('ready');
        return [{ ready: true }];
      }
      // Not through a mirror: he'd stand there punching, and never charge.
      if (away < r.punch.within && this.mirrorMet(cat.x) === null) {
        this.face(cat);
        this.quake = false;
        this.go('punch');
        return [];
      }
    }
    if (away <= r.walk.near) return [];
    const x = this.within(this.x + this.facing * r.walk.speed * (ms / 1000));
    if (this.mirrorMet(x) !== null) return []; // he doesn't walk through one: he waits in front of it, to charge
    this.moving = x !== this.x;
    this.x = x;
    return [];
  }

  charge(ms) {
    const { rules: r } = this;
    const x = this.x + this.facing * this.angry(r.charge.speed) * (ms / 1000);
    const mirror = this.stopAt === null ? this.mirrorMet(x) : null;
    this.moving = true;
    if (mirror !== null) {
      this.whole.delete(mirror);
      this.stopAt = this.within(this.mirrors[mirror].x + this.facing * r.through);
      return [{ breaks: mirror }];
    }
    // Through a mirror: he stumbles on a little, still hurting, then he's dizzy.
    if (this.stopAt !== null) {
      const there = (x - this.stopAt) * this.facing >= 0;
      this.x = there ? this.stopAt : x;
      if (!there) return [];
      this.dizzyMs = this.angry(r.dizzyMs.mirror);
      this.go('dizzy');
      return [];
    }
    this.x = this.within(x);
    if (this.x === x) return [];
    this.dizzyMs = this.angry(r.dizzyMs.wall);
    this.go('crash');
    return [{ wall: true }];
  }

  within(x) {
    return Math.min(this.right, Math.max(this.left, x));
  }

  // The whole mirror ahead of him he'd touch at x, by number, or null.
  mirrorMet(x) {
    for (const i of this.whole) {
      const ahead = (this.mirrors[i].x - this.x) * this.facing;
      if (ahead > 0 && (this.mirrors[i].x - x) * this.facing <= this.mirrors[i].half + this.rules.body.half) return i;
    }
    return null;
  }

  /** Where touching him hurts now ({ left, right, top, bottom }, px), his feet on `floor`; or null. */
  hurts(floor) {
    const { body, punch } = this.rules;
    if (HARMLESS.has(this.state)) return null;
    if (this.state === 'punch') {
      if (this.ms < punch.from || this.ms > punch.to) return null;
      const front = this.x + this.facing * punch.reach;
      return { left: Math.min(this.x, front), right: Math.max(this.x, front), top: floor - punch.up, bottom: floor };
    }
    return { left: this.x - body.half, right: this.x + body.half, top: floor - body.height, bottom: floor };
  }
}

// How far the walls keep his middle from the ends of his floor (px).
const FROM_END = 80;

/** A golem's brain for a level's golem and the mirrors of its puzzle. */
export function golemFor(rules, { mirror, cols: [from, to] }, mirrors, tile, mirrorCols) {
  const places = mirrors.map(({ col }) => ({ x: (col + mirrorCols / 2) * tile, half: (mirrorCols / 2) * tile * 0.5 }));
  return new GolemBrain(rules, { mirrors: places, home: mirror, left: from * tile + FROM_END, right: (to + 1) * tile - FROM_END });
}
