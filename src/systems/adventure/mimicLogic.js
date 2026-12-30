// The monster chest's steps (data/adventure/mimic.js), as plain code so tests can follow it; entities/AdventureMimic.js plays them.
//   asleep    a chest, till Pix is near.          waking    opening its eyes, standing up.
//   squat     about to hop.  hopping  in the air.  landed    a moment on the ground.
//   windup    leaning back, his warning.  leaping  springing at him, mouth open.  snapping  its lid comes down.
//   resting   shut, for a moment.                 settling  sitting down again, back to asleep.
import { MIMIC, MIMIC_FRAMES } from '../../data/adventure/mimic.js';

const TAKEOFF_MS = 60; // it's been off the ground at least this long before it can have landed

export class Mimic {
  constructor(rules = MIMIC) {
    Object.assign(this, { rules, state: 'asleep', ms: 0, lostMs: 0 });
  }

  /** How long its step lasts, or null for one that ends by itself (asleep, or in the air). */
  get length() {
    const { wakeMs, hop, bite, restMs } = this.rules;
    return { waking: wakeMs, settling: wakeMs, squat: hop.squatMs, landed: hop.landMs, windup: bite.windupMs, snapping: bite.snapMs, resting: restMs }[this.state] ?? null;
  }

  get inAir() { return this.state === 'hopping' || this.state === 'leaping'; }

  /** Whether it's still a chest to anyone looking: nothing touches it, nor it them. */
  get disguised() { return ['asleep', 'waking', 'settling'].includes(this.state); }

  /** The picture that shows it now (MIMIC_FRAMES). */
  get frame() {
    if (this.state === 'asleep') return 'wake-0';
    const back = this.state === 'settling';
    const frames = MIMIC_FRAMES[back ? 'waking' : this.state];
    const over = this.length ?? (2 * this.rules.hop.up * 1000) / 2645; // in the air: about as long as its hop
    const i = Math.min(frames.length - 1, Math.floor((frames.length * this.ms) / over));
    return frames[back ? frames.length - 1 - i : i];
  }

  /**
   * Moves on by `ms`. across, level: how far Pix is, in px, along and up or down (always 0 or more); onGround: whether it stands.
   * Returns what it does now: { turns: true } to face him, { jumps: { speed, up } }, { snaps: true }, { wakes: true }.
   */
  update(ms, { across, level, onGround }) {
    const { wakes, bite, hop, loses } = this.rules;
    this.ms += ms;
    this.lostMs = across > loses.across || level > wakes.level ? this.lostMs + ms : 0;
    if (this.state === 'asleep') {
      return across < wakes.across && level < wakes.level ? this.to('waking', { wakes: true, turns: true }) : {};
    }
    if (this.inAir) {
      if (!onGround || this.ms < TAKEOFF_MS) return {};
      return this.state === 'leaping' ? this.to('snapping', { snaps: true }) : this.to('landed');
    }
    if (this.ms < this.length) return {};
    switch (this.state) {
      case 'settling': return this.to('asleep');
      case 'squat': return this.to('hopping', { jumps: { speed: hop.speed, up: hop.up } });
      case 'windup': return this.to('leaping', { jumps: { speed: bite.speed, up: bite.up } });
      case 'snapping': return this.to('resting');
      default: // it has woken, landed or rested: what now?
        if (this.lostMs > loses.afterMs) return this.to('settling');
        return this.to(across < bite.sees && level < wakes.level ? 'windup' : 'squat', { turns: true });
    }
  }

  to(state, does = {}) {
    this.state = state;
    this.ms = 0;
    return does;
  }
}
