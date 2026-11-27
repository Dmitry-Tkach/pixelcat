// The Storm Owl's flight (systems/adventure/owlFlight.js): its six flying behaviours.
import { describe, expect, it } from 'vitest';
import { FLIGHT, OwlFlight, facingParts } from '../src/systems/adventure/owlFlight.js';
import { OWL_MOVES } from '../src/systems/adventure/owlRig.js';

const VIEW = { w: 1280, h: 720 };
// Flies it for `seconds`: every frame's state.
const fly = (seconds, options = {}, cat = 300) => {
  const f = new OwlFlight({ view: VIEW, random: () => 0.5, ...options });
  const frames = [];
  for (let t = 0; t < seconds; t += 1 / 60) frames.push(f.update(1 / 60, { catX: cat }));
  return frames;
};

describe('the Storm Owl\'s flight', () => {
  it('goes through its behaviours: hover, glide, pass, depth, and perch where there is a branch', () => {
    const states = new Set(fly(40, { branch: { x: 1050, y: 300 } }).map((f) => f.state));
    expect([...states].sort()).toEqual(['depth', 'glide', 'hover', 'pass', 'perch']);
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
    const depth = fly(30).filter((f) => f.state === 'depth');
    expect(Math.max(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.near, 1);
    expect(Math.min(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.far, 1);
    expect(Math.max(...depth.map((f) => f.haze))).toBeGreaterThan(0.9);
  });
  it('turns round through thin where it can be seen, never jumping from one way to the other', () => {
    const frames = fly(30);
    const seen = (f) => f.x > 0 && f.x < VIEW.w;
    for (let i = 1; i < frames.length; i++) if (seen(frames[i]) && seen(frames[i - 1])) expect(Math.abs(frames[i].facing - frames[i - 1].facing)).toBeLessThan(0.5);
  });
  it('lands on its branch, sits there taunting, then flies on', () => {
    const branch = { x: 1050, y: 300 };
    const sitting = fly(40, { branch }).filter((f) => f.move === 'perch' || f.move === 'perchLaugh');
    expect(sitting.length).toBeGreaterThan(60);
    for (const f of sitting) expect(Math.hypot(f.x - branch.x, f.y - branch.y)).toBeLessThan(1);
    expect(sitting.some((f) => f.move === 'perchLaugh')).toBe(true);
  });
  it('mirrors its picture to face left, and squashes it thin as it turns', () => {
    const parts = [{ key: 'a', x: 10, y: 5, rotation: 0.2, scaleX: 1, scaleY: 1 }];
    expect(facingParts(parts, -1)[0]).toMatchObject({ x: -10, rotation: -0.2, scaleX: -1 });
    expect(facingParts(parts, 0.2)[0].scaleX).toBeCloseTo(0.2);
  });
});
