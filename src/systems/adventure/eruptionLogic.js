// When the crystal eruptions come up, and whom they touch (data/adventure/eruption.js). Plain code, no Phaser: they're shown
// by AdventureEruptions.js.
import { SOIL_ROWS } from '../../data/adventure/eruption.js';
import { TILE } from '../adventureMap.js';

/** How long a patch takes, from its first glow to breaking. */
export const patchMs = (rules) => rules.warnMs + rules.riseMs + rules.upMs;

/** What a patch is doing `t` ms after its glow starts: { state, out }, out: how much of it is out of the floor (0 to 1). */
export function patchAt(t, rules) {
  if (t < 0 || t >= patchMs(rules)) return { state: 'calm', out: 0 };
  if (t < rules.warnMs) return { state: 'warn', out: 0 };
  const rising = (t - rules.warnMs) / rules.riseMs;
  if (rising < 1) return { state: 'rise', out: 1 - (1 - rising) ** 2 };
  return { state: patchMs(rules) - t <= rules.crackMs ? 'cracked' : 'up', out: 1 };
}

/** Whether a crystal is out of the floor, and can touch him. */
export const isOut = ({ state }) => ['rise', 'up', 'cracked'].includes(state);

// One row of patches, and its clock.
export class EruptionRow {
  constructor(def, rules) {
    Object.assign(this, { def, rules });
    this.clock = def.beat ? def.beat.phaseMs ?? 0 : null; // a wave's is null while it waits for him
    this.patches = def.patches.map((patch, i) => ({ ...patch, startMs: def.wave ? i * def.wave.stepMs : patch.afterMs ?? 0, state: 'calm', out: 0 }));
    this.lastMs = Math.max(...this.patches.map((p) => p.startMs)) + patchMs(rules);
  }

  /** Whether he's where the wave starts for him. */
  sets({ col, row }) {
    const { wave } = this.def;
    return row === this.def.row && col >= wave.cols[0] && col <= wave.cols[1];
  }

  /** Moves on by `ms`; `at`: the cell his feet are in. Returns the patches that changed what they're doing: [{ patch, from }]. */
  update(ms, at) {
    const { beat } = this.def;
    if (beat) this.clock = (this.clock + ms) % beat.periodMs;
    else if (this.clock !== null) {
      this.clock += ms;
      if (this.clock >= this.lastMs + this.rules.restMs) this.clock = null;
    }
    if (!beat && this.clock === null && this.sets(at)) this.clock = 0;
    const changed = [];
    for (const patch of this.patches) {
      const from = patch.state;
      Object.assign(patch, this.clock === null ? { state: 'calm', out: 0 } : patchAt(this.clock - patch.startMs, this.rules));
      if (patch.state !== from) changed.push({ patch, from });
    }
    return changed;
  }
}

/** Where a sharp crystal hurts, as a box in px, or null. */
export function hurtBox(patch, row, { sharp }) {
  if (patch.kind !== 'sharp' || !isOut(patch)) return null;
  const x = (patch.col + 0.5) * TILE, bottom = (row + 1) * TILE;
  return { left: x - sharp.half, right: x + sharp.half, top: bottom - sharp.tall * patch.out * sharp.hurtTall, bottom };
}

/** Whether a flat crystal throws him: as it comes up under him, or as he lands on its top. him: { x, prevBottom, bottom, vy }. */
export function throwsHim(patch, row, { flat }, { x, prevBottom, bottom, vy }) {
  if (patch.kind !== 'flat' || !isOut(patch) || Math.abs(x - (patch.col + 0.5) * TILE) > flat.half) return false;
  const top = (row + 1) * TILE - flat.tall * patch.out;
  if (patch.state === 'rise') return vy >= 0 && bottom >= top;
  return vy > 0 && prevBottom <= top + 8 && bottom >= top;
}

/** Whether something growing in a cell would stand on a patch: nothing does. */
export const onEruption = (eruptions, col, row) => eruptions.some((e) => e.row === row && e.patches.some((p) => Math.abs(p.col - col) <= 1));

/** What's wrong with a level's eruptions, as messages. */
export function eruptionProblems(level, rules) {
  const errors = [];
  const { map } = level;
  for (const [i, { row, patches, beat, wave }] of (level.eruptions ?? []).entries()) {
    const name = `eruption ${i + 1}`;
    if (Boolean(beat) === Boolean(wave)) errors.push(`${name} needs a beat or a wave, and not both`);
    for (const { col, kind } of patches) {
      if (!rules[kind]?.tall) errors.push(`${name}: no such crystal as ${kind}`);
      if (map[row]?.[col] === '#' || map[row]?.[col] === undefined) errors.push(`${name}: column ${col} isn't open`);
      for (let r = row + 1; r <= row + SOIL_ROWS; r++) if (map[r]?.[col] !== '#') { errors.push(`${name}: the ground under column ${col} isn't ${SOIL_ROWS} rows deep`); break; }
    }
    const last = Math.max(...patches.map((p) => p.afterMs ?? 0)) + patchMs(rules);
    if (beat && beat.periodMs <= last) errors.push(`${name}: its beat is too short for its crystals`);
  }
  return errors;
}
