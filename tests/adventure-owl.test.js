// The Storm Owl's puppet (systems/adventure/owlRig.js), with its real cut parts
// (public/assets/adventure/autumn/storm-owl/owl.json, tools/cut-storm-owl.mjs).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLAWS, FLAP, OWL_FACES, OWL_FEATHERY_FACES, OWL_FEATHERY_RIG, OWL_MOVES, owlFeatheryPose, owlMotion, owlPose, stepOwlMotion } from '../src/systems/adventure/owlRig.js';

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
    for (const [name, m] of Object.entries(OWL_MOVES)) for (const t of moments(m)) for (const p of owlFeatheryPose(feathery, m.pose(t))) expect(feathery[p.key], `${name}: ${p.key}`).toBeDefined();
    for (const face of OWL_FEATHERY_FACES) for (const p of owlFeatheryPose(feathery, { ...OWL_MOVES.fly.pose(0), face })) expect(feathery[p.key], `${face}: ${p.key}`).toBeDefined();
  });
  it('has its plain eyes cleaned of their drawn pupils, for its own', () => {
    for (const side of ['back', 'front']) expect(feathery[`eye-plain-${side}-blank`].pivots.white.w).toBeGreaterThan(30);
  });
  it('looks at the cat: its pupils turn towards him, and stay inside its eyes', () => {
    const pose = OWL_MOVES.fly.pose(0); // its own face: angry, plain eyes
    const left = owlFeatheryPose(feathery, pose, undefined, 0, { x: -900, y: 0 }).filter((p) => p.key === 'pupil');
    const right = owlFeatheryPose(feathery, pose, undefined, 0, { x: 900, y: 0 }).filter((p) => p.key === 'pupil');
    expect(left).toHaveLength(2);
    for (const i of [0, 1]) expect(right[i].x).toBeGreaterThan(left[i].x);
    const eyes = owlFeatheryPose(feathery, pose).filter((p) => p.key.startsWith('eye-'));
    for (const [i, pupil] of left.entries()) expect(Math.abs(pupil.x - eyes[i].x)).toBeLessThan(OWL_FEATHERY_RIG.face.eyes.size / 2);
  });
  it('moves its mouth with the sheet\'s beaks as it talks, but keeps a tongue out when dizzy', () => {
    const beakAt = (move, t) => { const b = owlFeatheryPose(feathery, OWL_MOVES[move].pose(t)).find((p) => p.key.startsWith('beak-')); return `${b.key}@${b.scaleY.toFixed(3)}`; };
    expect(new Set(moments(OWL_MOVES.talk).map((t) => beakAt('talk', t))).size).toBeGreaterThan(1);
    expect(new Set(moments(OWL_MOVES.dizzy).map((t) => beakAt('dizzy', t).split('@')[0]))).toEqual(new Set(['beak-tongue']));
  });
  it('lifts its wings on the beat up and lets them hang on the beat down, mirrored either side', () => {
    const wingAt = (t, i) => owlFeatheryPose(feathery, OWL_MOVES.fly.pose(t)).filter((p) => p.key.startsWith('wing-'))[i];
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
  it('laughs with its head thrown back, its beak open on every "ha", and comes back at the end', () => {
    const { loop, pose } = OWL_MOVES.laugh;
    expect(pose(loop * 0.5).head.angle).toBeLessThan(-15); // thrown back
    expect(Math.abs(pose(0).head.angle)).toBeLessThan(1); // starts upright
    expect(Math.abs(pose(loop).head.angle)).toBeLessThan(1); // and ends so
    const middle = moments(OWL_MOVES.laugh).filter((t) => t > 0.4 && t < loop - 0.5);
    expect(new Set(middle.map((t) => pose(t).beak))).toEqual(new Set(['beak-wide', 'beak-open'])); // never shut while laughing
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
    expect(moved.find((p) => p.key === 'head').rotation).not.toBeCloseTo(still.find((p) => p.key === 'head').rotation, 3);
  });
});

