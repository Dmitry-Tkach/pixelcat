import { describe, expect, it } from 'vitest';
import { SIDI_WANDER } from '../src/data/adventure/sidi.js';
import { nearestUnseen, newWander, overGunLine, wanderPlan } from '../src/systems/adventure/sidiWander.js';

// Pix standing at (1000, 600) facing right, and Sidi just over him.
const world = (over = {}) => ({
  cat: { x: 1000, feet: 600, facing: 1, speed: 0, still: false, ...over.cat },
  sidi: { x: 1000, y: 470, ...over.sidi },
  time: over.time ?? 0,
  things: over.things ?? (() => []),
  perchAt: over.perchAt ?? ((x, feet) => ({ x, y: feet })),
});
const half = () => 0.5;

describe("Sidi's free flight near Pix", () => {
  it('wanders to spots near him, always over his gun line, and moves on after a while', () => {
    const state = newWander();
    const plan = wanderPlan(state, world(), 16, half);
    expect(plan.mode).toBe('wander');
    expect(Math.abs(plan.target.x - 1000)).toBeLessThanOrEqual(SIDI_WANDER.ahead);
    expect(600 - plan.target.y).toBeGreaterThanOrEqual(SIDI_WANDER.up[0] - 10);
    const first = { ...state.offset };
    wanderPlan(state, world({ time: 10_000 }), 16, () => 0.9);
    expect(state.offset).not.toEqual(first);
  });

  it('keeps up when he runs, or when she is too far', () => {
    expect(wanderPlan(newWander(), world({ cat: { speed: 400 } }), 16, half).mode).toBe('keepUp');
    expect(wanderPlan(newWander(), world({ sidi: { x: 1600, y: 470 } }), 16, half).mode).toBe('keepUp');
  });

  it('flies over to look at something near him, once only', () => {
    const coin = { id: 'c1', x: 1100, y: 560, kind: 'coin' };
    const state = newWander();
    const plan = wanderPlan(state, world({ things: () => [coin] }), 16, half);
    expect(plan.mode).toBe('look');
    expect(plan.target.x).toBe(1100);
    expect(plan.face).toBe(1);
    // Later, it has been seen: she wanders.
    const later = wanderPlan(state, world({ time: SIDI_WANDER.look.everyMs + 1, things: () => [coin] }), 16, half);
    expect(later.mode).toBe('wander');
  });

  it('lands beside him when he stands still a long time, and takes off when he moves', () => {
    const state = newWander();
    const still = world({ cat: { still: true } });
    expect(wanderPlan(state, still, SIDI_WANDER.rest.afterMs - 100, half).mode).not.toBe('rest');
    const plan = wanderPlan(state, still, 200, half);
    expect(plan.mode).toBe('rest');
    expect(plan.target).toEqual({ x: 1000 - SIDI_WANDER.rest.side, y: 600 });
    expect(wanderPlan(state, still, 16, half).mode).toBe('rest');
    expect(wanderPlan(state, world({ cat: { speed: 100 } }), 16, half).mode).toBe('wander');
  });

  it('stays in the air when there is no ground beside him', () => {
    const state = newWander();
    const plan = wanderPlan(state, world({ cat: { still: true }, perchAt: () => null }), SIDI_WANDER.rest.afterMs + 1, half);
    expect(plan.mode).not.toBe('rest');
  });

  it('picks the nearest unseen thing in reach, and keeps over his gun line in front of him', () => {
    const cat = { x: 0, feet: 0, facing: 1 };
    const things = [{ id: 'a', x: 50, y: 0 }, { id: 'b', x: 20, y: 0 }, { id: 'c', x: 900, y: 0 }];
    expect(nearestUnseen(things, cat, new Set(), 300).id).toBe('b');
    expect(nearestUnseen(things, cat, new Set(['b']), 300).id).toBe('a');
    expect(nearestUnseen(things, cat, new Set(['a', 'b']), 300)).toBe(null);
    expect(overGunLine({ x: 100, y: -20 }, cat).y).toBe(-SIDI_WANDER.up[0]);
    expect(overGunLine({ x: -100, y: -20 }, cat).y).toBe(-20); // behind him it doesn't matter
  });
});
