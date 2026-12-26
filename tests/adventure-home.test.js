import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ADVENTURE_NAME, CREDITS, HOME_BUTTONS, HOME_CHARACTERS, HOME_SCENE } from '../src/data/adventure/home.js';
import { adventureHomePictures } from '../src/ui/adventureHome.js';

describe('the adventure home screen', () => {
  it('has every picture it shows', () => {
    for (const src of adventureHomePictures()) expect(existsSync(`public/${src}`), src).toBe(true);
  });

  it('stands every character inside the landscape, and inside the stretch always shown', () => {
    const { w, h, keep } = HOME_SCENE;
    for (const { name, x, y, w: cw, h: ch, pastEdge = 0, float } of HOME_CHARACTERS) {
      expect(pastEdge, name).toBeLessThanOrEqual(30); // a little only: never a face or feet
      expect(x, name).toBeGreaterThanOrEqual(keep.left - pastEdge);
      expect(x + cw, name).toBeLessThanOrEqual(keep.right + pastEdge);
      expect(x + cw, name).toBeLessThanOrEqual(w); // inside the landscape itself
      expect(y, name).toBeGreaterThanOrEqual(0);
      expect(y + ch, name).toBeLessThanOrEqual(h);
      if (float) expect(y - float.px, name).toBeGreaterThanOrEqual(0); // floating, she stays in the picture
    }
    expect(keep.left).toBeGreaterThanOrEqual(0);
    expect(keep.right).toBeLessThanOrEqual(w);
  });

  it('shows each character no bigger than drawn, and in its own shape', async () => {
    const sharp = (await import('sharp')).default;
    for (const { name, w, h } of HOME_CHARACTERS) {
      const drawn = await sharp(`public/assets/ui/adventure-home/${name}.webp`).metadata();
      expect(h, name).toBeLessThanOrEqual(drawn.height);
      expect(Math.abs(w / h - drawn.width / drawn.height), name).toBeLessThan(0.03);
    }
  });

  it('gives the villains small idle moves, each at its own pace', () => {
    const villains = HOME_CHARACTERS.filter((c) => c.breathe);
    expect(villains.map((c) => c.name).sort()).toEqual(['rat-1', 'rat-stone', 'rocco', 'troll']);
    for (const { name, breathe } of villains) {
      expect(breathe.amount, name).toBeLessThanOrEqual(0.04); // small
      expect(breathe.seconds, name).toBeGreaterThan(1);
    }
    expect(new Set(villains.map((c) => c.breathe.seconds)).size).toBe(villains.length);
  });

  it('puts the heroes on the left and Rocco\'s side on the right', () => {
    const middle = (name) => { const c = HOME_CHARACTERS.find((ch) => ch.name === name); return c.x + c.w / 2; };
    for (const hero of ['cat', 'sidi', 'story-wizard']) expect(middle(hero), hero).toBeLessThan(HOME_SCENE.w / 2);
    for (const villain of ['rocco', 'rat-1', 'rat-stone', 'troll']) expect(middle(villain), villain).toBeGreaterThan(HOME_SCENE.w / 2);
  });

  it('has the six buttons of the example and Story, Play first and Exit last, each doing something', () => {
    expect(HOME_BUTTONS.map((b) => b.action)).toEqual(['play', 'levels', 'story', 'settings', 'achievements', 'credits', 'exit']);
    expect(HOME_BUTTONS.filter((b) => b.big).map((b) => b.name)).toEqual(['play']);
    for (const { label } of HOME_BUTTONS) expect(label.length).toBeGreaterThan(0);
  });

  it('has a name and credits', () => {
    expect(ADVENTURE_NAME).toBe('Adventure Paws');
    expect(CREDITS.some((line) => line.includes('CraftPix'))).toBe(true);
  });
});

describe('the adventure home screen\'s fit', () => {
  it('fades the top of the landscape exactly on the screens where the sky shows above it', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('src/ui/adventure-home.css', 'utf8');
    const { h, keep } = HOME_SCENE;
    expect(css).toContain(`@media (max-aspect-ratio: ${keep.right - keep.left} / ${h})`);
  });
});
