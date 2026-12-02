// The practice knight's puppet (data/adventure/knight.js): where each of his parts goes at a moment
// of his idle. Plain code, no Phaser: the preview page (src/pages/knightPreview.js) and
// tools/knight-render.mjs draw what knightPose returns.
//
// How it works: each bone turns about its pivot and carries its children, as in Spine. A bone's place
// is a 2D transform (a matrix) made from its parent's and its own move; each part follows its bone.
// His thighs are carried by their shins (their knees), and each turns to point at its hip (on his
// hips), so his feet never slide as his body sinks and rises, and his legs join his body however a
// pose moves his hips and feet. A thigh never squashes (squashed, it showed seams): when his hip comes
// closer than the thigh is long, the thigh's top slides up under his tunic, hidden; only when the hip
// is further than its length does the thigh stretch to reach it.
//
// His poses (KNIGHT_POSES: stand, ready) set where his bones are; his idle breathes on top of the pose
// he's in; between two poses, each bone's move is eased from the one to the other (blendPoses).
//
// His idle follows what the owner's example taught (knight-idle-example.gif): the feet stay planted;
// the body sinks and rises with a breath; the other parts follow it a little later, each later than
// the one it hangs from (the head after the chest, the forearm after the arm, the hand after that,
// the cape last), so he looks alive, not stiff; the cape sways and bends like cloth.
import { KNIGHT_BONES, KNIGHT_PARTS, KNIGHT_POSES } from '../../data/adventure/knight.js';

// His idle. seconds: one breath (a calm, steady knight: slower than the example's tense fighter).
// Each part's move: how far (px, or degrees, clockwise), and how late after the breath (lag: a share
// of the loop's turn, in radians; the further a part hangs from his body, the later).
// - bob: how far his body sinks (px; about 1% of his height).
// - chest, head, hair, shield: a small turn each.
// - arms: each upper arm, forearm and hand swings a little more and later than the one above; the
//   two arms are out of step by `apart` (radians), so they don't move like a mirror.
// - cape: its turn from his shoulders, and its bend (skew, degrees): the cloth's wave.
// - blink: every `every` seconds his eyes close for `closed` seconds, squashed to `squash` of their
//   height.
export const KNIGHT_IDLE = {
  seconds: 2.6,
  bob: 8,
  chest: { turn: 0.6, lag: 0.25 },
  head: { turn: 1.4, lag: 0.6 },
  hair: { turn: 1.6, lag: 1.1 },
  shield: { turn: 0.8, lag: 0.9 },
  arms: { upper: { turn: 1.8, lag: 0.6 }, fore: { turn: 2.4, lag: 1 }, hand: { turn: 3.2, lag: 1.4 }, apart: 0.5 },
  cape: { turn: 1, skew: 2.5, lag: 1.3 },
  blink: { every: 3.4, closed: 0.13, squash: 0.12 },
};

const RAD = Math.PI / 180;

// 2D transforms: [a, b, c, d, e, f] take (x, y) to (a x + c y + e, b x + d y + f), as a canvas's.
export const IDENTITY = [1, 0, 0, 1, 0, 0];
export function multiply(m, n) {
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const translate = (x, y) => [1, 0, 0, 1, x, y];
const rotate = (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, 0, 0]; };
const scale = (sx, sy = sx) => [sx, 0, 0, sy, 0, 0];
const skewX = (deg) => [1, 0, Math.tan(deg * RAD), 1, 0, 0];
// The transform that undoes m.
export function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}
// A stretch by s along the direction (ux, uy) (a unit vector), nothing across it.
const stretch = (ux, uy, s) => [1 + (s - 1) * ux * ux, (s - 1) * ux * uy, (s - 1) * ux * uy, 1 + (s - 1) * uy * uy, 0, 0];

// A bone's own move about its pivot: moved by (dx, dy), turned, bent (skewed), sized.
function about([px, py], { dx = 0, dy = 0, turn = 0, skew = 0 } = {}) {
  let m = translate(px + dx, py + dy);
  if (turn) m = multiply(m, rotate(turn));
  if (skew) m = multiply(m, skewX(skew));
  return multiply(m, translate(-px, -py));
}

const KEYS = ['dx', 'dy', 'turn', 'skew'];

// A pose by its name, or a pose itself (bone -> move).
const poseOf = (pose) => (typeof pose === 'string' ? KNIGHT_POSES[pose] : pose) ?? {};

// Between two poses: each bone's move, `mix` of the way from pose a to pose b (0: a, 1: b), eased so
// it starts and ends gently.
// A pose's `idle` (how strong his idle is in it, 1 if not said) is blended too.
export function blendPoses(a, b, mix) {
  const pa = poseOf(a), pb = poseOf(b);
  const k = mix <= 0 ? 0 : mix >= 1 ? 1 : mix * mix * (3 - 2 * mix);
  const out = { idle: (pa.idle ?? 1) * (1 - k) + (pb.idle ?? 1) * k };
  for (const bone of bonesOf(pa, pb)) {
    out[bone] = {};
    for (const key of KEYS) out[bone][key] = (pa[bone]?.[key] ?? 0) * (1 - k) + (pb[bone]?.[key] ?? 0) * k;
  }
  return out;
}

