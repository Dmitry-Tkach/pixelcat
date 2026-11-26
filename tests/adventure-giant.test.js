// The giant behind the trees (data/adventure/giant.js): its brain (systems/adventure/bosses/giantBrain.js)
// and the level that has it (data/adventure/autumn3.js).
import { describe, expect, it } from 'vitest';
import { GIANT } from '../src/data/adventure/giant.js';
import { GiantBrain, attackSteps, attacksAt } from '../src/systems/adventure/bosses/giantBrain.js';
import { AUTUMN_OAK_LEVEL } from '../src/data/adventure/autumn3.js';
import { readAdventureMap } from '../src/systems/adventureMap.js';

const DEF = { from: 10, to: 100, zones: [{ cols: [20, 60], attacks: ['throw', 'claw'] }], bridges: [{ at: 30, from: 40, to: 44, row: 20 }] };
// A brain whose picks are always the same number (0: the first, 0.99: the last).
const brainWith = (n, def = DEF) => new GiantBrain(def, { random: () => n });
// Runs it for `seconds`, in frames, with the cat at `col`: every event.
const run = (brain, seconds, sense) => {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 60) events.push(...brain.update(1 / 60, sense));
  return events;
};

// Runs it until an event of `type` happens (at most 60 seconds): the events up to it.
const runUntil = (brain, type, sense) => {
  const events = [];
  for (let t = 0; t < 60; t += 1 / 60) {
    const now = brain.update(1 / 60, sense);
    events.push(...now);
    if (now.some((e) => e.type === type)) return events;
  }
  return events;
};