describe('the Storm Owl\'s body life: follow-through and a steady head', () => {
  const run = (sense, seconds, m = owlMotion(() => 0.5)) => { let now; for (let t = 0; t < seconds; t += 1 / 60) now = stepOwlMotion(m, typeof sense === 'function' ? sense(t) : sense, 1 / 60); return { m, now }; };
  it('swings its legs back as it speeds up, and they settle when it flies steadily', () => {
    const { now: speeding } = run((t) => ({ x: 400 * t * t }), 0.5);
    expect(speeding.legs.front).toBeLessThan(-1);
    const { now: steady } = run((t) => ({ x: 300 * t }), 6);
    expect(Math.abs(steady.legs.front)).toBeLessThan(0.5);
  });
  it('lets its tail trail behind as it flies across', () => {
    const { now } = run((t) => ({ x: 300 * t }), 3);
    expect(now.tail).toBeLessThan(-1);
  });
  it('wobbles the curl on its head after its head turns, then settles', () => {
    const turn = (t) => ({ headAngle: t > 0.1 ? 20 : 0 });
    expect(Math.abs(run(turn, 0.25).now.crest)).toBeGreaterThan(1);
    expect(Math.abs(run(turn, 5).now.crest)).toBeLessThan(0.2);
  });
  it('takes no speed from being put somewhere new', () => {
    const m = owlMotion(() => 0.5);
    run({ x: 0 }, 1, m);
    const after = stepOwlMotion(m, { x: 5000 }, 1 / 60);
    expect(Math.abs(after.legs.front)).toBeLessThan(0.5);
  });
  it('tips its head towards the cat, and gives a curious tilt now and then', () => {
    const below = run({ lookAt: { x: -300, y: 400 } }, 2, owlMotion(() => 0)).now;
    expect(below.headTurn).toBeGreaterThan(3);
    const turns = [];
    const m = owlMotion(() => 0);
    for (let t = 0; t < 8; t += 1 / 60) turns.push(stepOwlMotion(m, {}, 1 / 60).headTurn);
    expect(Math.min(...turns)).toBeLessThan(-8);
  });
  it('keeps its head steady as its body bobs (the feathery owl)', () => {
    const motion = { legs: { back: 0, front: 0 }, crest: 0, tail: 0, headTurn: 0, steady: 0.75 };
    const headY = (bob) => owlFeatheryPose(feathery, { ...OWL_MOVES.fly.pose(0), bob }, undefined, 0, null, motion).find((p) => p.key === 'head').y;
    const bodyY = (bob) => owlFeatheryPose(feathery, { ...OWL_MOVES.fly.pose(0), bob }, undefined, 0, null, motion).find((p) => p.key === 'body').y;
    expect(Math.abs(headY(6) - headY(-6))).toBeLessThan(Math.abs(bodyY(6) - bodyY(-6)) * 0.5);
  });
});

describe('the Storm Owl\'s body and claws showing its feelings', () => {
  const flatParts = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8')).parts;
  it('has a picture for every claw it holds, in both owls', () => {
    for (const style of Object.values(CLAWS)) {
      for (const p of style.flat.pictures) expect(flatParts[p], p).toBeDefined();
      for (const p of style.feathery.pictures) expect(feathery[p], p).toBeDefined();
    }
  });
  it('puffs up to shout and shrinks when hurt, its body bigger or smaller', () => {
    const bodyScale = (move, t) => owlFeatheryPose(feathery, OWL_MOVES[move].pose(t)).find((p) => p.key === 'body').scaleY;
    const calm = bodyScale('fly', 0.07);
    expect(bodyScale('shout', 0.8)).toBeGreaterThan(calm * 1.05);
    expect(bodyScale('hurt', 0.06)).toBeLessThan(calm * 0.95);
  });
  it('holds its talons as it feels: spread in shock, reaching to search, clenched to shout', () => {
    const legs = (move, t) => owlFeatheryPose(feathery, OWL_MOVES[move].pose(t)).filter((p) => /^(leg|grab)/.test(p.key)).map((p) => p.key);
    expect(legs('shock', 0.5)).toEqual(['grab-4', 'grab-4']);
    expect(legs('search', 1)).toEqual(['leg-1', 'leg-3']);
    const clenched = owlFeatheryPose(feathery, OWL_MOVES.shout.pose(0.8)).filter((p) => p.key.startsWith('leg'));
    expect(clenched[0].scaleY).toBeLessThan(OWL_FEATHERY_RIG.legSize);
  });
  it('breathes with its wings: taller as they beat down', () => {
    const breaths = Array.from({ length: 16 }, (_, i) => OWL_MOVES.fly.pose((FLAP.loop * i) / 16).breath);
    expect(Math.max(...breaths)).toBeGreaterThan(0.02);
    expect(Math.min(...breaths)).toBeLessThan(-0.01);
  });
  it('drops a few loose feathers when hurt, which fall and fade', () => {
    const m = owlMotion(() => 0.5);
    let now;
    for (let t = 0; t < 0.3; t += 1 / 60) now = stepOwlMotion(m, { burst: t < 0.06 }, 1 / 60);
    expect(now.feathers.length).toBeGreaterThan(1);
    const y = now.feathers[0].y;
    for (let t = 0; t < 0.6; t += 1 / 60) now = stepOwlMotion(m, {}, 1 / 60);
    expect(now.feathers[0].y).toBeGreaterThan(y);
    for (let t = 0; t < 2; t += 1 / 60) now = stepOwlMotion(m, {}, 1 / 60);
    expect(now.feathers).toHaveLength(0);
  });
  it('leans into its flight, and its head\'s moves overshoot a little and settle', () => {
    const m = owlMotion(() => 0.5);
    let now;
    for (let t = 0; t < 2; t += 1 / 60) now = stepOwlMotion(m, { x: 300 * t }, 1 / 60);
    expect(now.lean).toBeGreaterThan(5);
    const h = owlMotion(() => 0.5);
    const angles = [];
    for (let t = 0; t < 1; t += 1 / 60) angles.push(stepOwlMotion(h, { head: { angle: 20, x: 0, y: 0, squash: 1 } }, 1 / 60).head.angle);
    expect(Math.max(...angles)).toBeGreaterThan(20); // overshoots
    expect(angles.at(-1)).toBeCloseTo(20, 0); // and settles
  });
});