// The bones two poses move (not their `idle`).
const bonesOf = (...poses) => new Set(poses.flatMap((p) => Object.keys(p)).filter((k) => k !== 'idle'));

// Two moves of one bone added together (the second times `k`).
function add(m = {}, n = {}, k = 1) {
  const out = {};
  for (const key of KEYS) out[key] = (m[key] ?? 0) + (n[key] ?? 0) * k;
  return out;
}

// Each bone's own move: its pose's, and his idle's at time t (seconds) on top; t null: no idle.
export function knightMoves(t, pose = 'stand') {
  const posed = poseOf(pose);
  const idle = idleMoves(t);
  const out = {};
  for (const bone of bonesOf(posed, idle)) out[bone] = add(posed[bone], idle[bone], posed.idle ?? 1);
  return out;
}

// His idle's own moves at time t (seconds); null: none.
function idleMoves(t) {
  if (t === null || t === undefined) return {};
  const I = KNIGHT_IDLE, turn = (2 * Math.PI * t) / I.seconds;
  const wave = (lag) => Math.sin(turn - lag);
  const breath = (1 - Math.cos(turn)) / 2; // 0 at the start, 1 halfway: how far he has sunk
  const A = I.arms;
  return {
    hips: { dy: I.bob * breath },
    chest: { turn: I.chest.turn * wave(I.chest.lag) },
    head: { turn: I.head.turn * wave(I.head.lag) },
    hair: { turn: I.hair.turn * wave(I.hair.lag) },
    shield: { turn: I.shield.turn * wave(I.shield.lag) },
    cape: { turn: I.cape.turn * wave(I.cape.lag), skew: I.cape.skew * wave(I.cape.lag + 0.5) },
    // Hanging arms swing outwards and back: our left arm turns clockwise to go out, our right one
    // the other way.
    'arm-l': { turn: A.upper.turn * wave(A.upper.lag) },
    'forearm-l': { turn: A.fore.turn * wave(A.fore.lag) },
    'hand-l': { turn: A.hand.turn * wave(A.hand.lag) },
    'arm-r': { turn: -A.upper.turn * wave(A.upper.lag + A.apart) },
    'forearm-r': { turn: -A.fore.turn * wave(A.fore.lag + A.apart) },
    'hand-r': { turn: -A.hand.turn * wave(A.hand.lag + A.apart) },
  };
}

// How open his eyes are at time t: 1 open, down to blink.squash shut.
export function knightEyes(t) {
  if (t === null || t === undefined) return 1;
  const { every, closed, squash } = KNIGHT_IDLE.blink;
  const into = ((t % every) + every) % every;
  if (into >= closed) return 1;
  // Shut quickly and open again: a smooth dip.
  return 1 - (1 - squash) * Math.sin((Math.PI * into) / closed);
}

// Every bone's transform at time t, in a pose: its parent's, then its own move; a reaching bone (the
// thighs) turned from its pivot to point at its point on the bone it reaches, stretched only if that's
// further than it is long.
export function knightBones(t, pose = 'stand') {
  const moves = knightMoves(t, pose);
  const world = {};
  const place = (name) => {
    if (world[name]) return world[name];
    const bone = KNIGHT_BONES[name];
    const parent = bone.parent ? place(bone.parent) : IDENTITY;
    let own = about(bone.pivot, moves[name]);
    if (bone.reach) {
      // Where it must reach, in its parent's own frame (as if its parent hadn't moved).
      const target = apply(invert(parent), apply(place(bone.reach.bone), bone.reach.point));
      const [px, py] = bone.pivot, [rx, ry] = bone.reach.point;
      const rest = Math.hypot(rx - px, ry - py), now = Math.hypot(target[0] - px, target[1] - py);
      const ux = (rx - px) / rest, uy = (ry - py) / rest;
      const turnBy = (Math.atan2(target[1] - py, target[0] - px) - Math.atan2(ry - py, rx - px)) / RAD;
      own = multiply(translate(px, py), multiply(rotate(turnBy), multiply(stretch(ux, uy, Math.max(1, now / rest)), translate(-px, -py))));
    }
    return (world[name] = multiply(parent, own));
  };
  for (const name of Object.keys(KNIGHT_BONES)) place(name);
  return world;
}

// His pose at time t (seconds into his idle; null: no idle), in a pose (a name, or a blend of two:
// blendPoses): his parts in drawing order, each
// { part, x, y, m, shade }: its middle (px, from his feet's middle) and its transform's turning part
// (m: [a, b, c, d], to draw the picture about its middle); and his joints (the bones' pivots, where
// they are now), to check them.
export function knightPose(t = null, pose = 'stand') {
  const bones = knightBones(t, pose);
  const eyes = knightEyes(t);
  const parts = KNIGHT_PARTS.map((p) => {
    const w = bones[p.bone];
    const [x, y] = apply(w, [p.x, p.y]);
    let m = multiply([w[0], w[1], w[2], w[3], 0, 0], rotate(p.turn));
    m = multiply(m, scale(p.size, p.size * (p.eye ? eyes : 1)));
    return { part: p.part, x, y, m: m.slice(0, 4), shade: 1 };
  });
  const joints = Object.entries(KNIGHT_BONES).map(([name, b]) => {
    const [x, y] = apply(bones[name], b.pivot);
    return { bone: name, x, y };
  });
  return { parts, joints };
}
