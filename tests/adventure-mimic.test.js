import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { ENEMIES, enemyLayout, enemyPath } from '../src/data/adventure/enemies.js';
import { MIMIC, MIMIC_FRAMES } from '../src/data/adventure/mimic.js';
import { MIMIC_TEST as LEVEL } from '../src/data/adventure/mimicTest.js';
import { SOUNDS } from '../src/data/sounds.js';
import { Mimic } from '../src/systems/adventure/mimicLogic.js';
import { TILE, checkAdventureLevel } from '../src/systems/adventureMap.js';
import { adventureRoutes } from '../src/systems/adventureRoutes.js';

vi.mock('phaser', () => ({ default: {
  Physics: { Arcade: { Sprite: class {} } },
  Animations: { Events: { ANIMATION_UPDATE: 'update', ANIMATION_COMPLETE: 'complete' } },
} }));

// The monster chest (data/adventure/mimic.js) and its test level (mimicTest.js).
const FRAME = 1000 / 60;
const NEAR = { across: 100, level: 0, onGround: true };
const FAR = { across: 5000, level: 0, onGround: true };
const { frames } = JSON.parse(readFileSync(`public/${enemyPath('mimic')}.json`, 'utf8'));

// The states it goes through in `ms`, with Pix where `at` says. In the air for 300 ms at each jump.
function steps(mimic, ms, at) {
  const seen = [], did = [];
  for (let t = 0; t < ms; t += FRAME) {
    did.push(mimic.update(FRAME, { ...at, onGround: !mimic.inAir || mimic.ms > 300 }));
    expect(frames, mimic.frame).toHaveProperty(mimic.frame);
    if (seen.at(-1) !== mimic.state) seen.push(mimic.state);
  }
  return { seen, did };
}

describe('the monster chest', () => {
  it('is a chest till Pix is near, however long', () => {
    const mimic = new Mimic();
    expect(steps(mimic, 5000, FAR).seen).toEqual(['asleep']);
    expect(steps(mimic, 5000, { across: 100, level: 300 }).seen).toEqual(['asleep']); // he's on another floor
    expect([mimic.frame, mimic.disguised]).toEqual(['wake-0', true]);
  });

  it('wakes, leans back, springs and snaps, then rests', () => {
    const mimic = new Mimic(), { seen, did } = steps(mimic, 2600, NEAR);
    expect(seen).toEqual(['waking', 'windup', 'leaping', 'snapping', 'resting', 'windup']);
    expect(did.filter((d) => d.snaps)).toHaveLength(1);
    expect(MIMIC.wakeMs + MIMIC.bite.windupMs).toBeGreaterThan(800); // time to see it and step back
  });

  it('hops after him while he is further off, and is a chest again once it has lost him', () => {
    const mimic = new Mimic();
    steps(mimic, 200, NEAR);
    const { seen } = steps(mimic, 1500, { across: 400, level: 0 });
    expect(seen).toEqual(expect.arrayContaining(['squat', 'hopping', 'landed']));
    expect(seen).not.toContain('windup');
    expect(steps(mimic, 5000, FAR).seen.slice(-2)).toEqual(['settling', 'asleep']);
  });

  it('is slower than Pix, and springs no further than it can see him', () => {
    const airMs = (up) => (2 * up * 1000) / 2645;
    expect((MIMIC.bite.speed * airMs(MIMIC.bite.up)) / 1000).toBeLessThan(MIMIC.bite.sees);
    expect(MIMIC.hop.speed).toBeLessThan(LEVEL.cat.speed);
  });

  it('never leaves its floor, hopping or springing', async () => {
    const { AdventureMimic } = await import('../src/entities/AdventureMimic.js');
    const floorY = 640, played = [];
    const body = { enable: false, bottom: floorY, left: 961, right: 1039, width: 78, center: { x: 1000 }, blocked: { down: true } };
    const him = Object.assign(Object.create(AdventureMimic.prototype), {
      info: ENEMIES.mimic, kind: 'mimic', mimic: new Mimic(), direction: -1, x: 1000, y: floorY, floorY, anims: { isPlaying: false }, body, vx: 0, vy: 0,
      layout: enemyLayout('mimic'), scene: { audio: { playSfx: (name) => played.push(name) } }, bites: 0,
      isSpike: () => false, groundLayer: { getTileAtWorldXY: (x, y) => (x > 800 && x < 1300 && y > floorY ? {} : null) },
      setVelocityX(v) { this.vx = v; }, setVelocityY(v) { this.vy = v; }, setFrame() {}, setFlipX() {}, emit() { this.bites += 1; },
    });
    body.setOffset = () => {};
    const run = (catX, ms) => {
      for (let t = 0; t < ms; t += FRAME) {
        him.update({ body: { center: { x: catX }, bottom: floorY } }, FRAME);
        if (!body.enable) continue;
        him.x += (him.vx * FRAME) / 1000;
        him.vy += (2645 * FRAME) / 1000;
        him.y = Math.min(floorY, him.y + (him.vy * FRAME) / 1000);
        body.blocked.down = him.y >= floorY;
        if (body.blocked.down) him.vy = 0;
        Object.assign(body, { bottom: him.y, left: him.x - 39, right: him.x + 39 });
        expect(body.left).toBeGreaterThan(790);
        expect(body.right).toBeLessThan(1310);
      }
    };
    run(880, 300);
    expect([him.disguised, body.enable]).toEqual([true, false]); // still waking: harmless
    run(700, 6000);
    expect(him.x).toBeLessThan(870); // it went after him, to the end of its floor
    run(1500, 6000);
    expect(him.x).toBeGreaterThan(1200);
    run(1350, 3000);
    expect(him.bites).toBeGreaterThan(0);
    run(9000, 6000);
    expect([him.disguised, body.enable]).toEqual([true, false]);
    expect(new Set(played)).toEqual(new Set(['chestWake', 'chestSnap']));
    for (const name of played) expect(SOUNDS[name], name).toBeTruthy();
  });

  it('stands on one line in every picture, whole', async () => {
    const { feet, frameW } = enemyLayout('mimic');
    for (const list of Object.values(MIMIC_FRAMES)) for (const name of list) expect(frames, name).toHaveProperty(name);
    for (const [name, { frame }] of Object.entries(frames)) {
      const { data } = await sharp(`public/${enemyPath('mimic')}.png`).extract({ left: frame.x, top: frame.y, width: frame.w, height: frame.h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let bottom = 0;
      for (let i = 0; i < data.length / 4; i++) if (data[i * 4 + 3] > 100) bottom = Math.floor(i / frameW) + 1;
      expect(Math.abs(bottom - feet), name).toBeLessThanOrEqual(2);
    }
  });
});

describe('the test level', () => {
  it('passes the level checks, and can be finished', () => {
    expect(checkAdventureLevel(LEVEL)).toEqual([]);
    const routes = adventureRoutes(LEVEL);
    expect(routes.portal).toBe(true);
    expect(routes.unreachable).toEqual([]);
    expect(routes.blindEdges).toEqual([]);
    expect(LEVEL.map.join('').split('i').length - 1).toBe(4);
    expect(LEVEL.map[13].indexOf('i') * TILE).toBeGreaterThan(MIMIC.wakes.across + 4 * TILE); // he starts well away from it
  });
});
