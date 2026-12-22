import { describe, expect, it } from 'vitest';
import { TRAPS } from '../src/data/adventure/traps.js';
import { fallStep, noseAngle } from '../src/systems/adventure/dartFlight.js';

const rules = TRAPS.wood.idol.dartFall;

// Its whole fall, a frame at a time: where it is each frame.
function fall(vx, frames = 30, ms = 1000 / 60) {
  const path = [];
  let at = { x: 0, y: 0, vx, vy: 0 };
  for (let i = 0; i < frames; i++) { at = fallStep(at, ms, rules); path.push(at); }
  return path;
}

describe("an idol's spent dart, falling away", () => {
  it('flies on as it drops, in a curve, not straight down', () => {
    const path = fall(560);
    const last = path.at(-1);
    expect(last.x).toBeGreaterThan(100); // still going forward
    expect(last.y).toBeGreaterThan(60); // and well down
    // Each frame it moves on less and drops more: a curve.
    for (let i = 1; i < path.length; i++) {
      expect(path[i].vx).toBeLessThan(path[i - 1].vx);
      expect(path[i].vy).toBeGreaterThan(path[i - 1].vy);
    }
  });

  it('falls the same way to the left, mirrored', () => {
    const right = fall(560).at(-1), left = fall(-560).at(-1);
    expect(left.x).toBeCloseTo(-right.x);
    expect(left.y).toBeCloseTo(right.y);
  });

  it('turns its nose down along its path, whichever way it flies', () => {
    expect(noseAngle(560, 0)).toBeCloseTo(0);
    expect(noseAngle(-560, 0)).toBeCloseTo(0);
    expect(noseAngle(100, 100)).toBeCloseTo(Math.PI / 4); // flying right: turned clockwise, nose down
    expect(noseAngle(-100, 100)).toBeCloseTo(-Math.PI / 4); // flying left (mirrored): the other way, nose down
    const path = fall(560);
    expect(path.at(-1).angle).toBeGreaterThan(path[0].angle);
  });
});
