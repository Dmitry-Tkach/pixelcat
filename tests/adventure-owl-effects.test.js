// The Storm Owl's effects (systems/adventure/owlEffects.js) and its feathers sticking in the ground
// (systems/adventure/owlFlight.js), with its real cut effect pictures (storm-owl/fx).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OWL_FX, OwlEffects } from '../src/systems/adventure/owlEffects.js';

const { parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/fx/fx.json', import.meta.url), 'utf8'));
const VIEW = { w: 1280, h: 720 }, GROUND = 528, CAT = 260;
// Flies it with its effects for `seconds`: every frame's flight and what's drawn.
const play = (seconds) => {
  const flight = new OwlFlight({ view: VIEW, branch: { x: 1050, y: 300 }, random: () => 0.5, ground: GROUND });
  const fx = new OwlEffects({ random: () => 0.5 });
  const frames = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const f = flight.update(1 / 60, { catX: CAT, catY: GROUND - 40 });
    fx.update(1 / 60, f, { ground: GROUND, scale: 0.6 });
    frames.push({ f, fx: fx.list() });
  }
  return frames;
};
const frames = play(60);
const during = (test) => frames.filter(({ f }) => test(f)).flatMap(({ fx }) => fx.map((e) => e.key));

describe('the Storm Owl\'s effects', () => {
  it('has a picture for every effect it draws, never shown bigger than drawn', () => {
    const problems = new Set(); // gathered, then checked once (thousands of effects)
    for (const { fx } of frames) for (const e of fx) {
      if (!parts[e.key]) problems.add(`no picture: ${e.key}`);
      if (Math.abs(e.scaleX) > 1.01 || Math.abs(e.scaleY) > 1.01) problems.add(`${e.key} bigger than drawn`);
      if (![e.x, e.y, e.rotation, e.scaleX, e.scaleY, e.alpha].every(Number.isFinite)) problems.add(`${e.key}: not a number`);
    }
    expect([...problems]).toEqual([]);
  });
  it('casts a shadow on the ground, darker as it comes low', () => {
    const shadows = frames.map(({ f, fx }) => ({ y: f.y, s: fx.find((e) => e.key === 'shadow') })).filter((s) => s.s);
    expect(shadows.every((s) => s.s.y === GROUND)).toBe(true);
    const low = shadows.reduce((a, b) => (b.y > a.y ? b : a)), high = shadows.reduce((a, b) => (b.y < a.y ? b : a));
    expect(low.s.alpha).toBeGreaterThan(high.s.alpha);
  });
  it('leaves speed lines behind its fast flight, and dust and leaves along the ground in its swoop', () => {
    expect(during((f) => f.state === 'pass').some((k) => OWL_FX.speed.pictures.includes(k))).toBe(true);
    const swoop = during((f) => f.move === 'swoopDive');
    expect(swoop.some((k) => OWL_FX.skim.pictures.includes(k))).toBe(true);
    expect(swoop.some((k) => OWL_FX.leaves.includes(k))).toBe(true);
  });
  it('sends a bow wave of wind in front of its ram', () => {
    const ram = frames.filter(({ f }, i) => f.move === 'ram' && frames[i + 1]?.f.move === 'ram'); // not as it leaves the screen
    const waves = ram.flatMap(({ f, fx }) => fx.filter((e) => OWL_FX.ram.pictures.includes(e.key)).map((e) => (e.x - f.x) * Math.sign(f.facing)));
    expect(waves.length).toBeGreaterThan(0);
    expect(Math.min(...waves)).toBeGreaterThan(0); // in front of it
  });
  it('wraps every feather in fire, behind it and over it, streaming back the way it flies', () => {
    const feathers = (f) => f.shots.filter((s) => s.kind === 'feather' && s.alpha > 0);
    const flying = frames.filter(({ f }) => feathers(f).some((s) => !s.stuck));
    expect(flying.length).toBeGreaterThan(0);
    for (const { f, fx } of flying) {
      const back = fx.filter((e) => /^fire-back-\d$/.test(e.key) && e.layer === 'back'), front = fx.filter((e) => /^fire-front-\d$/.test(e.key) && e.layer === 'front');
      expect(back).toHaveLength(feathers(f).length);
      expect(front).toHaveLength(feathers(f).length);
      // A flying one's flames point back from it: its picture turned so its tip leads.
      const s = feathers(f).find((x) => !x.stuck), i = feathers(f).indexOf(s);
      expect(back[i].rotation).toBeCloseTo(s.angle - Math.PI / 2);
      // Never shown bigger than drawn.
      for (const e of [...back, ...front]) expect(Math.max(Math.abs(e.scaleX), Math.abs(e.scaleY))).toBeLessThanOrEqual(1);
    }
    // Burning, they leave sparks behind them, and no glint shines on them.
    expect(during((f) => feathers(f).some((s) => !s.stuck))).toContain('ember');
    for (const { f, fx } of flying) {
      const tips = feathers(f).filter((s) => !s.stuck).map((s) => ({ x: s.x + Math.cos(s.angle) * 33 * 0.6, y: s.y + Math.sin(s.angle) * 33 * 0.6 }));
      expect(fx.some((e) => e.key === 'glint' && tips.some((t) => Math.hypot(e.x - t.x, e.y - t.y) < 1))).toBe(false);
    }
  });
  it('wraps its rocket feathers in fire too, and keeps their engine flame', () => {
    const flight = new OwlFlight({ view: VIEW, order: ['guns', 'hover'], random: () => 0.5, ground: GROUND });
    const fx = new OwlEffects({ random: () => 0.5 });
    let seen = 0;
    for (let t = 0; t < 8; t += 1 / 60) {
      const f = flight.update(1 / 60, { catX: CAT, catY: GROUND - 40 });
      fx.update(1 / 60, f, { ground: GROUND, scale: 0.6 });
      const rockets = f.shots.filter((s) => s.kind === 'rocket');
      if (!rockets.length) continue;
      const list = fx.list();
      expect(list.filter((e) => e.key.startsWith('fire-back-'))).toHaveLength(rockets.length);
      expect(list.filter((e) => e.key.startsWith('fire-front-'))).toHaveLength(rockets.length);
      expect(list.filter((e) => e.key === 'flame')).toHaveLength(rockets.length);
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('flickers its fire through all its pictures', () => {
    const keys = new Set(frames.flatMap(({ fx }) => fx.map((e) => e.key)).filter((k) => k.startsWith('fire-back-')));
    expect(keys.size).toBe(OWL_FX.fire.frames);
  });
  it('shakes leaves and dust off its branch as it lands', () => {
    const landed = frames.findIndex(({ f }) => f.events.some((e) => e.type === 'land'));
    expect(landed).toBeGreaterThan(0);
    expect(frames[landed + 10].fx.filter((e) => OWL_FX.leaves.includes(e.key)).length).toBe(OWL_FX.perch.leaves);
  });
  it('lets its effects go: nothing piles up', () => {
    expect(Math.max(...frames.map(({ fx }) => fx.length))).toBeLessThan(80);
  });
});

describe('the Storm Owl\'s feathers in the ground', () => {
  it('stick where they hit the ground, stop hurting, and fade away', () => {
    const stick = frames.findIndex(({ f }) => f.events.some((e) => e.type === 'stick'));
    expect(stick).toBeGreaterThan(0);
    const stuck = frames[stick].f.shots.find((s) => s.stuck);
    expect(stuck.harmful).toBe(false);
    expect(stuck.y + Math.sin(stuck.angle) * FLIGHT.feathers.tipReach).toBeGreaterThanOrEqual(GROUND); // its tip in the ground
    const later = frames[stick + 30].f.shots.find((s) => s.stuck && s.x === stuck.x);
    expect(later.y).toBe(stuck.y); // it stays put
    const fade = Math.ceil((FLIGHT.feathers.stuckS + FLIGHT.feathers.fadeS) * 60);
    expect(frames[stick + fade + 2].f.shots.some((s) => s.stuck && s.x === stuck.x)).toBe(false);
  });
});

describe('the Storm Owl\'s weak moments\' effects', () => {
  const flight = new OwlFlight({ view: VIEW, branch: { x: 1050, y: 300 }, random: () => 0.5, ground: GROUND, trees: [90] });
  let seed = 7;
  const fx = new OwlEffects({ random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) }); // a repeatable random
  const seen = [];
  for (let t = 0; t < 40; t += 1 / 60) {
    const f = flight.update(1 / 60, { catX: CAT, catY: GROUND - 40 });
    fx.update(1 / 60, f, { ground: GROUND, scale: 0.6 });
    seen.push({ f, fx: fx.list(), shake: Math.hypot(fx.offset.x, fx.offset.y) });
  }
  it('crashes into the ground with a flash, cracks, dust, flying rocks and a shake', () => {
    const at = seen.findIndex(({ f }) => f.events.some((e) => e.type === 'crash' && e.into === 'ground'));
    const keys = seen[at + 1].fx.map((e) => e.key);
    for (const k of ['impact', 'cracks', 'cloud-1', 'cloud-2']) expect(keys).toContain(k);
    expect(keys.some((k) => k.startsWith('rock') || k === 'pebble')).toBe(true);
    expect(seen[at + 1].shake).toBeGreaterThan(0);
    expect(seen[at + 60].shake).toBe(0); // and the shake dies away
  });
  it('circles its head with the halo and stars when it\'s dizzy', () => {
    for (const { f, fx: list } of seen.filter(({ f }) => f.move === 'dizzy')) {
      expect(list.filter((e) => e.key === 'halo')).toHaveLength(1);
      expect(list.filter((e) => e.key.startsWith('star-'))).toHaveLength(3);
      expect(list.find((e) => e.key === 'halo').y).toBeLessThan(f.y - 80); // above its head
    }
  });
});

describe('the Storm Owl\'s guns\' effects', () => {
  it('flashes at each shot, gives each rocket an engine flame and smoke, and bursts where one hits the ground', () => {
    const fires = frames.filter(({ f }) => f.events.some((e) => e.type === 'fire'));
    expect(fires.length).toBeGreaterThanOrEqual(6); // six shots each time it draws
    for (const { fx } of fires) expect(fx.some((e) => e.key === 'impact' && e.add)).toBe(true);
    const flying = frames.filter(({ f }) => f.shots.some((s) => s.kind === 'rocket'));
    for (const { f, fx } of flying) expect(fx.filter((e) => e.key === 'flame').length).toBe(f.shots.filter((s) => s.kind === 'rocket').length); // its engine fire
    expect(flying.flatMap(({ fx }) => fx.map((e) => e.key)).some((k) => OWL_FX.guns.smoke.includes(k))).toBe(true);
    const booms = frames.filter(({ f }) => f.events.some((e) => e.type === 'boom'));
    expect(booms.length).toBeGreaterThan(0);
  });
});
