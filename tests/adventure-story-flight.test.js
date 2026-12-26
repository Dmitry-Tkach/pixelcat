import { describe, expect, it } from 'vitest';
import { STORY_SHOTS } from '../src/data/adventure/storyOpening.js';
import { FLIGHT_APPEAR, FLOAT_BOB, fadeAt, flightAt } from '../src/systems/adventure/storyFlight.js';

const path = [
  { t: 1, x: 100, y: 100, width: 30 },
  { t: 2, x: 200, y: 50, width: 60, through: true },
  { t: 3, x: 300, y: 200, width: 100 },
];

describe('things flying in a story shot', () => {
  it('waits unseen at its start, appears, flies through its keys and stops at the end', () => {
    expect(flightAt(path, 0).alpha).toBe(0);
    expect(flightAt(path, 1 + FLIGHT_APPEAR / 2).alpha).toBeCloseTo(0.5);
    expect(flightAt(path, 2)).toMatchObject({ x: 200, y: 50, width: 60, alpha: 1 });
    const end = flightAt(path, 3);
    expect(end).toMatchObject({ x: 300, y: 200, width: 100 });
  });

  it('leans into its way while it flies, and floats gently once it has arrived', () => {
    expect(flightAt(path, 2).tip).toBeGreaterThan(0);
    for (let t = 3; t < 8; t += 0.1) {
      const f = flightAt(path, t);
      expect(Math.abs(f.y - 200)).toBeLessThanOrEqual(FLOAT_BOB + 1e-9);
      expect(f.x).toBe(300);
    }
    expect(flightAt(path, 4).y).not.toBeCloseTo(200);
  });

  it('going away, fades as it gets back, and does not float', () => {
    expect(flightAt(path, 1, true).alpha).toBe(1);
    expect(flightAt(path, 3 - FLIGHT_APPEAR / 2, true).alpha).toBeCloseTo(0.5);
    expect(flightAt(path, 5, true)).toMatchObject({ y: 200, alpha: 0 });
  });

  it('going into something, fades in at its start and out as it gets there, and does not float', () => {
    expect(flightAt(path, 0, false, true).alpha).toBe(0);
    expect(flightAt(path, 1 + FLIGHT_APPEAR / 2, false, true).alpha).toBeCloseTo(0.5);
    expect(flightAt(path, 2, false, true).alpha).toBe(1);
    expect(flightAt(path, 3 - FLIGHT_APPEAR / 2, false, true).alpha).toBeCloseTo(0.5);
    expect(flightAt(path, 5, false, true)).toMatchObject({ y: 200, alpha: 0 });
  });

  it('fades a shot in from black and out to black', () => {
    expect(fadeAt(undefined, 10, 0)).toBe(0);
    expect(fadeAt({ in: 1 }, 10, 0)).toBe(1);
    expect(fadeAt({ in: 1 }, 10, 0.5)).toBeCloseTo(0.5);
    expect(fadeAt({ in: 1 }, 10, 9.9)).toBe(0);
    expect(fadeAt({ out: 2 }, 10, 8)).toBe(0);
    expect(fadeAt({ out: 2 }, 10, 10)).toBe(1);
  });
});

describe('the wizard\'s book between the shots', () => {
  const room = STORY_SHOTS['the-legend'];
  const news = STORY_SHOTS['the-news'];
  const order = Object.keys(STORY_SHOTS);

  it('goes room, book, news, fading through black between them', () => {
    expect(order.indexOf('the-legend-book')).toBe(order.indexOf('the-legend') + 1);
    expect(order.indexOf('the-news')).toBe(order.indexOf('the-legend-book') + 1);
    expect(fadeAt(room.fade, room.seconds, room.seconds)).toBeCloseTo(1);
    expect(fadeAt(news.fade, news.seconds, 0)).toBe(1);
  });

  it('flies the book out before the room fades, and back to the same shelf after', () => {
    const [out] = room.flying;
    const [back] = news.flying;
    expect(out.path.at(-1).t).toBeLessThan(room.seconds - room.fade.out);
    expect(back.path[0]).toMatchObject({ x: out.path.at(-1).x, y: out.path.at(-1).y });
    expect(back.path.at(-1)).toMatchObject({ x: out.path[0].x, y: out.path[0].y });
    expect(back.away).toBe(true);
  });

  it('calls the book as he says "my old book", and lands it before the camera moves in', () => {
    const [out] = room.flying;
    const called = room.words.find((w) => w.text.includes('my old book'));
    expect(out.path[0].t).toBeGreaterThan(called.t);
    expect(out.path[0].t).toBeLessThan(called.t + 4);
    expect(room.camera[1].t).toBeGreaterThan(out.path.at(-1).t);
  });
});
