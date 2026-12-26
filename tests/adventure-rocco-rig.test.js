// Rocco the Rat King's puppet (systems/adventure/roccoRig.js): his rest pose is his parts' rest places,
// his boots and tail stay on the ground as he breathes, his legs still reach his hips, his idle
// loops, he blinks, and every picture he can show was cut (public/.../rocco-rig/rocco.json).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROCCO_BONES, ROCCO_FACES, ROCCO_HEAD_TOOTH, ROCCO_MOUTH_TEETH, ROCCO_PARTS, ROCCO_PATH, ROCCO_PICTURES, ROCCO_PICTURE_SIZES, ROCCO_POSES } from '../src/data/adventure/roccoPuppet.js';
import { apply } from '../src/systems/adventure/puppetRig.js';
import { IDLE, NONE, ROCCO_IDLE, roccoBlinks, roccoBones, roccoEmoteHead, roccoFace, roccoPose } from '../src/systems/adventure/roccoRig.js';
import { ROCCO_EMOTES, ROCCO_HEADS_PATH, ROCCO_HEAD_FRAMES, ROCCO_IDLE_HEAD, ROCCO_PUPPET_HEAD } from '../src/data/adventure/roccoHeads.js';

const near = (a, b, d = 1e-6) => Math.abs(a - b) <= d;
const manifest = JSON.parse(readFileSync(new URL(`../public/${ROCCO_PATH}/rocco.json`, import.meta.url), 'utf8'));
const headsManifest = JSON.parse(readFileSync(new URL(`../public/${ROCCO_HEADS_PATH}/rocco-heads.json`, import.meta.url), 'utf8'));

// A leg points at its hip: the hip is on the leg's line, and its top is at or beyond it.
const reachesHip = (bones, side) => {
  const { pivot, reach } = ROCCO_BONES[`leg-${side}`];
  const knee = apply(bones[`leg-${side}`], pivot), top = apply(bones[`leg-${side}`], reach.point);
  const hip = apply(bones.hips, reach.point);
  const a = [top[0] - knee[0], top[1] - knee[1]], b = [hip[0] - knee[0], hip[1] - knee[1]];
  const cross = a[0] * b[1] - a[1] * b[0];
  return near(cross / Math.hypot(...a), 0, 1e-6) && Math.hypot(...a) >= Math.hypot(...b) - 1e-6;
};

