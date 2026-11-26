// The Storm Owl's puppet (systems/adventure/owlRig.js), with its real cut parts
// (public/assets/adventure/autumn/storm-owl/owl.json, tools/cut-storm-owl.mjs).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { OWL_FACES, OWL_FEATHERY_FACES, OWL_MOVES, owlFeatheryPose, owlPose } from '../src/systems/adventure/owlRig.js';

const { parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8'));
const feathery = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl-feathery/owl.json', import.meta.url), 'utf8')).parts;
const moments = (m) => Array.from({ length: 24 }, (_, i) => (m.loop * i) / 24);

describe('the Storm Owl', () => {
  it('has a picture for every part its moves and faces use', () => {
    for (const [name, m] of Object.entries(OWL_MOVES)) for (const t of moments(m)) for (const p of owlPose(parts, m.pose(t))) expect(parts[p.key], `${name}: ${p.key}`).toBeDefined();
    for (const face of Object.keys(OWL_FACES)) for (const p of owlPose(parts, { ...OWL_MOVES.fly.pose(0), face })) expect(parts[p.key], `${face}: ${p.key}`).toBeDefined();
  });

  it('found both eye sockets in its head\'s mask, side by side', () => {
    const { eyeBack, eyeFront } = parts.head.pivots;
    expect(eyeFront.x).toBeGreaterThan(eyeBack.x);
    expect(Math.abs(eyeFront.y - eyeBack.y)).toBeLessThan(parts.head.h * 0.15);
  });

  it('keeps its eyes on its head', () => {
    const pose = owlPose(parts, OWL_MOVES.fly.pose(0));
    const head = pose.find((p) => p.key === 'head');
    for (const eye of pose.filter((p) => p.key.startsWith('eye-'))) {
      expect(Math.hypot(eye.x - head.x, eye.y - head.y)).toBeLessThan(parts.head.h);
    }
  });

  it('flaps: its wings go up and down, and the whole owl rises as they beat down', () => {
    const angles = moments(OWL_MOVES.fly).map((t) => OWL_MOVES.fly.pose(t).wings.front.angle);
    expect(Math.max(...angles)).toBeGreaterThan(30);
    expect(Math.min(...angles)).toBeLessThan(-30);
    const bobs = moments(OWL_MOVES.fly).map((t) => OWL_MOVES.fly.pose(t).bob);
    expect(Math.max(...bobs) - Math.min(...bobs)).toBeGreaterThan(6);
  });

  it('loops smoothly: its last moment leads into its first', () => {
    const { loop, pose } = OWL_MOVES.fly;
    expect(Math.abs(pose(loop - 0.001).wings.front.angle - pose(0).wings.front.angle)).toBeLessThan(2);
  });

  it('looks at the cat: its pupils turn towards him, and stay inside its eyes', () => {
    const pose = OWL_MOVES.fly.pose(0); // its own face: angry, plain eyes with pupils
    for (const target of [{ x: -800, y: 300 }, { x: 900, y: -200 }, { x: 0, y: 900 }]) {
      const list = owlPose(parts, pose, undefined, target);
      const eyes = list.filter((p) => p.key.startsWith('eye-'));
      const pupils = list.filter((p) => p.key === 'pupil');
      expect(pupils).toHaveLength(2);
      for (const [i, pupil] of pupils.entries()) {
        const eye = eyes[i];
        const dx = pupil.x - eye.x, dy = pupil.y - eye.y;
        expect(Math.sign(dx)).toBe(Math.sign(target.x - eye.x) || Math.sign(dx));
        expect(Math.sign(dy)).toBe(Math.sign(target.y - eye.y));
        const eyeR = (parts[eye.key].w * eye.scaleX) / 2, pupilR = (parts.pupil.w * pupil.scaleX) / 2;
        expect(Math.hypot(dx, dy) + pupilR).toBeLessThan(eyeR);
      }
    }
  });

  it('gives only numbers (no gaps)', () => {
    for (const m of Object.values(OWL_MOVES)) for (const t of moments(m)) for (const p of owlPose(parts, m.pose(t))) for (const v of [p.x, p.y, p.rotation, p.scaleX, p.scaleY]) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('the feathery Storm Owl', () => {
  it('has a picture for every part its moves and faces use', () => {
    for (const t of moments(OWL_MOVES.fly)) for (const p of owlFeatheryPose(feathery, OWL_MOVES.fly.pose(t))) expect(feathery[p.key], p.key).toBeDefined();
    for (const face of OWL_FEATHERY_FACES) for (const p of owlFeatheryPose(feathery, { ...OWL_MOVES.fly.pose(0), face })) expect(feathery[p.key], `${face}: ${p.key}`).toBeDefined();
  });
  it('changes its face by changing its whole head, each on its bottom middle', () => {
    const heads = OWL_FEATHERY_FACES.map((face) => owlFeatheryPose(feathery, { ...OWL_MOVES.fly.pose(0), face }).find((p) => p.key.startsWith('head-')));
    expect(new Set(heads.map((h) => h.key)).size).toBe(OWL_FEATHERY_FACES.length);
    for (const h of heads) expect(h.y).toBeCloseTo(heads[0].y, 5); // every head's bottom in one place
  });
  it('looks at the cat with a head whose pupils could be painted out (the shocked head)', () => {
    const pose = { ...OWL_MOVES.fly.pose(0), face: 'surprised' };
    expect(feathery['head-shocked-eyes']).toBeDefined();
    const left = owlFeatheryPose(feathery, pose, undefined, 0, { x: -900, y: 0 }).filter((p) => p.key === 'pupil');
    const right = owlFeatheryPose(feathery, pose, undefined, 0, { x: 900, y: 0 }).filter((p) => p.key === 'pupil');
    expect(left).toHaveLength(2);
    for (const i of [0, 1]) expect(right[i].x).toBeGreaterThan(left[i].x);
  });

  it('looks at the cat with its angry face too: plain eyes over the drawn ones, pupils, angry lids', () => {
    const pose = OWL_MOVES.fly.pose(0); // its own face: angry
    const list = owlFeatheryPose(feathery, pose, undefined, 0, { x: -900, y: 400 });
    expect(list.filter((p) => p.key.startsWith('eye-wide-')).length).toBe(2);
    expect(list.filter((p) => p.key === 'lid').length).toBe(2);
    const pupils = list.filter((p) => p.key === 'pupil');
    const right = owlFeatheryPose(feathery, pose, undefined, 0, { x: 900, y: -400 }).filter((p) => p.key === 'pupil');
    for (const i of [0, 1]) { expect(right[i].x).toBeGreaterThan(pupils[i].x); expect(right[i].y).toBeLessThan(pupils[i].y); }
    // The lids drawn over the pupils.
    expect(list.findIndex((p) => p.key === 'lid')).toBeGreaterThan(list.findLastIndex((p) => p.key === 'pupil'));
  });

  it('lifts its wings on the beat up and lets them hang on the beat down, mirrored either side', () => {
    const wingAt = (t, i) => owlFeatheryPose(feathery, OWL_MOVES.fly.pose(t)).filter((p) => p.key.startsWith('wing-'))[i];
    const up = OWL_MOVES.fly.pose(0).wings.front.angle, down = OWL_MOVES.fly.pose(OWL_MOVES.fly.loop * 0.42).wings.front.angle;
    expect(up).toBeGreaterThan(down);
    expect(wingAt(0, 1).rotation).toBeLessThan(wingAt(OWL_MOVES.fly.loop * 0.42, 1).rotation); // the near wing turns up (anticlockwise)
    expect(wingAt(0, 0).scaleX).toBeLessThan(0); // the far wing mirrored
  });
});

describe('the Storm Owl\'s emotions', () => {
  const flat = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8')).parts;
  const beakAt = (move, t) => owlPose(flat, OWL_MOVES[move].pose(t)).find((p) => p.key.startsWith('beak-')).key;
  it('moves its mouth as it talks and laughs (the flat owl)', () => {
    for (const move of ['talk', 'laugh']) {
      const beaks = new Set(moments(OWL_MOVES[move]).map((t) => beakAt(move, t)));
      expect(beaks.size, move).toBeGreaterThan(1);
    }
  });
  it('moves its head: it leans in to shout and rears back in shock', () => {
    expect(Math.max(...moments(OWL_MOVES.shout).map((t) => OWL_MOVES.shout.pose(t).head.angle))).toBeGreaterThan(8);
    expect(Math.min(...moments(OWL_MOVES.shock).map((t) => OWL_MOVES.shock.pose(t).head.angle))).toBeLessThan(-8);
    const still = owlPose(flat, OWL_MOVES.fly.pose(0)).find((p) => p.key === 'head');
    const leaning = owlPose(flat, OWL_MOVES.shout.pose(0.8)).find((p) => p.key === 'head');
    expect(leaning.rotation).toBeGreaterThan(still.rotation);
  });
  it('rolls its pupils round when dizzy, whatever the cat does', () => {
    const at = (t) => owlPose(flat, OWL_MOVES.dizzy.pose(t), undefined, { x: -900, y: 0 }).find((p) => p.key === 'pupil');
    const xs = [0, 0.125, 0.25, 0.375].map((t) => at(t).x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
  });
  it('moves only the feathery owl\'s head, not its body', () => {
    const still = owlFeatheryPose(feathery, OWL_MOVES.fly.pose(0));
    const moved = owlFeatheryPose(feathery, OWL_MOVES.shout.pose(0.8));
    expect(moved.find((p) => p.key === 'body').x).toBeCloseTo(still.find((p) => p.key === 'body').x, 5);
    expect(moved.find((p) => p.key.startsWith('head-')).rotation).not.toBeCloseTo(still.find((p) => p.key.startsWith('head-')).rotation, 3);
  });
});

describe('the feathery Storm Owl\'s moving mouth', () => {
  // As if the owner had redrawn its angry head without its beak (head-angry-nobeak).
  const withBeakless = { ...feathery, 'head-angry-nobeak': { ...feathery['head-angry'], pivots: {} } };
  it('found where each head\'s drawn beak is', () => {
    for (const face of ['angry', 'shocked', 'dizzy', 'tired', 'hurt', 'asleep']) expect(feathery[`head-${face}`].pivots.beak, face).toBeTruthy();
  });
  it('puts the sheet\'s beaks on a beakless head as it talks, opening and shutting them', () => {
    const at = (t) => owlFeatheryPose(withBeakless, OWL_MOVES.talk.pose(t)).filter((p) => p.key.startsWith('beak-') || p.key.startsWith('head-'));
    expect(at(0).some((p) => p.key === 'head-angry-nobeak')).toBe(true);
    const opens = new Set(moments(OWL_MOVES.talk).map((t) => { const b = at(t).find((p) => p.key.startsWith('beak-')); return `${b.key}@${b.scaleY.toFixed(3)}`; }));
    expect(opens.size).toBeGreaterThan(1);
  });
  it('keeps its drawn head and beak while it only flies, and without a beakless head', () => {
    expect(owlFeatheryPose(withBeakless, OWL_MOVES.fly.pose(0)).some((p) => p.key.startsWith('beak-'))).toBe(false);
    expect(owlFeatheryPose(feathery, OWL_MOVES.talk.pose(0)).some((p) => p.key.startsWith('beak-'))).toBe(false);
  });
});
