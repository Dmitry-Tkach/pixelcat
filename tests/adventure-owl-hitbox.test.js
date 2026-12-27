// The Storm Owl's body box in its fights (systems/adventure/owlHitBox.js): round its drawn parts, its
// legs and talons too, so the cat's rounds (fired low, from his gun) reach it when it sits dazed on
// the ground after a missed swoop.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { owlBodyBox } from '../src/systems/adventure/owlHitBox.js';
import { OWL_MOVES, owlPose } from '../src/systems/adventure/owlRig.js';
import { facingParts } from '../src/systems/adventure/owlFlight.js';
import { OWL_CHASE } from '../src/data/adventure/owl.js';
import { ADVENTURE_HERO } from '../src/data/adventure/index.js';

const { parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8'));
// Its parts as the level draws them (AdventureOwl.draw), at its size in the level, its middle at 0, 0.
const drawn = (move, t, facing = 1, wide = 1) => facingParts(owlPose(parts, OWL_MOVES[move].pose(t)), facing, wide, 1).map((p) => ({
  key: p.key, w: parts[p.key].w, h: parts[p.key].h, x: p.x * OWL_CHASE.size, y: p.y * OWL_CHASE.size, rotation: p.rotation,
  scaleX: p.scaleX * OWL_CHASE.size, scaleY: p.scaleY * OWL_CHASE.size, origin: { x: p.pivot.x / parts[p.key].w, y: p.pivot.y / parts[p.key].h },
}));

describe("the Storm Owl's body box", () => {
  it('reaches down to where his rounds fly when it sits dazed on the ground after a missed swoop', () => {
    const feet = 95; // its middle over the ground then (owlFlight.js, STUCK_SWOOP.feet)
    const shotY = feet - 41 * ADVENTURE_HERO.scale; // his rounds, over the ground (AdventureMoves GUN.muzzleY)
    for (let t = 0; t < 2.6; t += 0.2) {
      const box = owlBodyBox(drawn('dizzy', t)); // dazed, as after a ram into a stone (2026-12-27)
      expect(box.bottom, `at ${t.toFixed(1)} s`).toBeGreaterThan(shotY + 12);
      expect(box.top).toBeLessThan(-40);
    }
  });
  it('leaves its wings out, and is mirrored with it', () => {
    const right = owlBodyBox(drawn('fly', 0)), left = owlBodyBox(drawn('fly', 0, -1));
    expect(right.right - right.left).toBeLessThan(OWL_CHASE.size * 400);
    expect(left.left).toBeCloseTo(-right.right, 3);
    expect(left.right).toBeCloseTo(-right.left, 3);
  });
  it('narrows with it in a turn', () => {
    const full = owlBodyBox(drawn('fly', 0)), thin = owlBodyBox(drawn('fly', 0, 1, 0.1));
    expect(thin.right - thin.left).toBeLessThan((full.right - full.left) * 0.2);
  });
});
