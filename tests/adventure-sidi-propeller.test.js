import { describe, expect, it } from 'vitest';
import { SIDI_MOVES, sidiFrameKey } from '../src/data/adventure/sidi.js';
import { SIDI_PROPELLER_FRAMES } from '../src/data/adventure/sidiPropellerFrames.js';
import { bladeEnds, frameToWorld } from '../src/systems/adventure/sidiPropeller.js';

const at = { hub: [60, 50], tip: [40, 60], thick: 8 };
const near = (p, x, y) => { expect(p.x).toBeCloseTo(x); expect(p.y).toBeCloseTo(y); };

describe("Sidi's propeller, spinning", () => {
  it('sweeps its blades out to the blur and back, the front one always on the blur side', () => {
    const flat = bladeEnds(at, 0); // lying along the disc: out to its tip, and the other as far behind
    near(flat.front, 40, 60);
    near(flat.back, 80, 40);
    const end = bladeEnds(at, Math.PI / 2); // pointing at the eye: short, only the disc's thickness
    expect(Math.hypot(end.front.x - 60, end.front.y - 50)).toBeCloseTo(4);
    for (let phase = 0; phase < 2 * Math.PI; phase += 0.3) {
      const { front } = bladeEnds(at, phase);
      expect(front.x).toBeLessThanOrEqual(60 + 4); // toward the tip (to the left here), give or take the disc
    }
    near(bladeEnds(at, Math.PI).front, 40, 60); // half a turn on: the other blade lies there now
  });

  it('puts a point of her frame in the world, mirrored when she faces left', () => {
    const place = { x: 500, y: 300, ox: 100, oy: 188, scale: 0.8, flip: false };
    near(frameToWorld({ x: 60, y: 50 }, place), 500 - 32, 300 - 110.4);
    near(frameToWorld({ x: 60, y: 50 }, { ...place, flip: true }), 500 + 32, 300 - 110.4);
  });

  it('was found in every frame she flies in, and in none she stands in', () => {
    const flying = ['Fly', 'Carry', 'Drop', 'Throw', 'CutRope', 'PullChain', 'Cheer'];
    for (const move of flying) {
      for (let frame = 1; frame <= SIDI_MOVES[move].frames; frame++) {
        expect(SIDI_PROPELLER_FRAMES[sidiFrameKey(move, frame)], `${move} ${frame}`).toBeDefined();
      }
    }
    for (let frame = 1; frame <= SIDI_MOVES.Stand.frames; frame++) expect(SIDI_PROPELLER_FRAMES[sidiFrameKey('Stand', frame)]).toBeUndefined();
    // Each over her pack, up by her head, its blur reaching out away from her face.
    for (const { hub, tip, thick } of Object.values(SIDI_PROPELLER_FRAMES)) {
      expect(tip[0]).toBeLessThan(hub[0]);
      expect(hub[1]).toBeLessThan(110);
      expect(thick).toBeGreaterThan(2);
    }
  });
});
