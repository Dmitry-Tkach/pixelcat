// The Storm Owl's last fight, the hardest (the owner's choice, 2026-11-29): its weak moments shorter,
// fires on the ground where its feathers and rockets land (systems/adventure/groundFires.js), and its
// last stand: its fury, and little owls fighting beside it.
import { describe, expect, it } from 'vitest';
import { GROUND_FIRE, GroundFires } from '../src/systems/adventure/groundFires.js';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OwletSquad } from '../src/systems/adventure/owletFlight.js';
import { OWL_FIGHT } from '../src/data/adventure/owl.js';

const VIEW = { w: 1422, h: 800 }, GROUND = 680, STEP = 1 / 60;
const last = OWL_FIGHT.stages.at(-1);

describe('the last fight\'s settings', () => {
  it('is the only one with shorter weak moments, fires and a last stand', () => {
    expect(last.weak).toBeLessThan(1);
    expect(last.groundFire).toBe(true);
    expect(last.rally.afterHits).toBeLessThan(OWL_FIGHT.hits);
    for (const stage of OWL_FIGHT.stages.slice(0, -1)) {
      expect(stage.weak ?? 1).toBe(1);
      expect(stage.groundFire).toBeFalsy();
      expect(stage.rally).toBeUndefined();
    }
  });

  it('shortens its weak moments by its share', () => {
    const owl = new OwlFlight({ view: VIEW, weak: last.weak });
    expect(owl.tuned('swoop').stuckS).toBeCloseTo(FLIGHT.swoop.stuckS * last.weak);
    expect(owl.tuned('ram').dizzyS).toBeCloseTo(FLIGHT.ram.dizzyS * last.weak);
    expect(owl.tuned('storm').dizzyS).toBeCloseTo(FLIGHT.storm.dizzyS * last.weak);
    // ...and still gives him time to hit it.
    expect(owl.tuned('swoop').stuckS).toBeGreaterThan(1.5);
  });
});

describe('fires on the ground', () => {
  it('burn where they land, hurt only what touches them, and die down', () => {
    const fires = new GroundFires();
    fires.light(500, 680);
    const on = { left: 480, right: 520, top: 600, bottom: 680 }, beside = { left: 560, right: 600, top: 600, bottom: 680 }, over = { left: 480, right: 520, top: 500, bottom: 600 };
    expect(fires.touches(on)).toBe(true);
    expect(fires.touches(beside)).toBe(false);
    expect(fires.touches(over)).toBe(false); // jumping over it
    for (let t = 0; t < GROUND_FIRE.lifeS + 0.1; t += STEP) fires.update(STEP);
    expect(fires.fires).toHaveLength(0);
    expect(fires.touches(on)).toBe(false);
  });

  it('one landing by another makes it burn again, never more than a few at once, and they go out with their island', () => {
    const fires = new GroundFires();
    fires.light(500, 680);
    fires.light(510, 680);
    expect(fires.fires).toHaveLength(1);
    for (let i = 0; i < 30; i++) fires.light(i * 100, 680);
    expect(fires.fires.length).toBeLessThanOrEqual(GROUND_FIRE.most);
    fires.light(5000, 400);
    fires.putOut(4900, 5100, 400);
    expect(fires.fires.some((f) => f.x === 5000)).toBe(false);
  });
});

describe('its last stand', () => {
  it('rages and screams, then calls its little owls and goes on attacking itself', () => {
    const owl = new OwlFlight({ view: VIEW, ground: GROUND, order: last.order, patterns: last.patterns, enraged: true, weak: last.weak, random: () => 0.5 });
    owl.update(STEP, { catX: 400, catY: 630 });
    owl.rally();
    owl.next();
    const seen = [];
    for (let t = 0; t < 12; t += STEP) seen.push(owl.update(STEP, { catX: 400, catY: 630 }));
    const fury = seen.findIndex((f) => f.events.some((e) => e.type === 'fury')), order = seen.findIndex((f) => f.events.some((e) => e.type === 'order' && e.rally));
    expect(fury).toBeGreaterThanOrEqual(0);
    expect(order).toBeGreaterThan(fury);
    expect(seen.slice(order).every((f) => f.furious)).toBe(true); // glowing from then on
    expect(seen.slice(order + 1).some((f) => f.harmful || f.shots.length > 0)).toBe(true); // attacking itself
    expect(seen.slice(order + 1).some((f) => f.state === 'command')).toBe(false); // not watching
  });

  it('brings fewer little owls, one at him at a time, with longer waits', () => {
    const squad = new OwletSquad({ view: VIEW, ground: GROUND, random: () => 0.5, ...last.rally.squad });
    let most = 0;
    const yells = [];
    for (let t = 0; t < 30; t += STEP) {
      const r = squad.update(STEP, { catX: 400, catY: 630 });
      most = Math.max(most, r.owlets.filter((o) => ['lock', 'run'].includes(o.state)).length);
      if (r.events.some((e) => e.type === 'yell')) yells.push(t);
    }
    expect(squad.sent).toBe(last.rally.squad.count);
    expect(most).toBe(1);
    for (let i = 1; i < yells.length; i++) expect(yells[i] - yells[i - 1]).toBeGreaterThanOrEqual(last.rally.squad.gapS - STEP);
  });
});
