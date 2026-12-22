// The cat's footsteps (systems/adventure/adventureFootsteps.js): light, soft, following the ground he covers.
import { describe, expect, it } from 'vitest';
import { FOOTSTEPS, Footsteps } from '../src/systems/adventure/adventureFootsteps.js';
import { SOUNDS } from '../src/data/sounds.js';

const walk = (seconds, state) => {
  const steps = new Footsteps({ random: () => 0.5 });
  const heard = [];
  for (let t = 0; t < seconds; t += 1 / 60) { const s = steps.update(1 / 60, state(t)); if (s) heard.push({ ...s, t }); }
  return heard;
};

describe('the cat\'s footsteps', () => {
  it('come as he covers the ground: quicker running, slower walking, left and right in turn', () => {
    const running = walk(2, () => ({ onGround: true, speed: 420 }));
    const walking = walk(2, () => ({ onGround: true, speed: 160 }));
    expect(running.length).toBeCloseTo((2 * 420) / FOOTSTEPS.stride, -0.5);
    expect(walking.length).toBeLessThan(running.length / 2);
    running.forEach((s, i) => expect(s.sfx).toBe(FOOTSTEPS.sounds[(i + 1) % 2]));
    for (const s of running) { expect(SOUNDS[s.sfx]).toBeDefined(); expect(s.volume).toBeLessThanOrEqual(1); }
  });
  it('are silent standing still, in the air, and climbing, swimming, sliding or dashing', () => {
    expect(walk(2, () => ({ onGround: true, speed: 0 }))).toHaveLength(0);
    expect(walk(2, () => ({ onGround: false, speed: 420 }))).toHaveLength(0);
    expect(walk(2, () => ({ onGround: true, speed: 420, busy: true }))).toHaveLength(0);
  });
  it('come soon after he lands or sets off', () => {
    const heard = walk(2, (t) => ({ onGround: t > 1, speed: 420 }));
    expect(heard[0].t - 1).toBeLessThan((FOOTSTEPS.stride * (1 - FOOTSTEPS.firstShare)) / 420 + 0.05);
  });
});
