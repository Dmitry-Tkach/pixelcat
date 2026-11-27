// The Storm Owl's flight (systems/adventure/owlFlight.js): its six flying behaviours and its attacks.
import { describe, expect, it } from 'vitest';
import { FLIGHT, OwlFlight, facingParts } from '../src/systems/adventure/owlFlight.js';
import { OWL_MOVES } from '../src/systems/adventure/owlRig.js';

const VIEW = { w: 1280, h: 720 };
// Flies it for `seconds`: every frame's state.
const fly = (seconds, options = {}, cat = 300) => {
  const f = new OwlFlight({ view: VIEW, random: () => 0.5, ...options });
  const frames = [];
  for (let t = 0; t < seconds; t += 1 / 60) frames.push(f.update(1 / 60, { catX: cat, catY: 490 }));
  return frames;
};

describe('the Storm Owl\'s flight', () => {
  it('goes through its behaviours: hover, glide, pass, depth, and perch where there is a branch', () => {
    const states = new Set(fly(40, { branch: { x: 1050, y: 300 } }).map((f) => f.state));
    expect([...states].sort()).toEqual(['depth', 'feathers', 'glide', 'hover', 'pass', 'perch', 'ram', 'swoop']);
    expect(new Set(fly(40).map((f) => f.state)).has('perch')).toBe(false); // no branch, no perch
  });
  it('plays a move its body has, and gives only numbers', () => {
    for (const f of fly(40, { branch: { x: 1050, y: 300 } })) {
      expect(OWL_MOVES[f.move], f.move).toBeDefined();
      for (const v of [f.x, f.y, f.size, f.facing, f.haze]) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('passes: leaves the screen on one side and comes back from the other, turned round', () => {
    const frames = fly(20);
    const gone = frames.findIndex((f) => f.state === 'pass' && (f.x < 0 || f.x > VIEW.w));
    expect(gone).toBeGreaterThan(0);
    const back = frames.slice(gone).find((f) => f.state === 'pass' && f.x > 0 && f.x < VIEW.w);
    expect(Math.sign(back.facing)).toBe(-Math.sign(frames[gone].facing));
  });
  it('grows towards the camera and shrinks into the distance, misty there', () => {
    const depth = fly(45).filter((f) => f.state === 'depth');
    expect(Math.max(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.near, 1);
    expect(Math.min(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.far, 1);
    expect(Math.max(...depth.map((f) => f.haze))).toBeGreaterThan(0.9);
  });
  it('flips round at once with a bounce and a puff of feathers, and never twitches', () => {
    const frames = fly(40);
    const turns = frames.map((f, i) => i > 0 && f.facing !== frames[i - 1].facing && f.x > 0 && f.x < VIEW.w ? i : -1).filter((i) => i > 0);
    expect(turns.length).toBeGreaterThan(1);
    for (const i of turns) {
      expect(frames[i].burst).toBe(true);
      expect(frames[i].wide).toBeGreaterThan(1.1); // wide and short first
      expect(frames[i].tall).toBeLessThan(0.9);
      expect(Math.min(...frames.slice(i, i + 20).map((f) => f.wide))).toBeLessThan(1); // then tall and thin
      expect(frames[i + Math.ceil(FLIGHT.turn.s * 60) + 1].wide).toBe(1); // and still again
    }
    // Watching the cat, it waits before turning again.
    const hoverTurns = turns.filter((i) => frames[i].state === 'hover' || frames[i].state === 'perch');
    for (let j = 1; j < hoverTurns.length; j++) expect((hoverTurns[j] - hoverTurns[j - 1]) / 60).toBeGreaterThan(FLIGHT.turn.restS - 0.02);
  });
  it('turns only when the cat is clearly on its other side', () => {
    const f = new OwlFlight({ view: VIEW, start: { x: 640, y: 200 } });
    expect(f.facing).toBe(1);
    f.faceCat(640 - FLIGHT.turn.dead + 20); // just past it, on its left: no turn
    expect(f.facing).toBe(1);
    f.faceCat(100);
    expect(f.facing).toBe(-1);
    f.faceCat(1200); // it has only just turned: it waits
    expect(f.facing).toBe(-1);
  });
  it('lands on its branch, sits there taunting, then flies on', () => {
    const branch = { x: 1050, y: 300 };
    const sitting = fly(40, { branch }).filter((f) => f.move === 'perch' || f.move === 'perchLaugh');
    expect(sitting.length).toBeGreaterThan(60);
    for (const f of sitting) expect(Math.hypot(f.x - branch.x, f.y - branch.y)).toBeLessThan(1);
    expect(sitting.some((f) => f.move === 'perchLaugh')).toBe(true);
  });
  it('winds up before every attack: no harm and no feathers until its wind-up is done', () => {
    const frames = fly(40);
    for (const [attack, windup] of [['swoop', 'swoopTuck'], ['ram', 'ramWindup'], ['feathers', 'featherWindup']]) {
      const first = frames.findIndex((f) => f.state === attack && f.move === windup);
      expect(first, attack).toBeGreaterThan(0);
      const before = frames.slice(0, first).filter((f) => f.state === attack);
      expect(before.some((f) => f.harmful || f.events.length)).toBe(false);
    }
  });
  it('backs off far from the cat before it shoots its feathers', () => {
    const frames = fly(10);
    const fired = frames.findIndex((f) => f.events.some((e) => e.type === 'feathers'));
    expect(Math.abs(frames[fired].x - 300)).toBeGreaterThan(VIEW.w * FLIGHT.feathers.away - 40);
  });
  it('fires a fan of feathers at the cat, which fly tip first and vanish', () => {
    const frames = fly(10);
    const fired = frames.findIndex((f) => f.events.some((e) => e.type === 'feathers'));
    expect(frames[fired].shots).toHaveLength(FLIGHT.feathers.count);
    const later = frames[fired + 20].shots, middle = later[Math.floor(later.length / 2)];
    expect(middle.x).toBeLessThan(frames[fired].shots[2].x); // towards the cat (on its left, below)
    expect(middle.y).toBeGreaterThan(frames[fired].shots[2].y);
    expect(frames[fired + Math.ceil(FLIGHT.feathers.lifeS * 60) + 2].shots).toHaveLength(0);
  });
  it('dives down to the cat\'s height in a swoop, and charges across at it in a ram, hurting only then', () => {
    const frames = fly(40);
    const dive = frames.filter((f) => f.state === 'swoop' && f.harmful);
    expect(Math.max(...dive.map((f) => f.y))).toBeGreaterThan(VIEW.h * FLIGHT.swoop.catHeight - 30);
    const ram = frames.filter((f) => f.state === 'ram' && f.harmful);
    expect(Math.max(...ram.map((f) => f.x)) - Math.min(...ram.map((f) => f.x))).toBeGreaterThan(VIEW.w * 0.7);
    expect(frames.filter((f) => f.harmful).every((f) => f.state === 'swoop' || f.state === 'ram')).toBe(true);
  });
  it('mirrors its picture to face left, and squashes it for its bounce', () => {
    const parts = [{ key: 'a', x: 10, y: 5, rotation: 0.2, scaleX: 1, scaleY: 1 }];
    expect(facingParts(parts, -1)[0]).toMatchObject({ x: -10, rotation: -0.2, scaleX: -1 });
    expect(facingParts(parts, 1, 1.2, 0.8)[0]).toMatchObject({ x: 12, y: 4, scaleX: 1.2, scaleY: 0.8 });
  });
});
