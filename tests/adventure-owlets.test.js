// The Storm Owl's little owls (systems/adventure/owletFlight.js; the owner's idea, 2026-11-29): they
// circle high, take turns, lock on with a yell, and fly at the cat like interceptors, turning slowly
// so he can dodge; one hit at any time knocks one out.
import { describe, expect, it } from 'vitest';
import { OWLET, OWLET_SQUAD, Owlet, OwletSquad } from '../src/systems/adventure/owletFlight.js';

const VIEW = { w: 1422, h: 800 }, GROUND = 680, STEP = 1 / 60;
const CAT_Y = GROUND - 50;

// One owlet, already circling, sent at a cat at catX (who may move: cat(t) gives his place).
const runAt = (cat) => {
  const o = new Owlet({ view: VIEW, spot: { x: 700, y: 140 }, from: { x: 700, y: 140 }, ground: GROUND, random: () => 0 });
  for (let t = 0; t < 2; t += STEP) o.update(STEP, { ...cat(0), time: t });
  o.lockOn();
  const frames = [];
  let last = cat(0);
  for (let t = 0; t < 4; t += STEP) {
    const c = cat(t), f = o.update(STEP, { catX: c.catX, catY: c.catY, catVx: (c.catX - last.catX) / STEP, catVy: 0, time: 2 + t });
    last = c;
    frames.push({ t, f, c });
  }
  return { o, frames };
};
const closest = (frames) => Math.min(...frames.filter(({ f }) => f.harmful).map(({ f, c }) => Math.hypot(f.x - c.catX, f.y - c.catY)));

describe('a little owl', () => {
  it('yells before it goes: a warning, then its run', () => {
    const { frames } = runAt(() => ({ catX: 400, catY: CAT_Y }));
    const go = frames.findIndex(({ f }) => f.state === 'run');
    expect(frames[0].f.move).toBe('shout');
    expect(go * STEP).toBeGreaterThanOrEqual(OWLET.lock.s - STEP);
  });

  it('reaches a cat who stands still', () => {
    const { frames } = runAt(() => ({ catX: 400, catY: CAT_Y }));
    expect(closest(frames)).toBeLessThan(OWLET.body);
  });

  it('aims where a running cat will be, and catches him if he keeps going', () => {
    const run = (t) => ({ catX: 300 + 420 * t, catY: CAT_Y });
    expect(closest(runAt(run).frames)).toBeLessThan(OWLET.body + 20);
  });

  it('turns slowly, and stops steering near him: a late dodge always gets away', () => {
    // He stands still till it's close, then runs off the other way.
    let dodgeAt = null;
    const { frames } = runAt((t) => ({ catX: dodgeAt == null ? 400 : 400 - 420 * (t - dodgeAt), catY: CAT_Y }));
    // (Played again, dodging the moment it's within reach of its commit.)
    const first = frames.find(({ f, c }) => f.harmful && Math.hypot(f.x - c.catX, f.y - c.catY) < OWLET.run.commit);
    dodgeAt = first.t;
    const again = runAt((t) => ({ catX: t < dodgeAt ? 400 : 400 - 420 * (t - dodgeAt), catY: CAT_Y }));
    expect(closest(again.frames)).toBeGreaterThan(OWLET.body + 30);
  });

  it('sticks in the ground when it dives steeply past him, and pops back out', () => {
    const { frames } = runAt((t) => ({ catX: t < 1.1 ? 700 : 700 - 420 * (t - 1.1), catY: CAT_Y })); // a dodge late in its dive
    const states = frames.map(({ f }) => f.state);
    expect(states).toContain('stuck');
    expect(states.indexOf('free')).toBeGreaterThan(states.indexOf('stuck'));
    expect(frames.find(({ f }) => f.state === 'stuck').f.harmful).toBe(false);
  });

  it('is knocked out by one hit at any time, and tumbles off the screen', () => {
    for (const when of [0.1, 0.9, 1.5]) {
      const o = new Owlet({ view: VIEW, spot: { x: 700, y: 140 }, from: { x: 700, y: 140 }, ground: GROUND, random: () => 0 });
      for (let t = 0; t < when; t += STEP) o.update(STEP, { catX: 400, catY: CAT_Y, time: t });
      expect(o.hit()).toBe(true);
      expect(o.hit()).toBe(false); // once
      let f;
      for (let t = 0; t < 3; t += STEP) f = o.update(STEP, { catX: 400, catY: CAT_Y, time: t });
      expect(o.gone).toBe(true);
      expect(f.harmful).toBe(false);
    }
  });
});

