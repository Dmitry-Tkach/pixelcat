import { describe, expect, it } from 'vitest';
import { TUTORIAL, TUTORIAL_KEY, TUTORIAL_TIPS } from '../src/data/adventure/tutorial.js';
import { ADVENTURE_CONTROLS, controlsLines } from '../src/data/adventure/controls.js';
import { TutorialProgress, nextTip, tipDue, usesTip } from '../src/systems/adventure/tutorialTips.js';
import { keycapWidth, KEYCAP } from '../src/systems/adventure/keycaps.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';

// A stand-in for the browser's storage.
const memory = () => {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k), kept };
};
// Nothing happening, at the start of level 1.
const calm = { levelId: 'wood-1', col: 2, sinceStartMs: 0, enemyNear: Infinity, armed: false, ammoKinds: 0, beamReady: false, sidiHelp: false };

describe('the tutorial (Sidi\'s tips on the keys)', () => {
  it('names each tip once, each with keys, a line for Sidi and a moment', () => {
    const ids = TUTORIAL_TIPS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const tip of TUTORIAL_TIPS) {
      expect(tip.keys.length, tip.id).toBeGreaterThan(0);
      expect(tip.codes.length, tip.id).toBeGreaterThan(0);
      expect(tip.say.length, tip.id).toBeGreaterThan(0);
      expect(Object.keys(tip.when).length, tip.id).toBeGreaterThan(0);
    }
  });

  it('places its level tips in levels that exist, inside them', () => {
    for (const tip of TUTORIAL_TIPS.filter((t) => t.when.cols)) {
      const level = ADVENTURE_LEVELS.find((l) => l.id === tip.when.level);
      expect(level, tip.id).toBeDefined();
      expect(tip.when.cols[1], tip.id).toBeLessThan(level.map[0].length);
    }
  });

  it('starts with running, after a moment, then jumping at the first stone', () => {
    const progress = new TutorialProgress(memory());
    const shown = new Set();
    expect(nextTip(progress, shown, calm)).toBe(null);
    expect(nextTip(progress, shown, { ...calm, sinceStartMs: TUTORIAL.startMs }).id).toBe('run');
    shown.add('run');
    expect(nextTip(progress, shown, { ...calm, sinceStartMs: 5000, col: 9 }).id).toBe('jump');
  });

  it('teaches the claw when an enemy comes near, the minigun once he has it, and Sidi where she can help', () => {
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'claw'), { ...calm, enemyNear: 5 })).toBe(true);
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'claw'), { ...calm, enemyNear: 20 })).toBe(false);
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'shoot'), { ...calm, armed: true })).toBe(true);
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'swap'), { ...calm, armed: false, ammoKinds: 2 })).toBe(false);
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'swap'), { ...calm, armed: true, ammoKinds: 2 })).toBe(true);
    expect(tipDue(TUTORIAL_TIPS.find((t) => t.id === 'sidi'), { ...calm, sidiHelp: true })).toBe(true);
  });

  it('keeps what\'s learned, never shows it again, and forgets it all when asked', () => {
    const storage = memory();
    const progress = new TutorialProgress(storage);
    progress.learn('run');
    expect(new TutorialProgress(storage).has('run')).toBe(true); // kept for the next visit
    expect(nextTip(new TutorialProgress(storage), new Set(), { ...calm, sinceStartMs: 5000 })).toBe(null);
    progress.reset();
    expect(new TutorialProgress(storage).has('run')).toBe(false);
    expect(storage.kept.has(TUTORIAL_KEY)).toBe(false);
  });

  it('learns a tip when one of its keys is pressed', () => {
    const jump = TUTORIAL_TIPS.find((t) => t.id === 'jump');
    expect(usesTip(jump, 'Space')).toBe(true);
    expect(usesTip(jump, 'KeyX')).toBe(false);
  });

  it('survives a broken or missing store', () => {
    expect(new TutorialProgress({ getItem: () => 'not json', setItem() {}, removeItem() {} }).has('run')).toBe(false);
    expect(() => new TutorialProgress(undefined).learn('run')).not.toThrow();
  });
});

describe('the controls card', () => {
  it('has every key the tips teach', () => {
    const onCard = new Set(ADVENTURE_CONTROLS.flatMap((row) => row.keys));
    for (const tip of TUTORIAL_TIPS) for (const key of tip.keys) expect(onCard.has(key), `${tip.id}: ${key}`).toBe(true);
    expect(controlsLines()[1]).toContain('Jump');
  });

  it('draws one-letter keys square and word keys wider', () => {
    expect(keycapWidth('X')).toBe(KEYCAP.minWidth);
    expect(keycapWidth('Space')).toBeGreaterThan(keycapWidth('Esc'));
  });
});
