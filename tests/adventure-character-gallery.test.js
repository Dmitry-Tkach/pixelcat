import { describe, expect, it } from 'vitest';
import { GALLERY_GROUPS, galleryCharacters } from '../src/data/adventure/characterGallery.js';
import { ENEMIES } from '../src/data/adventure/enemies.js';
import { GUNNERS } from '../src/data/adventure/gunners.js';
import { BOSSES } from '../src/data/adventure/bosses.js';
import { STRIP_CHARACTERS } from '../src/data/adventure/stripCharacters.js';
import { ADVENTURE_ART } from '../src/data/adventure/index.js';

describe('the character gallery', () => {
  const list = galleryCharacters();
  const ids = list.map((c) => c.id);

  it('has every character the game plays as frames, each once', () => {
    for (const id of [...Object.keys(ENEMIES), ...Object.keys(GUNNERS), ...Object.keys(BOSSES), ...STRIP_CHARACTERS.map((c) => c.id), 'sidi', 'pawsCat', 'pawsCatArmed']) expect(ids, id).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('puts each in a group, in the groups\' order, with a name, a size and feet in its frame', () => {
    const order = list.map((c) => GALLERY_GROUPS.indexOf(c.group));
    expect(order.every((g) => g >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const c of list) {
      expect(c.name, c.id).toBeTruthy();
      expect(c.scale, c.id).toBeGreaterThan(0);
      for (const v of [c.origin.x, c.origin.y]) expect(v, c.id).toBeGreaterThanOrEqual(0);
      expect(c.origin.y, c.id).toBeLessThanOrEqual(1);
      if (!c.oak && !c.pack) expect(c.anims.length, c.id).toBeGreaterThan(0);
    }
  });

  it('makes the animations the game plays in code only from pictures the game loads', () => {
    const loaded = new Set(Object.entries(ADVENTURE_ART).flatMap(([world, names]) => names.map((n) => `adventure-${world}-${n}`)));
    for (const c of list) for (const a of c.anims) {
      if (!a.frames) continue;
      expect(a.frames.length, `${c.id} ${a.name}`).toBeGreaterThan(0);
      for (const f of a.frames) expect(loaded.has(f.key), `${c.id} ${a.name}: ${f.key}`).toBe(true);
      expect(a.fps).toBeGreaterThan(0);
    }
  });
});
