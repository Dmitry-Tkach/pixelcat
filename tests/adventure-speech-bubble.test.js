import { describe, expect, it } from 'vitest';
import { SPEECH, bubblePlace, toScreen } from '../src/systems/adventure/speechBubble.js';
import { SHAFT_LINES } from '../src/data/adventure/risingShaft.js';
import { STORY_SPEAKERS } from '../src/data/adventure/storyOpening.js';

// Where a speech bubble goes (speechBubble.js): over the speaker's head, its tail pointing at him,
// always on the screen, its tail pointing his way when he's off it.
describe('a speech bubble', () => {
  const screen = { width: 1280, height: 720 };
  const words = { width: 200, height: 26 };
  const inside = (p) => p.x >= SPEECH.margin && p.y >= SPEECH.margin
    && p.x + p.width <= screen.width - SPEECH.margin && p.y + p.height <= screen.height - SPEECH.margin;

  it('sits over the head, centred, its tail pointing down at it', () => {
    const p = bubblePlace(words, { x: 640, y: 400 }, screen);
    expect(p.x + p.width / 2).toBeCloseTo(640, 0);
    expect(p.y + p.height).toBeLessThan(400);
    expect(p.tail.up).toBe(false);
    expect(p.tail.baseY).toBe(p.y + p.height);
    expect(p.tail.tipX).toBeCloseTo(640);
    expect(p.tail.tipY).toBeCloseTo(400 - SPEECH.above);
  });

  it('goes under a head near the top of the screen, its tail pointing up', () => {
    const p = bubblePlace(words, { x: 640, y: 40 }, screen);
    expect(p.tail.up).toBe(true);
    expect(p.y).toBeGreaterThan(40);
    expect(p.tail.tipY).toBeLessThan(p.y);
    expect(inside(p)).toBe(true);
  });

  it('stays on the screen for a speaker off it, its tail pointing his way, not too long', () => {
    for (const head of [{ x: 640, y: -500 }, { x: -300, y: 300 }, { x: 2000, y: 900 }, { x: 1270, y: 360 }]) {
      const p = bubblePlace(words, head, screen);
      expect(inside(p), JSON.stringify(head)).toBe(true);
      const { baseX, baseY, tipX, tipY } = p.tail;
      expect(Math.hypot(tipX - baseX, tipY - baseY)).toBeLessThanOrEqual(SPEECH.tail.longest + 1e-9);
      // Pointing towards him: the tail and the way to him agree.
      expect((tipX - baseX) * (head.x - baseX) + (tipY - baseY) * (head.y - baseY)).toBeGreaterThan(0);
    }
  });

  it('keeps its tail off its rounded corners', () => {
    const p = bubblePlace(words, { x: 5, y: 400 }, screen);
    expect(p.tail.baseX).toBeGreaterThanOrEqual(p.x + SPEECH.radius + SPEECH.tail.width / 2);
  });

  it('puts a point of the world on the screen, by the camera\'s view and zoom', () => {
    expect(toScreen({ x: 300, y: 500 }, { x: 100, y: 200 }, 0.7)).toEqual({ x: 140, y: 210 });
  });

  it("gives Rocco's tower lines to a speaker there is", () => {
    for (const line of Object.values(SHAFT_LINES)) if (typeof line !== 'string') expect(STORY_SPEAKERS[line.who], line.text).toBeDefined();
  });
});
