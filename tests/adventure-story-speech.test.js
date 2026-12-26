import { describe, expect, it } from 'vitest';
import { STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { SPEECH } from '../src/systems/adventure/speechBubble.js';
import { bubbleAlpha, bubbleLines, bubblePop, speakerOf } from '../src/systems/adventure/storySpeech.js';

// The story's speech bubbles (the owner's wish, 2026-12-26): spoken lines over their speaker.
describe('the story\'s speech bubbles', () => {
  it('know whose speech each picture of the cast is', () => {
    expect(speakerOf('pix')).toBe('pix');
    expect(speakerOf('pix-run')).toBe('pix');
    expect(speakerOf('sidi-pack')).toBe('sidi');
    expect(speakerOf('wizard-telling')).toBe('wizard');
    expect(speakerOf('fly-pack')).toBe(null);
    expect(speakerOf(undefined)).toBe(null);
  });

  it('pop in as a line starts, overshooting a little, and settle at full size', () => {
    expect(bubblePop(0)).toBeCloseTo(SPEECH.popFrom);
    expect(Math.max(...[0.05, 0.1, 0.15].map(bubblePop))).toBeGreaterThan(1); // the overshoot
    expect(bubblePop(1)).toBe(1);
    expect(bubbleAlpha(0, 2)).toBe(0);
    expect(bubbleAlpha(0, 0)).toBe(1); // a shot's first line is there at once
  });

  it('break a line into a few short lines', () => {
    const lines = bubbleLines('Whoever it is, we can\'t let them find all seven!');
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Whoever it is, we can\'t let them find all seven!');
  });

  it('have a speaker in the shot for the lines spoken in the opening\'s rooms and meadow', () => {
    // Every spoken line of a painted shot is by someone in its cast or drawn into it, so it gets a bubble.
    for (const id of ['talking-at-the-rune', 'the-legend', 'the-decision']) {
      const shot = STORY_SHOTS[id];
      const cast = new Set((shot.cast ?? []).flatMap((c) => [c.who, ...(c.poses ?? []).map((p) => p.who)]).map(speakerOf));
      if (id === 'talking-at-the-rune') ['pix', 'sidi'].forEach((who) => cast.add(who)); // drawn over the painting
      for (const line of shot.words) if (line.who) expect(cast.has(line.who), `${id}: ${line.who}`).toBe(true);
    }
  });
});
