// A cut-out puppet's bones, as in Spine (the owner's puppets: the practice knight, Rocco the Rat King):
// plain code, no Phaser. Each puppet keeps its own data (bones, parts, poses) and its own idle; this
// works out where its parts go. The preview pages and the render tools draw what puppetPose returns.
//
// - Bones: each turns about its pivot (px, from the middle between the puppet's feet on the ground, up
//   negative) and carries its children. A bone's place is a 2D transform (a matrix) made from its
//   parent's and its own move ({ dx, dy, turn, skew }: px, and degrees clockwise).
// - Reaching bones (a leg's thigh): carried by their parent (the shin, at the knee) and turned to point
//   at a point on another bone (the hip, on the hips), so legs always join the body however a pose
//   moves the hips and feet. A reaching bone never squashes (squashed, it showed seams): when the point
//   comes closer than it is long, its top slides up under what covers it; only when the point is
//   further does it stretch to reach it.
// - Parts: pictures on bones, at their rest places (their middle, turn and size; `flip`: mirrored, for
//   a piece drawn facing the other way), in drawing order.
//   A part can be shown as another picture (a pose's `show`: a hand that grips, a mouth that laughs),
//   drawn about the same middle.
// - Poses: each bone's move from the rest pose, how strong the idle is in it (`idle`), and which
//   pictures it shows. Between two poses each move is eased from the one to the other (blendPoses);
//   pictures change halfway.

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
export const rotate = (deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [c, s, -s, c, 0, 0]; };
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

// A bone's own move about its pivot: moved by (dx, dy), turned, bent (skewed).
function about([px, py], { dx = 0, dy = 0, turn = 0, skew = 0 } = {}) {
  let m = translate(px + dx, py + dy);
  if (turn) m = multiply(m, rotate(turn));
  if (skew) m = multiply(m, skewX(skew));
  return multiply(m, translate(-px, -py));
}

const KEYS = ['dx', 'dy', 'turn', 'skew'];
const NOT_BONES = new Set(['idle', 'show']);
// The bones some poses move (not their `idle` or `show`).
const bonesOf = (...poses) => new Set(poses.flatMap((p) => Object.keys(p)).filter((k) => !NOT_BONES.has(k)));

// Between two poses (a pose: bone -> move, with `idle` and `show`): each bone's move `mix` of the way
// from a to b (0: a, 1: b), eased so it starts and ends gently; the idle's strength blended too; the
// pictures shown are a's until halfway, then b's.
export function blendPoses(a = {}, b = {}, mix = 1) {
  const k = mix <= 0 ? 0 : mix >= 1 ? 1 : mix * mix * (3 - 2 * mix);
  const out = { idle: (a.idle ?? 1) * (1 - k) + (b.idle ?? 1) * k, show: (mix < 0.5 ? a.show : b.show) ?? {} };
  for (const bone of bonesOf(a, b)) {
    out[bone] = {};
    for (const key of KEYS) out[bone][key] = (a[bone]?.[key] ?? 0) * (1 - k) + (b[bone]?.[key] ?? 0) * k;
  }
  return out;
}

// Each bone's own move: its pose's, and the idle's on top (times the pose's idle strength).
export function puppetMoves(pose = {}, idle = {}) {
  const out = {};
  const k = pose.idle ?? 1;
  for (const bone of bonesOf(pose, idle)) {
    out[bone] = {};
    for (const key of KEYS) out[bone][key] = (pose[bone]?.[key] ?? 0) + (idle[bone]?.[key] ?? 0) * k;
  }
  return out;
}

// Every bone's transform, from its moves.
export function puppetBones(bones, moves) {
  const world = {};
  const place = (name) => {
    if (world[name]) return world[name];
    const bone = bones[name];
    if (!bone) throw new Error(`no bone ${name}`);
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
  for (const name of Object.keys(bones)) place(name);
  return world;
}

// The puppet drawn: its parts in drawing order, each { part, picture, x, y, m }: the picture shown,
// its middle (px, from the feet's middle) and its transform's turning part (m: [a, b, c, d], to draw
// the picture about its middle); and its joints (the bones' pivots, where they are now), to check them.
// `show`: pictures shown instead of parts' own (part -> picture). `squash`: parts squashed in height
// (part flag -> share: { eye: 0.3 } squashes every part marked eye: true, as a blink). The rig's
// `pictureSizes` (picture -> size, optional) gives a picture its own size, in place of the part's, for
// pictures drawn at another scale (a face sheet drawn bigger than the main one); its `pictureShifts`
// (picture -> [dx, dy], px, optional) moves a picture from the part's place, along the part's own
// turn (a mouth fitted so its tooth is where the head's was); its `picturePlaces` (picture -> { x, y,
// turn, size }, optional) shows a picture at a rest place of its own, on the part's bone (Rocco's
// drawn heads, each matched to where his head is).
export function puppetPose(rig, moves, { show = {}, squash = {} } = {}) {
  const bones = puppetBones(rig.bones, moves);
  const parts = rig.parts.map((part) => {
    let p = part;
    const w = bones[p.bone];
    const picture = show[p.part] ?? p.part;
    // (A picture with a place of its own is shown there, not at the part's.)
    const own = rig.picturePlaces?.[picture];
    if (own) p = { ...p, x: own.x, y: own.y, turn: own.turn, size: own.size };
    const [sx, sy0] = rig.pictureShifts?.[picture] ?? [0, 0];
    const [dx, dy] = apply(rotate(p.turn ?? 0), [sx, sy0]);
    const [x, y] = apply(w, [p.x + dx, p.y + dy]);
    let sy = 1;
    for (const [flag, k] of Object.entries(squash)) if (p[flag]) sy *= k;
    const size = rig.pictureSizes?.[picture] ?? p.size ?? 1;
    let m = multiply([w[0], w[1], w[2], w[3], 0, 0], rotate(p.turn ?? 0));
    m = multiply(m, scale(size * (p.flip ? -1 : 1), size * sy));
    return { part: p.part, picture, x, y, m: m.slice(0, 4) };
  });
  const joints = Object.entries(rig.bones).map(([name, b]) => {
    const [x, y] = apply(bones[name], b.pivot);
    return { bone: name, x, y };
  });
  return { parts, joints, bones };
}

// A smooth breath and waves for an idle, at time t of a loop `seconds` long: breath (0 at the start,
// 1 halfway: how far the body has sunk) and wave(lag) (a sine, `lag` radians late).
export function idleClock(t, seconds) {
  const turn = (2 * Math.PI * t) / seconds;
  return { breath: (1 - Math.cos(turn)) / 2, wave: (lag) => Math.sin(turn - lag) };
}

// How open the eyes are at time t with a blink every `every` seconds lasting `closed` seconds: 1 open,
// down to `squash` shut, in a smooth dip.
export function blinkAt(t, { every, closed, squash }) {
  if (t === null || t === undefined) return 1;
  const into = ((t % every) + every) % every;
  if (into >= closed) return 1;
  return 1 - (1 - squash) * Math.sin((Math.PI * into) / closed);
}
