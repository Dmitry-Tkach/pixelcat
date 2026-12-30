// When the resonance crystals ring, and how their waves run (data/adventure/resonance.js). Plain code, no Phaser: they're
// shown by AdventureResonance.js.
import { RESONANCE } from '../../data/adventure/resonance.js';
import { TILE } from '../adventureMap.js';

const FLOORS = '#=-', WALLS = '#BX?';

/** How far a wave can run from a crystal along its floor, as x in px: to a wall, an edge, or `cells` away. dir: -1 or 1. */
export function waveEnd(map, { col, row }, dir, cells = RESONANCE.wave.cells) {
  let last = col;
  for (let i = 1; i <= cells; i++) {
    const c = col + dir * i;
    if (map[row]?.[c] === undefined || WALLS.includes(map[row][c]) || !FLOORS.includes(map[row + 1]?.[c] ?? ' ')) break;
    last = c;
  }
  return (last + (dir > 0 ? 1 : 0)) * TILE;
}

// One crystal and its waves.
export class Resonator {
  constructor(def, map, rules = RESONANCE) {
    Object.assign(this, { def, rules });
    this.x = (def.col + 0.5) * TILE;
    this.floor = (def.row + 1) * TILE;
    this.periodMs = def.periodMs ?? rules.periodMs;
    this.ms = (def.phaseMs ?? 0) % this.periodMs; // since it last rang
    this.ends = { [-1]: waveEnd(map, def, -1), 1: waveEnd(map, def, 1) };
    this.due = []; // waves of this ring still to come: ms until each
    this.waves = [];
    this.rung = false;
  }

  get state() {
    if (this.rung && this.ms < this.rules.ringMs) return 'ringing';
    return this.ms >= this.periodMs - this.rules.fillMs ? 'filling' : 'quiet';
  }

  /** How full of light it is (0 to 1). */
  get filled() {
    return Math.max(0, 1 - (this.periodMs - this.ms) / this.rules.fillMs);
  }

  /** Moves on by `ms`. What happened: { fills: true }, { rings: true }. */
  update(ms) {
    const was = this.state, events = [];
    const { wave, gapMs } = this.rules;
    for (const w of this.waves) w.x += (w.dir * wave.speed * ms) / 1000;
    this.ms += ms;
    if (this.ms >= this.periodMs) {
      this.ms -= this.periodMs;
      this.rung = true;
      this.due.push(...Array.from({ length: this.def.rings ?? 1 }, (_, i) => i * gapMs));
      events.push({ rings: true });
    } else if (this.state === 'filling' && was !== 'filling') events.push({ fills: true });
    for (const left of this.due) if (left <= 0) for (const dir of [-1, 1]) this.waves.push({ dir, x: this.x + dir * wave.from });
    this.due = this.due.filter((left) => left > 0).map((left) => left - ms);
    this.waves = this.waves.filter((w) => this.strength(w) > 0);
    return events;
  }

  /** How much of a wave is left (0 to 1): it sinks away at the end of its way. */
  strength({ dir, x }) {
    return Math.min(1, Math.max(0, ((this.ends[dir] - x) * dir) / this.rules.wave.fadePx));
  }

  /** Where a wave hurts, as a box in px, or null. */
  hurtBox(w) {
    if (this.strength(w) < 0.5) return null;
    const { back, front, tall } = this.rules.wave.hurts;
    const [a, b] = [w.x - w.dir * back, w.x - w.dir * front];
    return { left: Math.min(a, b), right: Math.max(a, b), top: this.floor - tall, bottom: this.floor };
  }
}

/** Whether something growing in a cell would stand on a crystal's place. */
export const byResonators = (resonators, col, row) => resonators.some((r) => r.row === row && Math.abs(r.col - col) <= 1);

/** What's wrong with a level's resonance crystals, as messages. */
export function resonanceProblems(level, rules = RESONANCE) {
  const errors = [];
  for (const [i, def] of (level.resonators ?? []).entries()) {
    const name = `resonance crystal ${i + 1}`;
    if (level.map[def.row]?.[def.col] !== '.' || !FLOORS.includes(level.map[def.row + 1]?.[def.col] ?? ' ')) { errors.push(`${name} isn't standing on a floor`); continue; }
    if ([-1, 1].every((dir) => Math.abs(waveEnd(level.map, def, dir) - (def.col + 0.5) * TILE) < rules.wave.from + rules.wave.fadePx)) errors.push(`${name} has no floor for its waves to run on`);
    if ((def.periodMs ?? rules.periodMs) < rules.fillMs + rules.ringMs + ((def.rings ?? 1) - 1) * rules.gapMs) errors.push(`${name} rings too often`);
  }
  return errors;
}
