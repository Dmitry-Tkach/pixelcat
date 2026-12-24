import { describe, expect, it } from 'vitest';
import { STEPS_PER_BAR, parseBar } from '../src/audio/notes.js';
import { TRANSCRIBED } from '../src/data/adventure/towerTrapSynth.js';

// The game synth's copy of the tower's tune (tools/adventure-music-transcribe.mjs): every note in it is
// one the synth can play, every part as long as the others, each with its instrument.
describe("the tower's tune, as the game synth's notes", () => {
  it('writes only notes the synth can play, in whole bars', () => {
    for (const part of TRANSCRIBED.parts) {
      expect(TRANSCRIBED.instruments[part.instrument], part.instrument).toBeDefined();
      for (const bar of part.bars) {
        const steps = parseBar(bar);
        expect(steps).toHaveLength(STEPS_PER_BAR);
        for (const step of steps) if (step) for (const f of step) expect(f, bar).toBeGreaterThan(20);
      }
    }
    expect(new Set(TRANSCRIBED.parts.map((p) => p.bars.length)).size).toBe(1);
  });

  it('keeps the tune\'s own pace: one step a tick', () => {
    expect(TRANSCRIBED.stepSeconds).toBeGreaterThan(0.1);
    expect(TRANSCRIBED.stepSeconds).toBeLessThan(0.2);
  });
});
