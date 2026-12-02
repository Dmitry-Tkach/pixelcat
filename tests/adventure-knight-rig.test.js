// The practice knight's puppet (systems/adventure/knightRig.js): his rest pose is his parts' rest
// places, his boots stay planted as he breathes, his thighs still reach his hips, and his idle loops.
import { describe, expect, it } from 'vitest';
import { KNIGHT_BONES, KNIGHT_PARTS } from '../src/data/adventure/knight.js';
import { apply, blendPoses, invert, knightBones, knightEyes, knightPose, KNIGHT_IDLE, multiply, IDENTITY } from '../src/systems/adventure/knightRig.js';

const near = (a, b, d = 1e-6) => Math.abs(a - b) <= d;

describe('the knight puppet', () => {
  it('multiplies transforms in order', () => {
    const move = [1, 0, 0, 1, 10, 0], turn = [0, 1, -1, 0, 0, 0]; // turn a quarter, clockwise on screen
    expect(apply(multiply(move, turn), [1, 0])).toEqual([10, 1]);
    expect(apply(multiply(IDENTITY, move), [0, 0])).toEqual([10, 0]);
  });

  it('inverts a transform', () => {
    const m = [0.8, 0.3, -0.2, 1.1, 12, -7];
    const [x, y] = apply(invert(m), apply(m, [5, 9]));
    expect(near(x, 5) && near(y, 9)).toBe(true);
  });

  it('blends two poses gently, from one to the other', () => {
    expect(blendPoses('stand', 'ready', 0)['arm-l'].turn).toBe(0);
    expect(blendPoses('stand', 'ready', 1)['arm-l'].turn).toBe(58);
    expect(blendPoses('stand', 'ready', 0.5)['arm-l'].turn).toBeCloseTo(29, 6);
  });

  it('in the ready stance, his soles stay on the ground and his thighs reach his hips', () => {
    for (const t of [null, 0.7, KNIGHT_IDLE.seconds / 2]) {
      const bones = knightBones(t, 'ready');
      for (const side of ['l', 'r']) {
        const sole = apply(bones[`shin-${side}`], KNIGHT_BONES[`shin-${side}`].pivot);
        expect(near(sole[1], 0)).toBe(true);
        const reach = KNIGHT_BONES[`thigh-${side}`].reach;
        const hip = apply(bones.hips, reach.point), top = apply(bones[`thigh-${side}`], reach.point);
        expect(near(top[0], hip[0], 1e-6) && near(top[1], hip[1], 1e-6)).toBe(true);
      }
    }
  });

  it('puts every part at its rest place when nothing moves', () => {
    const { parts } = knightPose(null);
    expect(parts.map((p) => p.part)).toEqual(KNIGHT_PARTS.map((p) => p.part));
    parts.forEach((p, i) => {
      expect(near(p.x, KNIGHT_PARTS[i].x)).toBe(true);
      expect(near(p.y, KNIGHT_PARTS[i].y)).toBe(true);
    });
  });

  it('every bone has a known parent, and every part a known bone', () => {
    for (const b of Object.values(KNIGHT_BONES)) if (b.parent) expect(KNIGHT_BONES[b.parent]).toBeDefined();
    for (const p of KNIGHT_PARTS) expect(KNIGHT_BONES[p.bone]).toBeDefined();
  });

  it('keeps his boots planted and his thighs on his hips as he sinks', () => {
    const half = KNIGHT_IDLE.seconds / 2; // the deepest point of his breath
    const bones = knightBones(half);
    for (const side of ['l', 'r']) {
      expect(apply(bones[`shin-${side}`], [0, 0])).toEqual([0, 0]);
      const reach = KNIGHT_BONES[`thigh-${side}`].reach;
      const hip = apply(bones.hips, reach.point);
      const thighTop = apply(bones[`thigh-${side}`], reach.point);
      expect(near(thighTop[0], hip[0], 1e-6) && near(thighTop[1], hip[1], 1e-6)).toBe(true);
    }
    expect(near(apply(bones.hips, [0, 0])[1], KNIGHT_IDLE.bob)).toBe(true);
  });

  it('loops: the end of his idle is its start', () => {
    const a = knightPose(0).parts, b = knightPose(KNIGHT_IDLE.seconds).parts;
    a.forEach((p, i) => {
      expect(near(p.x, b[i].x, 1e-6) && near(p.y, b[i].y, 1e-6)).toBe(true);
    });
  });

  it('blinks: eyes shut a moment, then open', () => {
    const { closed, squash } = KNIGHT_IDLE.blink;
    expect(knightEyes(null)).toBe(1);
    expect(knightEyes(closed / 2)).toBeCloseTo(squash, 6);
    expect(knightEyes(closed * 2)).toBe(1);
  });
});
