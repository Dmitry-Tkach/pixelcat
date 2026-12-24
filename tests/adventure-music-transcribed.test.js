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
  const { scoreEvents, noteRole, TONE_COPY } = await import('../src/audio/adventureToneCopy.js');
  const { HEARD_NOTES } = await import('../src/data/adventure/towerTrapNotes.js');

  it('gives each heard note its role by pitch and length', () => {
    expect(noteRole([0, 0.2, 45])).toBe('bass');
    expect(noteRole([0, 1.2, 64])).toBe('theme');
    expect(noteRole([0, 0.2, 69])).toBe('high');
    expect(noteRole([0, 0.2, 59])).toBe('mid');
  });

  it('plays every heard note at its own time, and the grid copy\'s drums, in time order', () => {
    const drums = { start: 0.5, stepSeconds: 0.1, parts: [{ instrument: 'kick', bars: ['. x . .'] }, { instrument: 'lead', bars: ['E4 . . .'] }] };
    const events = scoreEvents([[0.2, 0.01, 69, 0.95], [0.7, 3, 64, 0.1]], drums);
    expect(events.map((e) => [e.time, e.part])).toEqual([[0.2, 'high'], [0.6, 'kick'], [0.7, 'theme']]);
    expect(events[0].pitch).toBeCloseTo(440);
    expect(events[0].length).toBe(TONE_COPY.length.shortest);
    expect(events[0].velocity).toBe(1);
    expect(events[2].length).toBe(TONE_COPY.length.longest);
    expect(events[2].velocity).toBe(TONE_COPY.loudness.softest);
  });

  it('has the notes Basic Pitch heard, in order, each a playable note', () => {
    expect(HEARD_NOTES.length).toBeGreaterThan(1000);
    for (let i = 0; i < HEARD_NOTES.length; i++) {
      const [start, length, pitch, loudness] = HEARD_NOTES[i];
      if (i) expect(start).toBeGreaterThanOrEqual(HEARD_NOTES[i - 1][0]);
      expect(length).toBeGreaterThan(0);
      expect(pitch).toBeGreaterThanOrEqual(21);
      expect(pitch).toBeLessThanOrEqual(108);
      expect(loudness).toBeGreaterThan(0);
    }
  });
});
