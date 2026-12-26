import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PACK_CHARACTERS, PACK_CHARACTERS_PATH, packMoveName, packMoveTiming } from '../src/data/adventure/packCharacters.js';
import { ENEMIES } from '../src/data/adventure/enemies.js';
import { GUNNERS } from '../src/data/adventure/gunners.js';

describe('the character packs\' characters not in the game yet', () => {
  it('names each once, and leaves out the ones the game already has', () => {
    const ids = PACK_CHARACTERS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const dirs = PACK_CHARACTERS.map((c) => c.dir);
    for (const e of Object.values(ENEMIES)) if (e.source) expect(dirs.some((d) => d.endsWith(`/${e.source}`)), e.source).toBe(false);
    for (const g of Object.values(GUNNERS)) if (g.source) expect(dirs.some((d) => d.endsWith(`/Characters/${g.source}`)), g.source).toBe(false);
    for (const g of Object.values(GUNNERS)) if (g.pack) expect(dirs.some((d) => d.endsWith(`/${g.pack.dir}`)), g.pack.dir).toBe(false);
    expect(dirs.some((d) => d.endsWith('/Troll1'))).toBe(false); // the troll boss
  });

  it('reads the packs\' move names as the game names moves', () => {
    expect(packMoveName('FLY_ATTACK')).toBe('fly-attack');
    expect(packMoveName('ATTAK')).toBe('attack');
    expect(packMoveName('Dead')).toBe('die');
    expect(packMoveName('IDLE')).toBe('idle');
  });

  it('keeps a long move to a few frames, at a speed to match, and loops the moves that go on', () => {
    expect(packMoveTiming('idle', 10)).toEqual({ step: 1, fps: 12, loop: true });
    expect(packMoveTiming('attack', 40)).toEqual({ step: 3, fps: 10, loop: false });
    expect(packMoveTiming('die', 60).step).toBe(4);
  });

  const listFile = `public/${PACK_CHARACTERS_PATH}/pack-characters.json`;
  it.runIf(existsSync(listFile))('has every one prepared: its atlas, its moves and its feet in its frame', () => {
    const list = JSON.parse(readFileSync(listFile, 'utf8'));
    for (const c of PACK_CHARACTERS) {
      const info = list[c.id];
      expect(info, c.id).toBeDefined();
      const { textures } = JSON.parse(readFileSync(`public/${PACK_CHARACTERS_PATH}/${c.id}.json`, 'utf8'));
      for (const t of textures) {
        expect(existsSync(`public/${PACK_CHARACTERS_PATH}/${t.image}`), t.image).toBe(true);
        expect(Math.max(t.size.w, t.size.h), t.image).toBeLessThanOrEqual(4096); // older graphics chips
      }
      const names = new Set(textures.flatMap((t) => t.frames.map((f) => f.filename)));
      for (const [move, { frames }] of Object.entries(info.moves)) for (let i = 0; i < frames; i++) expect(names.has(`${move}-${i}`), `${c.id} ${move}-${i}`).toBe(true);
      expect(info.feet.y).toBeLessThanOrEqual(info.frameH);
      expect(info.feet.x).toBeLessThanOrEqual(info.frameW);
    }
  });
});
