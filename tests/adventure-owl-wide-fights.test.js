// The owl's fights in places wider than the screen (the owner's wish, 2026-11-29): the camera slides
// with the cat, and the owl, its little owls and their attacks stay in the world, so running from them
// works; its rams crash near him; its storm covers the whole place.
import { describe, expect, it } from 'vitest';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OWLET, Owlet } from '../src/systems/adventure/owletFlight.js';

const VIEW = { w: 1422, h: 800 }, GROUND = 680, STEP = 1 / 60;

describe('the owl in a fight wider than the screen', () => {
  it('stays in the world as the camera moves, with the places its moves keep; in a chase it flies along with the view', () => {
    const fight = new OwlFlight({ view: VIEW, ground: GROUND, order: ['swoop', 'hover'], random: () => 0.5 });
    for (let t = 0; t < 2.5; t += STEP) fight.update(STEP, { catX: 400, catY: 630 });
    const was = { x: fight.x, aim: fight.state.aim && { ...fight.state.aim } };
    fight.pan(100, 0);
    expect(fight.x).toBeCloseTo(was.x - 100);
    if (was.aim) expect(fight.state.aim.x).toBeCloseTo(was.aim.x - 100);
    const chase = new OwlFlight({ view: VIEW, ground: GROUND, chase: true, random: () => 0.5 });
    chase.update(STEP, { catX: 400, catY: 630 });
    const x = chase.x;
    chase.pan(100, 0);
    expect(chase.x).toBe(x);
  });

  it('charges the way with a stone nearest past the cat, and on beyond the screen to crash into it', () => {
    // The cat on the right of the view; the near stone past him off the left (his side of it is far),
    // the other off the right, close past him.
    const owl = new OwlFlight({ view: VIEW, ground: GROUND, order: ['ram', 'hover'], patterns: { crash: [true] }, random: () => 0.5 });
    owl.stones = [{ left: -900, right: -800 }, { left: VIEW.w + 150, right: VIEW.w + 250 }];
    let crash = null;
    for (let t = 0; t < 6 && !crash; t += STEP) crash = owl.update(STEP, { catX: 1100, catY: 630 }).events.find((e) => e.type === 'crash');
    expect(crash?.into).toBe('stone');
    expect(crash.x).toBe(VIEW.w + 150); // the near one, off the screen
  });

  it('rains its storm over the whole place, past the screen\'s edges, its gap on the screen', () => {
    const owl = new OwlFlight({ view: VIEW, ground: GROUND, order: ['storm', 'hover'], random: () => 0.5 });
    owl.arena = { left: -600, right: VIEW.w + 500 };
    let wave = null;
    for (let t = 0; t < 6 && !wave; t += STEP) wave = owl.update(STEP, { catX: 400, catY: 630 }).events.find((e) => e.type === 'rain');
    const xs = owl.shots.map((s) => s.x);
    expect(Math.min(...xs)).toBeLessThan(-500);
    expect(Math.max(...xs)).toBeGreaterThan(VIEW.w + 400);
    expect(wave.gap).toBeGreaterThan(0);
    expect(wave.gap).toBeLessThan(VIEW.w);
  });
});

describe('a little owl in a fight wider than the screen', () => {
  // The camera follows the cat (he stays in the middle of the view): each frame the view moves by his
  // step, and the owlet is panned by it, as the game does.
  const chase = (runFrom) => {
    const o = new Owlet({ view: VIEW, spot: { x: 900, y: 140 }, from: { x: 900, y: 140 }, ground: GROUND, random: () => 0 });
    for (let t = 0; t < 2; t += STEP) o.update(STEP, { catX: 711, catY: 630, time: t });
    o.lockOn();
    let world = 0, last = 711, closest = Infinity;
    for (let t = 0; t < 4; t += STEP) {
      const step = t >= runFrom ? -420 * STEP : 0; // he runs left
      world += step;
      o.pan(step, 0); // the camera slides with him
      const f = o.update(STEP, { catX: 711, catY: 630, catVx: (711 - last + step) / STEP, time: 2 + t });
      last = 711;
      if (f.harmful) closest = Math.min(closest, Math.hypot(f.x - 711, f.y - 630));
    }
    return closest;
  };

  it('still catches him if he stands still', () => {
    expect(chase(99)).toBeLessThan(OWLET.body);
  });

  it('can be outrun: running at the last moment, the camera following him, it misses', () => {
    // From when it's near (its run starts after its yell, OWLET.lock.s).
    expect(chase(OWLET.lock.s + 0.45)).toBeGreaterThan(OWLET.body + 20);
  });
});
