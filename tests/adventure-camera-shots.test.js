import { describe, expect, it } from 'vitest';
import { AdventureCameraShots } from '../src/systems/adventure/AdventureCameraShots.js';

// A stand-in scene: just what the shots use, with timers run by hand (run(ms)).
function fakeScene() {
  const timers = [];
  const pans = [];
  const chain = new Proxy({}, { get: (target, key) => (key in target ? target[key] : () => chain) });
  const scene = {
    now: 0,
    add: { rectangle: () => chain },
    cameras: { main: { stopFollow() {}, pan: (x, y, ms) => pans.push({ x, y, ms }) } },
    tweens: { add() {} },
    time: {
      get now() { return scene.now; },
      delayedCall(ms, fn) {
        const timer = { at: scene.now + ms, fn, removed: false, remove() { this.removed = true; } };
        timers.push(timer);
        return timer;
      },
    },
    run(ms) {
      scene.now += ms;
      for (const t of timers.filter((t) => !t.removed && !t.done && t.at <= scene.now)) {
        t.done = true;
        t.fn();
      }
    },
    pans,
  };
  return scene;
}

const SHOT = { when: { cols: [0, 0], rows: [0, 0] }, look: { col: 5, row: 5 }, panMs: 600, holdMs: 0 };

describe('camera shots held by what happens in them', () => {
  it('stays on a held shot past its own end, and goes back once released', () => {
    const scene = fakeScene();
    const shots = new AdventureCameraShots(scene, { shots: [SHOT] }, () => {}, () => ({ x: 0, y: 0 }));
    shots.play(shots.shots[0]);
    expect(shots.hold({ x: 100, y: 50 }, 900)).toBe(true);
    expect(scene.pans.at(-1)).toEqual({ x: 100, y: 50, ms: 900 }); // on to what's held it
    scene.run(5000);
    expect(shots.playing).not.toBe(null); // still held
    shots.release();
    scene.run(SHOT.panMs);
    expect(shots.playing).toBe(null);
  });

  it("tells what held it when it's skipped, and lets nothing its skip sets going hold it", () => {
    const scene = fakeScene();
    let skipped = 0;
    let heldBySkip = null;
    const shot = { ...SHOT, onSkip: () => { heldBySkip = shots.hold(null, 0); } };
    const shots = new AdventureCameraShots(scene, { shots: [shot] }, () => {}, () => ({ x: 0, y: 0 }));
    shots.play(shots.shots[0]);
    shots.hold(null, 0, () => skipped++);
    scene.run(400); // past the first moments, when a held key doesn't skip
    shots.skip();
    expect(skipped).toBe(1);
    expect(heldBySkip).toBe(false);
  });

  it('zooms as the held shot asks, and back to the zone once released', () => {
    const scene = fakeScene();
    const zones = [{ cols: [0, 9], rows: [0, 9], zoom: 0.7 }];
    const shots = new AdventureCameraShots(scene, { shots: [SHOT], zones }, () => {}, () => ({ x: 0, y: 0 }));
    const cat = { x: 64, body: { bottom: 128 } };
    shots.play(shots.shots[0]);
    shots.hold(null, 0, null, 1);
    expect(shots.zoomAt(cat)).toBe(1);
    shots.release();
    expect(shots.zoomAt(cat)).toBe(0.7);
  });

  it("can't be held when no shot is playing", () => {
    const shots = new AdventureCameraShots(fakeScene(), {}, () => {}, () => ({ x: 0, y: 0 }));
    expect(shots.hold(null, 0)).toBe(false);
  });
});
