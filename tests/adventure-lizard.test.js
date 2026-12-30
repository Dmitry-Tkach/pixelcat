import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { ENEMIES, enemyLayout, enemyPath } from '../src/data/adventure/enemies.js';
import { attackSees, chargeSpeed } from '../src/systems/adventure/enemyCharge.js';

vi.mock('phaser', () => ({ default: {
  Physics: { Arcade: { Sprite: class {} } },
  Animations: { Events: { ANIMATION_UPDATE: 'update', ANIMATION_COMPLETE: 'complete' } },
} }));

// The Crystal Cavern's lizard (data/adventure/enemies.js) and its charge (systems/adventure/enemyCharge.js).
const { lizard, goon } = ENEMIES;

describe('the crystal lizard', () => {
  it('stands on one line in every frame, whole', async () => {
    const { feet, frameW, frameH } = enemyLayout('lizard');
    const { frames } = JSON.parse(readFileSync(`public/${enemyPath('lizard')}.json`, 'utf8'));
    for (const [name, { frame }] of Object.entries(frames)) {
      const { data } = await sharp(`public/${enemyPath('lizard')}.png`).extract({ left: frame.x, top: frame.y, width: frame.w, height: frame.h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const solid = [];
      for (let i = 0; i < frameW * frameH; i++) if (data[i * 4 + 3] > 100) solid.push(i);
      const rows = solid.map((i) => Math.floor(i / frameW)), cols = solid.map((i) => i % frameW);
      const bottom = rows.reduce((a, b) => Math.max(a, b)) + 1;
      expect(Math.abs(bottom - feet), name).toBeLessThanOrEqual(name.startsWith('attack') ? 4 : 2); // it leaps as it runs
      expect(rows[0], name).toBeGreaterThan(0);
      expect(Math.min(...cols), name).toBeGreaterThan(0);
      expect(Math.max(...cols), name).toBeLessThan(frameW - 1);
    }
  });

  it('scrapes the ground first, then runs; the others swipe where they stand', () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => chargeSpeed(lizard, `attack-${i}`))).toEqual([0, 0, 380, 380, 380, 380]);
    expect(chargeSpeed(lizard, 'walk-3')).toBe(0);
    expect(chargeSpeed(goon, 'attack-6')).toBe(0);
    expect([attackSees(lizard, 120), attackSees(goon, 120)]).toEqual([lizard.charge.sees, 120]);
    expect((lizard.charge.from / lizard.anims.attack.fps) * 1000).toBeGreaterThan(200); // ms of warning
  });

  it('charges the way it faces, never turning, and stops at the end of its ground', async () => {
    const { AdventureEnemy } = await import('../src/entities/AdventureEnemy.js');
    const him = Object.assign(Object.create(AdventureEnemy.prototype), {
      info: lizard, kind: 'lizard', direction: -1, cooldownMs: 0, attacking: false, unseenMs: 0, homeX: 1000, x: 1000, anims: {}, frame: { name: 'walk-0' },
      body: { center: { x: 1000 }, left: 952, right: 1048, bottom: 640, width: 96, blocked: { down: true } },
      isSpike: () => false, groundLayer: { getTileAtWorldXY: (x) => x > 700 },
      setVelocityX(v) { this.v = v; }, play(key) { this.played = key; },
    });
    const cat = (x) => ({ body: { center: { x }, bottom: 640 } });
    him.update(cat(800), 16);
    expect(him.attacking).toBe(true);
    him.frame.name = 'attack-1';
    him.update(cat(800), 16);
    expect(him.v).toBeCloseTo(0);
    him.frame.name = 'attack-3';
    him.update(cat(1200), 16); // he has jumped over it
    expect([him.v, him.direction]).toEqual([-380, -1]);
    him.body.left = 702;
    him.update(cat(1200), 16);
    expect(him.v).toBeCloseTo(0);
  });
});
