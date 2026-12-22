// The giant behind the trees' brain (data/adventure/giant.js): when it keeps pace, falls behind and
// catches up; when it attacks, with what, and each attack's steps (its warning, the danger, the end).
// Plain code with no Phaser, so vitest can test it; systems/adventure/AdventureGiant.js shows it.
//
// The level's giant (level.giant): from, to: the columns where it's there (it walks only while the
// cat is between them); zones: [{ cols: [from, to], attacks: [...] }], which attacks are allowed
// where (none outside a zone: a quiet stretch); bridges: [{ at, from, to, row }], a log thrown across
// a gap as the cat passes column `at`, once.
//
// update(seconds, sense) every frame, with what it knows: catCol (the cat's column), hidden (he's in a
// bush), and moving (he's running, not standing). It returns what just happened, as events:
//   { type: 'appear' }                     it's there for the first time (roaring, catching up)
//   { type: 'pace', pace }                 keep, behind or roar (it starts catching up)
//   { type: 'start', kind }                an attack's warning begins (throw: it lifts; claw: the
//                                          ground shakes; roots: it stamps; search: its eyes glow)
//   { type: 'strike', kind }               the danger (throw: it lets go; claw: the sweep; roots:
//                                          they burst; search: the look ends, with `seen`)
//   { type: 'stuck' }, { type: 'free', hurt }  its claw stuck at the end of a sweep, and pulled free
//   { type: 'end', kind }                  the attack is over
//   { type: 'bridge', bridge }             a set piece's log is thrown
import { GIANT } from '../../../data/adventure/giant.js';

const ATTACKS = ['throw', 'claw', 'roots', 'search'];

// How long each step of an attack takes (seconds), in order: [step, seconds].
export function attackSteps(kind, g = GIANT) {
  switch (kind) {
    case 'throw': return [['warn', g.throw.windupS], ['danger', g.throw.flightS]];
    case 'claw': return [['warn', g.claw.warnS], ['danger', g.claw.sweepS]];
    case 'roots': return [['warn', g.roots.crackS], ['danger', g.roots.burstS]];
    case 'search': return [['warn', g.search.sweepS]];
    default: throw new Error(`No giant attack ${kind}`);
  }
}

// The attacks allowed at a column: the zone's there, or none.
export function attacksAt(def, col) {
  const zone = (def.zones ?? []).find(({ cols: [a, b] }) => col >= a && col <= b);
  return zone ? zone.attacks.filter((a) => ATTACKS.includes(a)) : [];
}

const between = (random, [a, b]) => a + (b - a) * random();

export class GiantBrain {
  // def: the level's giant. random: picks (tests pass their own). g: the giant's numbers.
  constructor(def, { random = Math.random, g = GIANT } = {}) {
    this.def = def;
    this.random = random;
    this.g = g;
    this.pace = 'keep';
    this.paceS = between(random, g.rhythm.keepS);
    this.nextAttackS = between(random, g.attackEveryS);
    this.attack = null; // { kind, step, s, steps }
    this.stuck = null; // { s, hits }
    this.bridgesThrown = new Set();
    this.hits = 0; // its claw hit while stuck: kept for the fight at the end
    this.awake = false;
  }

  // Where the attack is: its kind and step ('warn', 'danger'), and how far through that step (0-1).
  get now() {
    if (this.stuck) return { kind: 'claw', step: 'stuck', share: Math.min(1, this.stuck.s / this.g.claw.stuckS) };
    if (!this.attack) return null;
    const [step, seconds] = this.attack.steps[this.attack.index];
    return { kind: this.attack.kind, step, share: Math.min(1, this.attack.s / seconds) };
  }

  // Whether it's there: the cat between its columns.
  isThere(col) { return col >= this.def.from && col <= this.def.to; }

  // After the cat lost a heart and is back at his checkpoint: no attack for a moment, none under way.
  respawned() {
    this.attack = null;
    this.stuck = null;
    this.nextAttackS = this.g.afterRespawnS;
  }