describe('the Rocco puppet', () => {
  it('every bone has a known parent, and every part a known bone', () => {
    for (const b of Object.values(ROCCO_BONES)) if (b.parent) expect(ROCCO_BONES[b.parent]).toBeDefined();
    for (const p of ROCCO_PARTS) expect(ROCCO_BONES[p.bone]).toBeDefined();
  });

  it('every picture he can show was cut', () => {
    const cut = new Set([...Object.keys(manifest.parts), ...Object.keys(headsManifest.heads)]);
    const shown = new Set([
      ...ROCCO_PARTS.map((p) => p.part).filter((p) => !(p in ROCCO_PICTURES) && !(p in roccoFace())),
      ...Object.values(ROCCO_PICTURES), ...Object.keys(ROCCO_PICTURE_SIZES),
      ...Object.values(ROCCO_POSES).flatMap((p) => Object.values(p.show ?? {})),
    ]);
    for (const look of Object.keys(ROCCO_FACES)) for (const blink of [false, true]) Object.values(roccoFace(look, blink)).forEach((p) => p !== NONE && shown.add(p));
    for (const p of shown) expect(cut.has(p), p).toBe(true);
  });

  it('puts the parts cut from the assembled Rocco where the cutting tool found them', () => {
    for (const [name, at] of Object.entries(manifest.fromAssembled)) {
      const part = ROCCO_PARTS.find((p) => p.part === name);
      expect(part, name).toBeDefined();
      expect([part.x, part.y, part.size, part.turn], name).toEqual([at.x, at.y, 1, 0]);
    }
  });

  it('puts every part at its rest place when nothing moves', () => {
    // A face with brow pieces (every part drawn); its hat lift undone.
    const look = 'angry', lift = ROCCO_FACES[look].hatLift;
    // (Its mouth has its own tooth, so the head's isn't shown; the mouth is moved to fit it.)
    const { parts } = roccoPose(null, 'stand', look);
    const rest = ROCCO_PARTS.filter((p) => !['tooth', 'mouth', 'head-drawn', 'neck-solid'].includes(p.part));
    const drawn = parts.filter((p) => p.part !== 'mouth');
    expect(drawn.map((p) => p.part)).toEqual(rest.map((p) => p.part));
    drawn.forEach((p, i) => {
      expect(near(p.x, rest[i].x)).toBe(true);
      expect(near(p.y + (p.part === 'hat' ? lift : 0), rest[i].y)).toBe(true);
    });
  });

  it('shows one gold tooth: the head\'s with his smirk, else the mouth\'s own', () => {
    expect(ROCCO_HEAD_TOOTH).toEqual(manifest.headTooth);
    for (const [mouth, t] of Object.entries(ROCCO_MOUTH_TEETH)) {
      expect([t.x, t.y], mouth).toEqual([manifest.mouthTeeth[mouth].x, manifest.mouthTeeth[mouth].y]);
    }
    const shown = (look) => roccoPose(null, 'stand', look).parts.map((p) => p.picture);
    expect(shown('sly')).toContain('tooth');
    for (const look of ['angry', 'surprised', 'laugh', 'worried']) expect(shown(look), look).not.toContain('tooth');
  });

  it('puts each mouth\'s own tooth under where the head\'s was', () => {
    const head = ROCCO_PARTS.find((p) => p.part === 'head');
    const t = (head.turn * Math.PI) / 180, { x, y } = ROCCO_HEAD_TOOTH;
    const toothX = head.x + head.size * (x * Math.cos(t) - y * Math.sin(t));
    const toothY = head.y + head.size * (x * Math.sin(t) + y * Math.cos(t));
    for (const [look, f] of Object.entries(ROCCO_FACES)) {
      const mouth = `mouth-${f.mouth}`;
      if (!ROCCO_MOUTH_TEETH[mouth] || mouth === 'mouth-oh') continue; // (the "oh" sits lower, off his nose)
      const m = roccoPose(null, 'stand', look).parts.find((p) => p.part === 'mouth');
      // The mouth's tooth: its picture's middle, plus the tooth's place in it, sized and turned.
      const { x: tx, y: ty } = ROCCO_MOUTH_TEETH[mouth];
      expect(m.x + m.m[0] * tx + m.m[2] * ty, look).toBeCloseTo(toothX, 6);
      expect(m.y + m.m[1] * tx + m.m[3] * ty, look).toBeCloseTo(toothY, 6);
    }
  });

  it('shows the face sheet\'s pictures at their own size', () => {
    const eye = roccoPose(null, 'stand', 'angry').parts.find((p) => p.part === 'eye-l');
    expect(eye.picture).toBe('eye-angry-l');
    expect(eye.m[0]).toBeCloseTo(ROCCO_PICTURE_SIZES['eye-angry-l'], 6);
  });

  it('keeps his boots and tail on the ground and his legs on his hips as he sinks', () => {
    const bones = roccoBones(ROCCO_IDLE.seconds / 2); // the deepest point of his breath
    for (const side of ['l', 'r']) {
      const sole = apply(bones[`boot-${side}`], ROCCO_BONES[`boot-${side}`].pivot);
      expect(near(sole[1], 0)).toBe(true);
      expect(reachesHip(bones, side)).toBe(true);
    }
    const base = ROCCO_BONES.tail.pivot;
    expect(apply(bones.tail, base).map((v, i) => near(v, base[i]))).toEqual([true, true]);
    expect(near(apply(bones.hips, [0, 0])[1], ROCCO_IDLE.bob)).toBe(true);
  });

  it('loops: the end of his idle is its start', () => {
    const a = roccoPose(0).parts, b = roccoPose(ROCCO_IDLE.seconds).parts;
    a.forEach((p, i) => expect(near(p.x, b[i].x, 1e-6) && near(p.y, b[i].y, 1e-6)).toBe(true));
  });

  it('shows no brow pieces on his own sly face, its eyes having theirs drawn on', () => {
    const parts = roccoPose(null, 'stand', 'sly').parts.map((p) => p.part);
    expect(parts).not.toContain('brow-l');
    expect(parts).toContain('eye-l');
  });

  it('lifts his hat with his face', () => {
    const hatY = (look) => roccoPose(null, 'stand', look).parts.find((p) => p.part === 'hat').y;
    expect(hatY('sly')).toBeCloseTo(ROCCO_PARTS.find((p) => p.part === 'hat').y, 6);
    expect(hatY('surprised')).toBeCloseTo(hatY('sly') - ROCCO_FACES.surprised.hatLift, 6);
  });

  it('blinks: his eyes shut a moment, then open', () => {
    const { closed } = ROCCO_IDLE.blink;
    expect(roccoBlinks(null)).toBe(false);
    expect(roccoBlinks(closed / 2)).toBe(true);
    expect(roccoBlinks(closed * 2)).toBe(false);
    expect(roccoPose(closed / 2, 'stand', 'angry').parts.find((p) => p.part === 'eye-r').picture).toBe('eye-shut-r');
  });

  it('places every drawn head where the cutting tool matched it, and each was cut', () => {
    expect(Object.keys(ROCCO_HEAD_FRAMES).sort()).toEqual(Object.keys(headsManifest.heads).sort());
    for (const [name, at] of Object.entries(ROCCO_HEAD_FRAMES)) {
      const { x, y, turn, size } = headsManifest.heads[name];
      expect(at, name).toEqual({ x, y, turn, size });
    }
    for (const e of Object.values(ROCCO_EMOTES)) for (const n of [...e.intro, ...e.loop]) expect(ROCCO_HEAD_FRAMES[`head-${e.row}-${n}`]).toBeDefined();
  });

  it('plays a feeling: its intro once, then its loop', () => {
    const { fps, intro, loop, row } = ROCCO_EMOTES.laugh;
    const at = (frame) => roccoEmoteHead('laugh', (frame + 0.5) / fps);
    expect(at(0)).toBe(`head-${row}-${intro[0]}`);
    expect(at(intro.length)).toBe(`head-${row}-${loop[0]}`);
    expect(at(intro.length + loop.length)).toBe(`head-${row}-${loop[0]}`);
    expect(roccoEmoteHead('no such feeling', 1)).toBe(null);
  });

  it('shows a feeling\'s drawn head in place of his puppet head, at its own place', () => {
    const parts = roccoPose(null, 'stand', 'sly', { name: 'angry', t: 0 }).parts;
    const shown = parts.map((p) => p.part);
    for (const p of ROCCO_PUPPET_HEAD) expect(shown, p).not.toContain(p);
    const head = parts.find((p) => p.part === 'head-drawn');
    expect(head.picture).toBe('head-angry-0');
    expect(head.x).toBeCloseTo(ROCCO_HEAD_FRAMES['head-angry-0'].x, 6);
    expect(head.y).toBeCloseTo(ROCCO_HEAD_FRAMES['head-angry-0'].y, 6);
    expect(roccoPose(null, 'stand', 'sly').parts.map((p) => p.part)).not.toContain('head-drawn');
  });

  it('shows his drawn idle head when he\'s quiet, his puppet head for a puppet face', () => {
    const quiet = roccoPose(0).parts;
    expect(quiet.find((p) => p.part === 'head-drawn').picture).toBe(ROCCO_IDLE_HEAD);
    for (const p of ROCCO_PUPPET_HEAD) expect(quiet.map((q) => q.part), p).not.toContain(p);
    expect(roccoPose(0, 'stand', IDLE).parts.find((p) => p.part === 'head-drawn').picture).toBe(ROCCO_IDLE_HEAD);
    expect(roccoPose(0, 'stand', 'angry').parts.map((p) => p.part)).not.toContain('head-drawn');
  });
});