describe('the giant behind the trees', () => {
  it('is there only while the cat is between its columns, and appears roaring', () => {
    const brain = brainWith(0);
    expect(run(brain, 1, { catCol: 5 })).toEqual([]);
    const first = brain.update(1 / 60, { catCol: 10 });
    expect(first.map((e) => e.type)).toEqual(['appear', 'pace']);
    expect(brain.pace).toBe('roar');
  });

  it('attacks only where its zone allows, and nothing outside one', () => {
    expect(attacksAt(DEF, 30)).toEqual(['throw', 'claw']);
    expect(attacksAt(DEF, 70)).toEqual([]);
    const quiet = brainWith(0);
    const events = run(quiet, 30, { catCol: 70 });
    expect(events.filter((e) => e.type === 'start')).toEqual([]);
  });

  it('warns before every attack: its start comes a while before the danger', () => {
    const brain = brainWith(0, { ...DEF, bridges: [] });
    const events = [];
    let t = 0, startAt = null, strikeAt = null;
    for (; t < 40 && strikeAt === null; t += 1 / 60) {
      for (const e of brain.update(1 / 60, { catCol: 30 })) {
        events.push(e);
        if (e.type === 'start' && startAt === null) startAt = t;
        if (e.type === 'strike') strikeAt = t;
      }
    }
    expect(startAt).not.toBeNull();
    expect(strikeAt - startAt).toBeGreaterThanOrEqual(GIANT.throw.windupS - 0.05);
  });

  it('throws a set piece\'s log once, as the cat passes its column', () => {
    const brain = brainWith(0);
    expect(run(brain, 0.1, { catCol: 29 }).filter((e) => e.type === 'bridge')).toHaveLength(0);
    expect(run(brain, 1, { catCol: 30 }).filter((e) => e.type === 'bridge')).toHaveLength(1);
    expect(run(brain, 1, { catCol: 35 }).filter((e) => e.type === 'bridge')).toHaveLength(0);
  });

  it('throws at once if its eyes find the cat, and leaves him be if he hides', () => {
    const def = { from: 0, to: 100, zones: [{ cols: [0, 100], attacks: ['search'] }] };
    const seen = run(brainWith(0, def), 40, { catCol: 50, hidden: false });
    const look = seen.find((e) => e.type === 'strike' && e.kind === 'search');
    expect(look.seen).toBe(true);
    expect(seen[seen.indexOf(look) + 2]).toEqual({ type: 'start', kind: 'throw' });
    const hid = run(brainWith(0, def), 40, { catCol: 50, hidden: true });
    expect(hid.find((e) => e.type === 'strike' && e.kind === 'search').seen).toBe(false);
    expect(hid.filter((e) => e.type === 'start' && e.kind === 'throw')).toEqual([]);
  });

  it('gets its claw stuck sometimes (its mistake), and pulls it free when hit enough, hurt', () => {
    const def = { from: 0, to: 100, zones: [{ cols: [0, 100], attacks: ['claw'] }] };
    const brain = brainWith(0, def); // 0: always under the stuck chance
    const events = runUntil(brain, 'stuck', { catCol: 50 });
    expect(events.some((e) => e.type === 'stuck')).toBe(true);
    expect(brain.now.step).toBe('stuck');
    for (let i = 1; i < GIANT.claw.hitsToFree; i++) expect(brain.hitClaw(1)).toBe(false);
    expect(brain.hitClaw(1)).toBe(true);
    expect(brain.hits).toBe(1);
    expect(brain.now).toBeNull();
  });

  it('frees its claw on its own if the cat leaves it', () => {
    const def = { from: 0, to: 100, zones: [{ cols: [0, 100], attacks: ['claw'] }] };
    const brain = brainWith(0, def);
    runUntil(brain, 'stuck', { catCol: 50 });
    const later = run(brain, GIANT.claw.stuckS + 0.2, { catCol: 50 });
    expect(later.some((e) => e.type === 'free' && !e.hurt)).toBe(true);
    expect(brain.hits).toBe(0);
  });

  it('falls behind and catches up, and never attacks while behind', () => {
    const brain = brainWith(0);
    const events = run(brain, 60, { catCol: 30 });
    const paces = events.filter((e) => e.type === 'pace').map((e) => e.pace);
    expect(paces).toEqual(expect.arrayContaining(['roar', 'keep', 'behind']));
    // While behind: no attack starts.
    let pace = 'keep';
    for (const e of events) {
      if (e.type === 'pace') pace = e.pace;
      if (e.type === 'start') expect(pace).toBe('keep');
    }
  });

  it('stops an attack when the cat comes back from a lost heart, and waits', () => {
    const brain = brainWith(0, { ...DEF, bridges: [] });
    run(brain, 20, { catCol: 30 });
    brain.respawned();
    expect(brain.now).toBeNull();
    expect(brain.nextAttackS).toBe(GIANT.afterRespawnS);
  });

  it('has steps for every attack', () => {
    for (const kind of ['throw', 'claw', 'roots', 'search']) expect(attackSteps(kind).length).toBeGreaterThan(0);
  });
});

describe('The Hollow Oak (its first half)', () => {
  const layout = readAdventureMap(AUTUMN_OAK_LEVEL.map);
  const at = (c, r) => AUTUMN_OAK_LEVEL.map[r][c];
  it('has its log land across a real gap, the gap empty below', () => {
    for (const { from, to, row } of AUTUMN_OAK_LEVEL.giant.bridges) {
      for (let c = from; c <= to; c++) for (let r = row; r < layout.rows; r++) expect(at(c, r), `${c},${r}`).toBe('.');
      expect(at(from - 1, row)).toBe('#');
      expect(at(to + 1, row)).toBe('#');
    }
  });
  it('throws the log before the cat reaches the gap, from where he can see it land', () => {
    for (const { at: col, from } of AUTUMN_OAK_LEVEL.giant.bridges) expect(from - col).toBeGreaterThanOrEqual(4);
  });
  it('stands its bushes on the ground, in reach', () => {
    for (const { col, row } of AUTUMN_OAK_LEVEL.giant.covers) {
      expect(at(col, row)).not.toBe('#');
      expect(at(col, row + 1)).toBe('#');
    }
  });
  it('lets the giant attack only where it is there', () => {
    const { from, to, zones } = AUTUMN_OAK_LEVEL.giant;
    for (const { cols: [a, b] } of zones) { expect(a).toBeGreaterThanOrEqual(from); expect(b).toBeLessThanOrEqual(to); }
  });
});
