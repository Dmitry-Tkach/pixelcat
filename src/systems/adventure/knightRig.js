// The practice knight's puppet (data/adventure/knight.js): where each of his parts goes at a moment
// of his idle. Plain code, no Phaser: the preview page (src/pages/knightPreview.js) and
// tools/knight-render.mjs draw what knightPose returns.
//
// How it works: his bones, poses and parts (data/adventure/knight.js) are moved by the puppet rig
// (puppetRig.js: bones as in Spine, thighs reaching from his knees to his hips, poses eased into one
// another); this file is his own idle, on top of the pose he's in.
//
// His idle follows what the owner's example taught (knight-idle-example.gif): the feet stay planted;
// the body sinks and rises with a breath; the other parts follow it a little later, each later than
// the one it hangs from (the head after the chest, the forearm after the arm, the hand after that,
// the cape last), so he looks alive, not stiff; the cape sways and bends like cloth.
import { KNIGHT_BONES, KNIGHT_PARTS, KNIGHT_POSES } from '../../data/adventure/knight.js';
import { blendPoses as blend, blinkAt, idleClock, puppetBones, puppetMoves, puppetPose } from './puppetRig.js';

export { apply, invert, multiply, IDENTITY } from './puppetRig.js';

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

const RIG = { bones: KNIGHT_BONES, parts: KNIGHT_PARTS };

// A pose by its name, or a pose itself.
const poseOf = (pose) => (typeof pose === 'string' ? KNIGHT_POSES[pose] : pose) ?? {};

// Between two of his poses (names or poses), `mix` of the way from a to b.
export const blendPoses = (a, b, mix) => blend(poseOf(a), poseOf(b), mix);

// Each bone's own move: its pose's, and his idle's at time t (seconds) on top; t null: no idle.
export const knightMoves = (t, pose = 'stand') => puppetMoves(poseOf(pose), idleMoves(t));

// His idle's own moves at time t (seconds); null: none.
function idleMoves(t) {
  if (t === null || t === undefined) return {};
  const I = KNIGHT_IDLE, A = I.arms;
  const { breath, wave } = idleClock(t, I.seconds);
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
export const knightEyes = (t) => blinkAt(t, KNIGHT_IDLE.blink);

// Every bone's transform at time t, in a pose.
export const knightBones = (t, pose = 'stand') => puppetBones(KNIGHT_BONES, knightMoves(t, pose));

// His pose at time t (seconds into his idle; null: no idle), in a pose (a name, or a blend of two:
// blendPoses): his parts in drawing order ({ part, picture, x, y, m }) and his joints (puppetPose).
export function knightPose(t = null, pose = 'stand') {
  return puppetPose(RIG, knightMoves(t, pose), { show: poseOf(pose).show, squash: { eye: knightEyes(t) } });
}
