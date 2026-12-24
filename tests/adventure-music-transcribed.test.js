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

describe("the tower's tune, played by Tone.js", async () => {
  const { toneEvents, TONE_COPY } = await import('../src/audio/adventureToneCopy.js');
  const track = { start: 0.5, stepSeconds: 0.1, parts: [{ instrument: 'lead', bars: ['E4 . B4+G4 .'] }, { instrument: 'kick', bars: ['. x . .'] }] };

  it('puts every note at its step\'s time, chords together and drum hits without a pitch', () => {
    expect(toneEvents(track)).toEqual([
      { time: 0.5, part: 'lead', notes: ['E4'] },
      { time: 0.7, part: 'lead', notes: ['B4', 'G4'] },
      { time: 0.6, part: 'kick', notes: null },
    ]);
  });

  it('has an instrument for every part of the copy', () => {
    for (const part of TRANSCRIBED.parts) expect(TONE_COPY[part.instrument], part.instrument).toBeDefined();
  });
});
