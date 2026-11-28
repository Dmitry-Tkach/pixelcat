// The Storm Owl in a level (systems/adventure/AdventureOwl.js), run with a stand-in for Phaser's
// scene: the cat runs through the level with the camera following him, and the owl chases him,
// draws itself and hurts him. (How it looks is checked on the preview page and in the game.)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { AdventureOwl } from '../src/systems/adventure/AdventureOwl.js';
import { TILE } from '../src/systems/adventureMap.js';

const json = (file) => JSON.parse(readFileSync(new URL(`../public/assets/adventure/autumn/storm-owl/${file}`, import.meta.url), 'utf8'));
const GROUND_ROW = 20, VIEW = { width: 1422, height: 800 };

// A stand-in image: remembers what it was last set to.
function image() {
  const img = { visible: true };
  const set = (name, fn) => { img[name] = (...a) => { fn?.(...a); return img; }; };
  set('setDepth', (d) => { img.depth = d; });
  set('setTexture', (t) => { img.texture = t; });
  set('setPosition', (x, y) => { img.x = x; img.y = y; });
  set('setRotation', (r) => { img.rotation = r; });
  set('setScale', (x, y) => { img.scaleX = x; img.scaleY = y; });
  set('setOrigin'); set('setAlpha', (a) => { img.alpha = a; }); set('setBlendMode'); set('setTint'); set('clearTint');
  set('setVisible', (v) => { img.visible = v; });
  return img;
}

function play({ seconds, speed = 420, hurtCat = true, startCol = 5 }) {
  const images = [];
  const camera = { worldView: { x: 0, y: GROUND_ROW * TILE - 560, ...VIEW }, width: VIEW.width, height: VIEW.height, zoom: 1 };
  const scene = {
    add: { image: () => { const img = image(); images.push(img); return img; } },
    cameras: { main: camera },
    cache: { json: { get: (key) => (key === 'owl-parts' ? json('owl.json') : json('fx/fx.json')) } },
  };
  const groundLayer = { tilemap: { height: 26 }, getTileAt: (col, row) => (row >= GROUND_ROW ? { index: 1 } : null) };
  let hurts = 0, blink = 0;
  const owl = new AdventureOwl(scene, { from: 12, to: 120 }, { groundLayer, hurt: () => { if (blink > 0 || !hurtCat) return false; hurts++; blink = 1.5; return true; } });
  const cat = { x: startCol * TILE, body: {} };
  const frames = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    cat.x += speed / 60;
    blink = Math.max(0, blink - 1 / 60);
    const feet = GROUND_ROW * TILE;
    Object.assign(cat.body, { left: cat.x - 30, right: cat.x + 30, top: feet - 80, bottom: feet, center: { x: cat.x, y: feet - 40 } });
    camera.worldView.x = cat.x - 400;
    owl.update(1000 / 60, cat);
    if (owl.flight) owl.moods = [...(owl.moods ?? []), ...(owl.lastFlight?.events ?? []).filter((e) => e.type === 'react').map((e) => e.mood)];
    frames.push({ catCol: cat.x / TILE, shown: images.filter((i) => i.visible).length, flying: Boolean(owl.flight) });
  }
  return { owl, images, frames, hurts: () => hurts };
}

describe('the Storm Owl in a level', () => {
  it('comes in as the cat passes its first column, draws itself, and goes as he passes its last', () => {
    const { frames, images } = play({ seconds: 34 }); // 420 px a second: past column 120 at about 30 s
    expect(frames.find((f) => f.catCol < 12).shown).toBe(0);
    const chasing = frames.filter((f) => f.catCol > 14 && f.catCol < 110);
    expect(chasing.every((f) => f.flying && f.shown > 10)).toBe(true); // its body's parts at least
    expect(frames.at(-1).shown).toBe(0); // flown off
    for (const img of images) for (const v of [img.x, img.y, img.rotation, img.scaleX, img.scaleY]) expect(Number.isFinite(v)).toBe(true);
    expect(images.every((img) => img.texture?.startsWith('owl-'))).toBe(true);
  });
  it('hurts a cat who stands still in its chase, and laughs at him; fumes at one it can\'t hurt', () => {
    const standing = play({ seconds: 45, speed: 0, startCol: 30 });
    expect(standing.hurts()).toBeGreaterThan(0);
    expect(standing.owl.moods).toContain('laugh');
    const safe = play({ seconds: 45, speed: 0, startCol: 30, hurtCat: false });
    expect(safe.hurts()).toBe(0);
    expect(safe.owl.moods).toContain('fume');
    expect(safe.owl.moods).not.toContain('laugh');
  });
});

// A stand-in for its body in a fight: a zone with an arcade body that remembers being switched on.
function zone() {
  const z = { width: 10, setSize: (w) => { z.width = w; return z; } };
  z.body = { enable: false, setAllowGravity: () => z.body, setEnable: (on) => { z.body.enable = on; return z.body; }, setSize: () => z.body, reset: (x, y) => { z.x = x; z.y = y; } };
  return z;
}

describe('the Storm Owl fighting in a level', () => {
  it('comes in to fight, its body there to hit, and counts a hit only in its weak moments', () => {
    const camera = { worldView: { x: 0, y: GROUND_ROW * TILE - 560, ...VIEW }, width: VIEW.width, height: VIEW.height, zoom: 1 };
    const scene = {
      add: { image: () => image(), zone },
      physics: { add: { existing: () => {} } },
      cameras: { main: camera },
      cache: { json: { get: (key) => (key === 'owl-parts' ? json('owl.json') : json('fx/fx.json')) } },
    };
    const groundLayer = { tilemap: { height: 26 }, getTileAt: (col, row) => (row >= GROUND_ROW ? { index: 1 } : null) };
    let hits = 0, struckWhenShut = 0;
    const owl = new AdventureOwl(scene, { from: 2, to: 120, fights: [{ left: 3, right: 22 }] }, { groundLayer, hurt: () => false, onHit: () => hits++ });
    const feet = GROUND_ROW * TILE, cat = { x: 10 * TILE, body: { left: 10 * TILE - 30, right: 10 * TILE + 30, top: feet - 80, bottom: feet, center: { x: 10 * TILE, y: feet - 40 } } };
    owl.startFight(0, [3 * TILE + 32, 22 * TILE + 32]);
    let bodyOn = false;
    for (let t = 0; t < 60 && hits < 3; t += 1 / 60) {
      owl.update(1000 / 60, cat);
      bodyOn ||= owl.body.body.enable;
      const open = owl.flight.open;
      const before = hits;
      owl.struck(); // as if his claws reached it every frame
      if (!open && hits > before) struckWhenShut++;
    }
    expect(bodyOn).toBe(true);
    expect(hits).toBe(3);
    expect(struckWhenShut).toBe(0);
    owl.endFight(false);
    expect(owl.asBoss.brain.isDefeated).toBe(true); // no fight: its body can't be hurt
  });
});
