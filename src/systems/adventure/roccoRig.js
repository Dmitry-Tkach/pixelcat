// Rocco the Rat King's puppet (data/adventure/rocco.js): where each of his parts goes at a moment of
// his idle, in a pose, with a face. Plain code, no Phaser: the preview page (src/pages/roccoRigPreview.js)
// and tools/puppet-render.mjs draw what roccoPose returns. His bones, poses and parts are moved by the
// puppet rig (puppetRig.js); this file is his own idle and face, on top of the pose he's in.
//
// His idle follows what the owner's example taught (knight-idle-example.gif) and what the knight
// practised: his boots stay planted; his body sinks and rises with a breath; the other parts follow a
// little later, each later than the one it hangs from (his head after his chest, his hat after his
// head, his forearm after his arm, his hand after that, his tail last), so he looks alive, not stiff.
// A sly villain's breath: slower than the knight's, with a smug sway of his head.
import { ROCCO_BONES, ROCCO_FACES, ROCCO_PARTS, ROCCO_PICTURES, ROCCO_PICTURE_SIZES, ROCCO_POSES } from '../../data/adventure/rocco.js';
import { blendPoses as blend, blinkAt, idleClock, puppetBones, puppetMoves, puppetPose } from './puppetRig.js';

// His idle. seconds: one breath. Each part's move: how far (px, or degrees, clockwise), and how late
// after the breath (lag, radians).
// - bob: how far his body sinks (px; about 1% of his height).
// - chest, head, hat, medallion: a small turn each (his head sways more: smug).
// - arms: each sleeve, forearm and hand swings a little more and later than the one above; the two
//   arms out of step by `apart` (radians).
// - tail: it lies on the ground, so it only stirs a little, late.
// - blink: every `every` seconds his eyes shut (the face sheet's shut eyes) for `closed` seconds.
export const ROCCO_IDLE = {
  seconds: 3,
  bob: 8,
  chest: { turn: 0.7, lag: 0.25 },
  head: { turn: 2.2, lag: 0.7 },
  hat: { turn: 1.4, lag: 1.2 },
  medallion: { turn: 3, lag: 1.1 },
  arms: { upper: { turn: 1.6, lag: 0.6 }, fore: { turn: 2.2, lag: 1 }, hand: { turn: 3, lag: 1.4 }, apart: 0.6 },
  tail: { turn: 1.2, lag: 1.9 },
  blink: { every: 3.7, closed: 0.14 },
};

const RIG = { bones: ROCCO_BONES, parts: ROCCO_PARTS, pictureSizes: ROCCO_PICTURE_SIZES };

// A pose by its name, or a pose itself.
const poseOf = (pose) => (typeof pose === 'string' ? ROCCO_POSES[pose] : pose) ?? {};

// Between two of his poses (names or poses), `mix` of the way from a to b.
export const blendRoccoPoses = (a, b, mix) => blend(poseOf(a), poseOf(b), mix);

// His idle's own moves at time t (seconds); null: none.
function idleMoves(t) {
  if (t === null || t === undefined) return {};
  const I = ROCCO_IDLE, A = I.arms;
  const { breath, wave } = idleClock(t, I.seconds);
  return {
    hips: { dy: I.bob * breath },
    chest: { turn: I.chest.turn * wave(I.chest.lag) },
    head: { turn: I.head.turn * wave(I.head.lag) },
    hat: { turn: I.hat.turn * wave(I.hat.lag) },
    medallion: { turn: I.medallion.turn * wave(I.medallion.lag) },
    // Hanging arms swing outwards and back: our left arm turns clockwise to go out, our right one
    // the other way.
    'arm-l': { turn: A.upper.turn * wave(A.upper.lag) },
    'forearm-l': { turn: A.fore.turn * wave(A.fore.lag) },
    'hand-l': { turn: A.hand.turn * wave(A.hand.lag) },
    'arm-r': { turn: -A.upper.turn * wave(A.upper.lag + A.apart) },
    'forearm-r': { turn: -A.fore.turn * wave(A.fore.lag + A.apart) },
    'hand-r': { turn: -A.hand.turn * wave(A.hand.lag + A.apart) },
    tail: { turn: I.tail.turn * wave(I.tail.lag) },
  };
}

// Each bone's own move: its pose's, and his idle's at time t (seconds) on top; t null: no idle.
export const roccoMoves = (t, pose = 'stand') => puppetMoves(poseOf(pose), idleMoves(t));

// Every bone's transform at time t, in a pose.
export const roccoBones = (t, pose = 'stand') => puppetBones(ROCCO_BONES, roccoMoves(t, pose));

// Whether his eyes are shut at time t (blinking).
export const roccoBlinks = (t) => blinkAt(t, { ...ROCCO_IDLE.blink, squash: 0 }) < 0.5;

// The pictures his face shows (ROCCO_FACES: a look's eyes, brows and mouth), his eyes shut if he
// blinks. A look with no brows (his sly eyes have theirs drawn on) shows NONE on its brow parts; so
// does a blink of those eyes, which would otherwise lose their brows.
export const NONE = '';
export function roccoFace(look = 'sly', blinking = false) {
  const f = ROCCO_FACES[look] ?? ROCCO_FACES.sly;
  const eyes = blinking ? 'shut' : f.eyes;
  const brows = f.brows ?? (blinking ? 'cross' : null);
  return {
    'eye-l': `eye-${eyes}-l`, 'eye-r': `eye-${eyes}-r`,
    'brow-l': brows ? `brow-${brows}-l` : NONE, 'brow-r': brows ? `brow-${brows}-r` : NONE,
    mouth: `mouth-${f.mouth}`,
  };
}

// His pose at time t (seconds into his idle; null: no idle), in a pose (a name, or a blend of two:
// blendRoccoPoses), with a face (a look in ROCCO_FACES, his hat lifted with it): his parts in drawing order ({ part, picture,
// x, y, m }; parts showing NONE left out) and his joints (puppetPose).
export function roccoPose(t = null, pose = 'stand', look = 'sly') {
  const show = { ...ROCCO_PICTURES, ...(poseOf(pose).show ?? {}), ...roccoFace(look, roccoBlinks(t)) };
  const moves = roccoMoves(t, pose);
  // His hat lifts with his face (ROCCO_FACES hatLift).
  const lift = (ROCCO_FACES[look] ?? ROCCO_FACES.sly).hatLift ?? 0;
  if (lift) moves.hat = { ...(moves.hat ?? {}), dy: (moves.hat?.dy ?? 0) - lift };
  const drawn = puppetPose(RIG, moves, { show });
  return { ...drawn, parts: drawn.parts.filter((p) => p.picture !== NONE) };
}
