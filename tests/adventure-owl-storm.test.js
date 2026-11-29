// The Storm Owl's feather storm (systems/adventure/owlFlight.js, its attack 'storm'; the owner's
// choice, 2026-11-29): up out of the view, waves of feathers raining down with a gap in each, then back
// down worn out and dizzy, open to a hit.
import { describe, expect, it } from 'vitest';
import { FLIGHT, OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OwlSounds } from '../src/systems/adventure/owlSounds.js';
import { OWL_FIGHT } from '../src/data/adventure/owl.js';
import { SOUNDS } from '../src/data/sounds.js';

// A fight's view (the game's screen in the world's px, at its camera's zoom) and its flat ground.
const VIEW = { w: 1422, h: 800 }, GROUND = 680;
// The cat: how fast he runs (the level's speed), and half his body's width with a feather tip's reach.
const RUN = 420, SAFE = 50 + 14;

// Plays one storm, the cat standing at catX; gathers each frame.
const storm = ({ mistakes = true, enraged = false, catX = 400 } = {}) => {
  const owl = new OwlFlight({ view: VIEW, ground: GROUND, order: ['storm', 'hover'], mistakes, enraged, random: () => 0.5 });
  const frames = [];
  for (let t = 0; t < 20; t += 1 / 60) {
    const f = owl.update(1 / 60, { catX, catY: GROUND - 40 });
    frames.push({ t, f, shots: owl.shots.map((s) => ({ ...s })) });
    if (f.state !== 'storm') break;
  }
  return { owl, frames };
};
const events = (frames, type) => frames.flatMap(({ t, f }) => f.events.filter((e) => e.type === type).map((e) => ({ ...e, t })));

describe('the owl\'s feather storm', () => {
  it('shouts, then flies up out of the view, unseen while its feathers fall', () => {
    const { frames } = storm();
    expect(frames[0].f.move).toBe('shout');
    const raining = frames.filter(({ f }) => f.state === 'storm' && f.y < -100);
    expect(raining.length).toBeGreaterThan(60);
    const [first] = events(frames, 'rain');
    expect(frames.find(({ t }) => t >= first.t).f.y).toBeLessThan(0); // up and gone before the first wave
  });

  it('rains its waves, each a row across the view with one gap, every gap somewhere else', () => {
    const { frames } = storm();
    const waves = events(frames, 'rain');
    expect(waves).toHaveLength(FLIGHT.storm.waves);
    expect(new Set(waves.map((w) => Math.round(w.gap))).size).toBe(waves.length);
    for (const wave of waves) {
      const at = frames.find(({ t }) => t >= wave.t);
      const row = at.shots.filter((s) => Math.abs(s.y - FLIGHT.storm.from) < 1).map((s) => s.x);
      expect(row).toHaveLength(wave.count);
      // Feathers all the way across but for the gap: none near enough to touch a cat standing in it.
      expect(row.every((x) => Math.abs(x - wave.gap) > SAFE)).toBe(true);
      expect(Math.min(...row)).toBeLessThan(VIEW.w * 0.15);
      expect(Math.max(...row)).toBeGreaterThan(VIEW.w * 0.85);
    }
  });

  it('drops its feathers straight down, hurting until they stick in the ground', () => {
    const { frames } = storm();
    const falling = frames.flatMap(({ f }) => f.shots).filter((s) => !s.stuck);
    expect(falling.length).toBeGreaterThan(0);
    expect(falling.every((s) => Math.abs(s.angle - Math.PI / 2) < 1e-9 && s.harmful)).toBe(true);
    expect(events(frames, 'stick').length).toBeGreaterThan(20);
    expect(frames.flatMap(({ f }) => f.shots).filter((s) => s.stuck).every((s) => !s.harmful)).toBe(true);
  });

  it('gives the cat time to run from one gap to the next, and shows him where first', () => {
    for (const enraged of [false, true]) {
      const F = new OwlFlight({ view: VIEW, enraged }).tuned('storm');
      const fallS = (GROUND - (F.from + FLIGHT.feathers.tipReach)) / F.speed;
      // Each wave shows before the one before it lands, so he knows where to run as he's freed.
      expect(F.everyS).toBeLessThan(fallS);
      const gaps = F.gaps.map((g) => g * VIEW.w);
      for (let i = 1; i < gaps.length; i++) {
        // He stays in the last gap till its wave lands; then everyS to the next, with half a second to react.
        const runS = Math.abs(gaps[i] - gaps[i - 1]) / RUN + 0.5;
        expect(F.everyS, `wave ${i}, enraged ${enraged}`).toBeGreaterThan(runS);
      }
    }
  });

  it('comes back worn out: it drops onto the ground away from the cat and sits dizzy, open to a hit', () => {
    const { owl, frames } = storm({ catX: 300 });
    const crash = events(frames, 'crash');
    expect(crash).toHaveLength(1);
    expect(crash[0].into).toBe('ground');
    expect(crash[0].y).toBe(GROUND);
    expect(crash[0].x).toBeGreaterThan(VIEW.w / 2); // the far side from him
    const open = frames.filter(({ f }) => f.open);
    expect(open.length / 60).toBeGreaterThan(FLIGHT.storm.dizzyS - 0.1);
    expect(open.every(({ f }) => f.move === 'dizzy')).toBe(true);
    // Never harmful all the while: it's worn out.
    expect(frames.some(({ f }) => f.harmful)).toBe(false);
    // And a hit there counts.
    const again = new OwlFlight({ view: VIEW, ground: GROUND, order: ['storm', 'hover'], random: () => 0.5 });
    let hit = false;
    for (let t = 0; t < 20 && !hit; t += 1 / 60) { again.update(1 / 60, { catX: 300, catY: GROUND - 40 }); hit = again.hit(); }
    expect(hit).toBe(true);
    expect(owl.state.name).toBe('hover');
  });

  it('flies back in instead, never open, where it makes no mistakes', () => {
    const { frames } = storm({ mistakes: false });
    expect(frames.some(({ f }) => f.open)).toBe(false);
    expect(events(frames, 'crash')).toHaveLength(0);
  });

  it('is quicker enraged, as in the last fight, where it opens the fight', () => {
    const calm = new OwlFlight({ view: VIEW }).tuned('storm'), mad = new OwlFlight({ view: VIEW, enraged: true }).tuned('storm');
    expect(mad.speed).toBeGreaterThan(calm.speed);
    expect(mad.everyS).toBe(calm.everyS); // never closer together: his time to run stays
    const last = OWL_FIGHT.stages.at(-1);
    expect(last.order.slice(0, 2)).toEqual(['hover', 'storm']);
    expect(OWL_FIGHT.stages.slice(0, -1).some((s) => s.order.includes('storm'))).toBe(false);
  });

  it('whooshes up, rushes with each wave, and thunks once a frame however many feathers land', () => {
    const { frames } = storm();
    const sounds = new OwlSounds({ random: () => 0.5 });
    const heard = frames.map(({ f }) => sounds.update(1 / 60, f));
    const all = heard.flat();
    expect(all.filter((c) => c.sfx === 'owlFeatherRain')).toHaveLength(FLIGHT.storm.waves);
    expect(all.some((c) => c.sfx === 'owlWhoosh')).toBe(true);
    expect(all.some((c) => c.sfx === 'owlGroundCrash')).toBe(true);
    expect(heard.every((cues) => cues.filter((c) => c.sfx === 'owlFeatherStick').length <= 1)).toBe(true);
    for (const c of all) if (c.sfx) expect(SOUNDS[c.sfx], c.sfx).toBeDefined();
  });
});
