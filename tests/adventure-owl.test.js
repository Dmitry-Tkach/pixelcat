// The Storm Owl's puppet (systems/adventure/owlRig.js), with its real cut parts
// (public/assets/adventure/autumn/storm-owl/owl.json, tools/cut-storm-owl.mjs).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLAWS, FLAP, OWL_FACES, OWL_MOVES, OWL_RIG, owlMotion, owlPose, stepOwlMotion } from '../src/systems/adventure/owlRig.js';

const { parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8'));
const moments = (m) => Array.from({ length: 24 }, (_, i) => (m.loop * i) / 24);
const pose = (move, t, more = {}) => owlPose(parts, { ...OWL_MOVES[move].pose(t), ...more });

describe('the Storm Owl', () => {
  it('has a picture for every part its moves, faces and claws use', () => {
    for (const [name, m] of Object.entries(OWL_MOVES)) for (const t of moments(m)) for (const p of owlPose(parts, m.pose(t))) expect(parts[p.key], `${name}: ${p.key}`).toBeDefined();
    for (const face of Object.keys(OWL_FACES)) for (const p of pose('fly', 0, { face })) expect(parts[p.key], `${face}: ${p.key}`).toBeDefined();
    for (const style of Object.values(CLAWS)) for (const p of style.pictures) expect(parts[p], p).toBeDefined();
  });
  it('has its plain eyes cleaned of their drawn pupils, for its own', () => {
    for (const side of ['back', 'front']) expect(parts[`eye-plain-${side}-blank`].pivots.white.w).toBeGreaterThan(30);
  });
  it('flaps: its wings lift on the beat up and hang on the beat down, mirrored either side, and it bobs', () => {
    const wingAt = (t, i) => pose('fly', t).filter((p) => p.key.startsWith('wing-'))[i];
    expect(wingAt(0, 1).rotation).toBeLessThan(wingAt(FLAP.loop * 0.42, 1).rotation); // the near wing turns up (anticlockwise)
    expect(wingAt(0, 0).scaleX).toBeLessThan(0); // the far wing mirrored
    const bobs = moments(OWL_MOVES.fly).map((t) => OWL_MOVES.fly.pose(t).bob);
    expect(Math.max(...bobs) - Math.min(...bobs)).toBeGreaterThan(6);
  });
  it('loops its flight smoothly: its last moment leads into its first', () => {
    const { loop, pose: at } = OWL_MOVES.fly;
    expect(Math.abs(at(loop - 0.001).wings.front.angle - at(0).wings.front.angle)).toBeLessThan(2);
  });
  it('looks at the cat: its pupils turn towards him, and stay inside its eyes', () => {
    const at = (x, y) => owlPose(parts, OWL_MOVES.fly.pose(0), undefined, 0, { x, y }).filter((p) => p.key === 'pupil');
    const left = at(-900, 0), right = at(900, 0);
    expect(left).toHaveLength(2);
    for (const i of [0, 1]) expect(right[i].x).toBeGreaterThan(left[i].x);
    const eyes = pose('fly', 0).filter((p) => p.key.startsWith('eye-'));
    for (const [i, pupil] of left.entries()) expect(Math.abs(pupil.x - eyes[i].x)).toBeLessThan(OWL_RIG.face.eyes.size / 2);
  });
  it('gives only numbers (no gaps)', () => {
    for (const m of Object.values(OWL_MOVES)) for (const t of moments(m)) for (const p of owlPose(parts, m.pose(t))) for (const v of [p.x, p.y, p.rotation, p.scaleX, p.scaleY]) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('the Storm Owl\'s emotions', () => {
  const beakAt = (move, t) => { const b = pose(move, t).find((p) => p.key.startsWith('beak-')); return `${b.key}@${b.scaleY.toFixed(3)}`; };
  it('moves its mouth as it talks, but keeps its tongue out when dizzy', () => {
    expect(new Set(moments(OWL_MOVES.talk).map((t) => beakAt('talk', t))).size).toBeGreaterThan(1);
    expect(new Set(moments(OWL_MOVES.dizzy).map((t) => beakAt('dizzy', t).split('@')[0]))).toEqual(new Set(['beak-tongue']));
  });
  it('never turns its beak as its head turns', () => {
    const still = pose('fly', 0).find((p) => p.key.startsWith('beak-'));
    const leaning = pose('shout', 0.8).find((p) => p.key.startsWith('beak-'));
    expect(leaning.rotation).toBeCloseTo(still.rotation, 5);
  });
  it('leans in to shout and rears back in shock', () => {
    expect(Math.max(...moments(OWL_MOVES.shout).map((t) => OWL_MOVES.shout.pose(t).head.angle))).toBeGreaterThan(8);
    expect(Math.min(...moments(OWL_MOVES.shock).map((t) => OWL_MOVES.shock.pose(t).head.angle))).toBeLessThan(-8);
  });
  it('laughs with its head thrown back, its beak open on every "ha", and comes back at the end', () => {
    const { loop, pose: at } = OWL_MOVES.laugh;
    expect(at(loop * 0.5).head.angle).toBeLessThan(-15);
    expect(Math.abs(at(0).head.angle)).toBeLessThan(1);
    expect(Math.abs(at(loop).head.angle)).toBeLessThan(1);
    const middle = moments(OWL_MOVES.laugh).filter((t) => t > 0.4 && t < loop - 0.5);
    expect(new Set(middle.map((t) => at(t).beak))).toEqual(new Set(['beak-wide', 'beak-open']));
  });
  it('scans with its eyes as it searches, whatever the cat does; dizzy, its eyes are spirals', () => {
    const at = (t) => owlPose(parts, OWL_MOVES.search.pose(t), undefined, t, { x: -900, y: 0 }).find((p) => p.key === 'pupil');
    const xs = [0, 0.6, 1.2].map((t) => at(t).x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(2);
    expect(pose('dizzy', 0).filter((p) => p.key.startsWith('eye-dizzy'))).toHaveLength(2);
  });
  it('moves only its head with its feelings, not its body', () => {
    const still = pose('fly', 0), moved = pose('talk', 0.3);
    expect(moved.find((p) => p.key === 'body').x).toBeCloseTo(still.find((p) => p.key === 'body').x, 5);
    expect(pose('shout', 0.8).find((p) => p.key === 'head').rotation).not.toBeCloseTo(still.find((p) => p.key === 'head').rotation, 3);
  });
});

describe('the Storm Owl\'s body and claws', () => {
  const legs = (move, t) => pose(move, t).filter((p) => /^(leg|grab)/.test(p.key)).map((p) => p.key);
  it('holds its talons reaching, ready to grab, unless its feeling says otherwise', () => {
    expect(legs('fly', 0)).toEqual(CLAWS.reach.pictures);
    expect(legs('shock', 0.5)).toEqual(['grab-4', 'grab-4']);
    const clenched = pose('shout', 0.8).filter((p) => p.key.startsWith('leg'));
    expect(clenched[0].scaleY).toBeLessThan(OWL_RIG.legSize);
  });
  it('thrusts its talons forwards and open, like an eagle, as its dive nears the cat', () => {
    expect(legs('swoopDive', 0.05)).toEqual(CLAWS.curl.pictures); // tucked at first
    expect(legs('swoopDive', 0.6)).toEqual(CLAWS.strike.pictures);
    const feet = (move, t) => pose(move, t).filter((p) => /^(leg|grab)/.test(p.key));
    expect(feet('swoopDive', 0.6)[1].x).toBeGreaterThan(feet('fly', 0)[1].x + 10); // its near leg reaching forwards
    for (const foot of feet('swoopDive', 0.6)) expect(foot.rotation).toBeGreaterThan(0); // its toes turned forwards and down
  });
  it('puffs up to shout and shrinks when hurt', () => {
    const bodyScale = (move, t) => pose(move, t).find((p) => p.key === 'body').scaleY;
    const calm = bodyScale('fly', 0.07);
    expect(bodyScale('shout', 0.8)).toBeGreaterThan(calm * 1.05);
    expect(bodyScale('hurt', 0.06)).toBeLessThan(calm * 0.95);
  });
  it('breathes with its wings: taller as they beat down', () => {
    const breaths = Array.from({ length: 16 }, (_, i) => OWL_MOVES.fly.pose((FLAP.loop * i) / 16).breath);
    expect(Math.max(...breaths)).toBeGreaterThan(0.02);
    expect(Math.min(...breaths)).toBeLessThan(-0.01);
  });
});

describe('the Storm Owl\'s body life: follow-through, a steady head, its lean, its feathers', () => {
  const run = (sense, seconds, m = owlMotion(() => 0.5)) => { let now; for (let t = 0; t < seconds; t += 1 / 60) now = stepOwlMotion(m, typeof sense === 'function' ? sense(t) : sense, 1 / 60); return { m, now }; };
  it('swings its legs back as it speeds up, and they settle when it flies steadily', () => {
    expect(run((t) => ({ x: 400 * t * t }), 0.5).now.legs.front).toBeLessThan(-1);
    expect(Math.abs(run((t) => ({ x: 300 * t }), 6).now.legs.front)).toBeLessThan(0.5);
  });
  it('takes no speed from being put somewhere new', () => {
    const m = owlMotion(() => 0.5);
    run({ x: 0 }, 1, m);
    expect(Math.abs(stepOwlMotion(m, { x: 5000 }, 1 / 60).legs.front)).toBeLessThan(0.5);
  });
  it('tips its head towards the cat, and gives a curious tilt now and then', () => {
    expect(run({ lookAt: { x: -300, y: 400 } }, 2, owlMotion(() => 0)).now.headTurn).toBeGreaterThan(3);
    const turns = [];
    const m = owlMotion(() => 0);
    for (let t = 0; t < 8; t += 1 / 60) turns.push(stepOwlMotion(m, {}, 1 / 60).headTurn);
    expect(Math.min(...turns)).toBeLessThan(-8);
  });
  it('keeps its head steady as its body bobs', () => {
    const motion = { legs: { back: 0, front: 0 }, headTurn: 0, steady: 0.75 };
    const y = (key, bob) => owlPose(parts, { ...OWL_MOVES.fly.pose(0), bob }, undefined, 0, null, motion).find((p) => p.key === key).y;
    expect(Math.abs(y('head', 6) - y('head', -6))).toBeLessThan(Math.abs(y('body', 6) - y('body', -6)) * 0.5);
  });
  it('leans into its flight, and its head\'s moves overshoot a little and settle', () => {
    expect(run((t) => ({ x: 300 * t }), 2).now.lean).toBeGreaterThan(5);
    const h = owlMotion(() => 0.5);
    const angles = [];
    for (let t = 0; t < 1; t += 1 / 60) angles.push(stepOwlMotion(h, { head: { angle: 20, x: 0, y: 0, squash: 1 } }, 1 / 60).head.angle);
    expect(Math.max(...angles)).toBeGreaterThan(20);
    expect(angles.at(-1)).toBeCloseTo(20, 0);
  });
  it('drops a few loose feathers when hurt, which fall and fade', () => {
    const m = owlMotion(() => 0.5);
    let now = run((t) => ({ burst: t < 0.06 }), 0.3, m).now;
    expect(now.feathers.length).toBeGreaterThan(1);
    const y = now.feathers[0].y;
    now = run({}, 0.6, m).now;
    expect(now.feathers[0].y).toBeGreaterThan(y);
    expect(run({}, 2, m).now.feathers).toHaveLength(0);
  });
});

describe('the Storm Owl turning round', () => {
  it('is the same both sides with its face at the front, so its picture can swap sides unseen', () => {
    const front = owlPose(parts, { ...OWL_MOVES.fly.pose(0), tilt: 0, faceTurn: 0 });
    const wings = front.filter((p) => p.key.startsWith('wing-'));
    expect(wings[0].x).toBeCloseTo(-wings[1].x, 3); // its wings evenly either side
    expect(wings[0].shade).toBe(wings[1].shade); // its far wing as light as its near one
    expect(front.find((p) => p.key === 'head').x).toBeCloseTo(0, 3); // its head over its middle
    const beak = front.find((p) => p.key.startsWith('beak'));
    expect(beak.x).toBeCloseTo(0, 0); // its face at the front
  });
  it('mirrors its springs as its picture swaps sides, so nothing kicks', () => {
    const m = owlMotion(() => 0.5);
    for (let i = 0; i < 30; i++) stepOwlMotion(m, { x: i * 8, way: 1 }, 1 / 60); // flying right, leaning
    const lean = m.lean.angle;
    expect(Math.abs(lean)).toBeGreaterThan(0.5);
    stepOwlMotion(m, { x: -30 * 8, way: -1 }, 1 / 60); // the same place and speed, drawn the other way
    expect(m.lean.angle).toBeCloseTo(-lean, 0);
  });
});