describe('the little owls\' squad', () => {
  // Plays the squad with the cat standing at catX, knocking out each that locks on after `knockAfter`
  // seconds of its run (never, if none).
  const play = ({ seconds = 40, knockAfter = 0.3 } = {}) => {
    const squad = new OwletSquad({ view: VIEW, ground: GROUND, random: () => 0.5 });
    const frames = [];
    for (let t = 0; t < seconds; t += STEP) {
      const r = squad.update(STEP, { catX: 400, catY: CAT_Y });
      frames.push({ t, ...r });
      if (knockAfter != null) for (const f of r.owlets) if (f.state === 'run' && f.owlet.state.s >= knockAfter) f.owlet.hit(400);
      if (r.events.some((e) => e.type === 'cleared')) break;
    }
    return frames;
  };

  it('sends them in two at a time, the next as the first are beaten, and says when all are out', () => {
    const frames = play();
    expect(Math.max(...frames.map((f) => f.owlets.length))).toBe(OWLET_SQUAD.together);
    expect(frames.flatMap((f) => f.events).filter((e) => e.type === 'enter')).toHaveLength(OWLET_SQUAD.count);
    expect(frames.flatMap((f) => f.events).filter((e) => e.type === 'out')).toHaveLength(OWLET_SQUAD.count);
    expect(frames.flatMap((f) => f.events).filter((e) => e.type === 'cleared')).toHaveLength(1);
  });

  it('takes turns: never more than two at him, and a moment between one going and the next', () => {
    const frames = play({ knockAfter: null, seconds: 30 });
    expect(Math.max(...frames.map((f) => f.owlets.filter((o) => ['lock', 'run'].includes(o.state)).length))).toBeLessThanOrEqual(OWLET_SQUAD.attacking);
    const yells = frames.filter((f) => f.events.some((e) => e.type === 'yell')).map((f) => f.t);
    expect(yells.length).toBeGreaterThan(3);
    for (let i = 1; i < yells.length; i++) expect(yells[i] - yells[i - 1]).toBeGreaterThanOrEqual(OWLET_SQUAD.gapS - STEP);
  });
});

describe('the Storm Owl commanding its little owls', () => {
  const VIEWB = { w: 1422, h: 800 };
  it('goes into the background, shouts its order, watches laughing, and charges when they\'re out', async () => {
    const { OwlFlight, FLIGHT } = await import('../src/systems/adventure/owlFlight.js');
    const owl = new OwlFlight({ view: VIEWB, ground: 680, order: ['hover', 'feathers'], stones: [{ left: 100, right: 260 }, { left: 1160, right: 1320 }], random: () => 0.5 });
    owl.update(STEP, { catX: 400, catY: 630 });
    owl.summon();
    owl.next(); // (its hover over)
    const seen = [];
    let order = -1;
    for (let t = 0; t < 14; t += STEP) {
      const f = owl.update(STEP, { catX: 400, catY: 630 });
      seen.push({ t, f });
      if (order < 0 && f.events.some((e) => e.type === 'order')) order = t;
    }
    expect(order).toBeGreaterThan(0);
    const watching = seen.filter(({ t }) => t > order);
    // In the background (behind the level), never harmful, never open to a hit.
    expect(watching.every(({ f }) => f.far && !f.harmful && !f.open)).toBe(true);
    // It laughs now and then on its own.
    expect(watching.some(({ f }) => f.events.some((e) => e.type === 'react' && e.mood === 'laugh'))).toBe(true);
    // Embarrassed when one is knocked out.
    owl.cheer('embarrassed');
    expect(owl.update(STEP, { catX: 400, catY: 630 }).events.some((e) => e.mood === 'embarrassed')).toBe(true);
    // Released: furious, forward, then its ram, which crashes into a stone.
    owl.release();
    let crash = null;
    for (let t = 0; t < 8 && !crash; t += STEP) crash = owl.update(STEP, { catX: 400, catY: 630 }).events.find((e) => e.type === 'crash');
    expect(crash?.into).toBe('stone');
    expect(owl.depth).toBe(1);
    expect(FLIGHT.command.depth).toBeLessThan(FLIGHT.chase.nearAt);
  });
});

describe('the little owls\' colours', () => {
  it('come in each colour the art has, the ones on the screen together never the same', async () => {
    const { readFileSync } = await import('node:fs');
    const { colours, parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owlet/owlet.json', import.meta.url), 'utf8'));
    expect(colours).toEqual(['green', 'yellow', 'blue']);
    expect(Object.keys(parts)).toContain('body');
    for (const pick of [0, 0.4, 0.9]) {
      const squad = new OwletSquad({ view: VIEW, ground: GROUND, random: () => pick, colours });
      const seen = new Set();
      for (let t = 0; t < 40 && !squad.cleared; t += STEP) {
        const r = squad.update(STEP, { catX: 400, catY: CAT_Y });
        const now = r.owlets.filter((f) => f.state !== 'out').map((f) => f.colour);
        expect(new Set(now).size).toBe(now.length);
        now.forEach((c) => seen.add(c));
        for (const f of r.owlets) if (f.state === 'circle') f.owlet.hit(400);
      }
      expect(seen.size).toBe(colours.length);
    }
  });
});