  update(s, { catCol, hidden = false }) {
    const events = [];
    if (!this.isThere(catCol)) return events;
    // The first time it's there, it appears roaring, catching up.
    if (!this.awake) {
      this.awake = true;
      this.pace = 'roar';
      this.paceS = this.g.rhythm.roarS;
      events.push({ type: 'appear' }, { type: 'pace', pace: 'roar' });
    }
    this.updatePace(s, events);
    // A set piece: the log thrown across its gap as the cat comes near, whatever else is happening.
    for (const bridge of this.def.bridges ?? []) {
      if (catCol >= bridge.at && !this.bridgesThrown.has(bridge)) {
        this.bridgesThrown.add(bridge);
        events.push({ type: 'bridge', bridge });
      }
    }
    if (this.stuck) {
      this.stuck.s += s;
      if (this.stuck.s >= this.g.claw.stuckS) { this.stuck = null; events.push({ type: 'free', hurt: false }, { type: 'end', kind: 'claw' }); this.nextAttackS = between(this.random, this.g.attackEveryS); }
      return events;
    }
    if (this.attack) {
      this.stepAttack(s, events, hidden);
      return events;
    }
    // While it's behind or roaring, it doesn't attack; nor where no attack is allowed.
    if (this.pace !== 'keep') return events;
    const allowed = attacksAt(this.def, catCol);
    if (!allowed.length) return events;
    this.nextAttackS -= s;
    if (this.nextAttackS > 0) return events;
    this.begin(this.pick(allowed), events);
    return events;
  }

  // Keep pace, fall behind, roar as it catches up, keep pace again.
  updatePace(s, events) {
    this.paceS -= s;
    if (this.paceS > 0) return;
    // Not in the middle of an attack: it finishes first.
    if (this.attack || this.stuck) { this.paceS = 0; return; }
    const { rhythm } = this.g;
    const next = { keep: 'behind', behind: 'roar', roar: 'keep' }[this.pace];
    this.pace = next;
    this.paceS = next === 'keep' ? between(this.random, rhythm.keepS) : next === 'behind' ? between(this.random, rhythm.behindS) : rhythm.roarS;
    events.push({ type: 'pace', pace: next });
  }

  // An attack picked from the allowed ones by weight.
  pick(allowed) {
    const weights = allowed.map((a) => this.g.weights[a] ?? 1);
    let r = this.random() * weights.reduce((sum, w) => sum + w, 0);
    for (const [i, a] of allowed.entries()) { r -= weights[i]; if (r < 0) return a; }
    return allowed[allowed.length - 1];
  }

  begin(kind, events) {
    this.attack = { kind, index: 0, s: 0, steps: attackSteps(kind, this.g) };
    events.push({ type: 'start', kind });
  }

  stepAttack(s, events, hidden) {
    const a = this.attack;
    a.s += s;
    const [, seconds] = a.steps[a.index];
    if (a.s < seconds) return;
    a.s -= seconds;
    a.index += 1;
    if (a.kind === 'search' && a.index === 1) {
      // The look ends: hidden, the cat is safe and it grumbles; seen, it throws at once.
      events.push({ type: 'strike', kind: 'search', seen: !hidden }, { type: 'end', kind: 'search' });
      this.attack = null;
      if (hidden) this.nextAttackS = between(this.random, this.g.attackEveryS);
      else this.begin('throw', events);
      return;
    }
    if (a.index < a.steps.length) { events.push({ type: 'strike', kind: a.kind }); return; }
    // Over. A claw's sweep sometimes ends stuck in the ground: its mistake.
    this.attack = null;
    if (a.kind === 'claw' && this.random() < this.g.claw.stuckChance) {
      this.stuck = { s: 0, hits: 0 };
      events.push({ type: 'stuck' });
      return;
    }
    events.push({ type: 'end', kind: a.kind });
    this.nextAttackS = between(this.random, this.g.attackEveryS);
  }

  // The cat hit its stuck claw (`worth`: a round 1, a claw swipe or a stomp more). Returns true when
  // it pulls free, hurt.
  hitClaw(worth = 1) {
    if (!this.stuck) return false;
    this.stuck.hits += worth;
    if (this.stuck.hits < this.g.claw.hitsToFree) return false;
    this.stuck = null;
    this.hits += 1;
    this.nextAttackS = between(this.random, this.g.attackEveryS) + this.g.afterRespawnS; // it sulks a while
    return true;
  }
}
