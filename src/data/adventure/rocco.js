// Rocco the Rat King, the story's villain (docs/adventure-story.md), as a cut-out puppet built by the
// puppet rules (prompts/story/puppet). His second, simpler puppet (the owner's choice, 2026-12-03): a
// short jacket, a round belly with a belt and a money bag, short legs. His parts are the owner's sheets
// (images/sprites/rocco: simple-parts.png, with faces from face-parts.png and hands from
// arm-parts.png), cut by tools/cut-rocco-rig.mjs into ROCCO_PATH; systems/adventure/roccoRig.js moves
// him; rocco-rig-preview.html shows him (in development).
//
// He faces right, three-quarters. "-l" and "-r" are his parts on our left and our right as we look at
// him: on our left his far side, on our right his near side.
import { ROCCO_HEAD_FRAMES } from './roccoHeads.js';

export const ROCCO_PATH = 'assets/adventure/story/rocco-rig';

// The sizes of the pictures drawn on other sheets, at other scales: the face sheet's eyes, brows and
// mouths; the arm sheet's hands.
const SIZE = { eye: 0.7, brow: 0.7, hand: 0.48 };

// His bones: each turns about its pivot (px, from the middle between his boots on the ground, up
// negative) and carries its children. Measured on the simple sheet's assembled Rocco.
// - his belly (hips) is his body's root; his jacket (chest) sits on it, his head on that;
// - his boots stand on the ground; each leg rides on its boot (from the ankle) and reaches up to its
//   hip under his belly, so his legs join his body however it moves;
// - his arms hang from his shoulders (his sleeves are drawn on his jacket): the glove swings from the
//   shoulder, and a little more from the elbow;
// - his tail lies behind him on the ground, turning a little from where it leaves his body.
export const ROCCO_BONES = {
  hips: { parent: null, pivot: [-20, -180] },
  chest: { parent: 'hips', pivot: [-25, -400] },
  head: { parent: 'chest', pivot: [20, -640] },
  hat: { parent: 'head', pivot: [10, -830] },
  'arm-l': { parent: 'chest', pivot: [-180, -590] },
  'forearm-l': { parent: 'arm-l', pivot: [-232, -492] },
  'arm-r': { parent: 'chest', pivot: [150, -590] },
  'forearm-r': { parent: 'arm-r', pivot: [178, -478] },
  'boot-l': { parent: null, pivot: [-95, 0] },
  'boot-r': { parent: null, pivot: [100, 0] },
  'leg-l': { parent: 'boot-l', pivot: [-72, -150], reach: { bone: 'hips', point: [-72, -300] } },
  'leg-r': { parent: 'boot-r', pivot: [86, -150], reach: { bone: 'hips', point: [86, -300] } },
  tail: { parent: null, pivot: [-200, -255] },
};

// His parts in drawing order (the first drawn behind), each on a bone, at its rest place: its middle
// (px, from his feet's middle), its turn (degrees, clockwise) and size (a share of its drawn size).
// The big parts' places are where tools/cut-rocco-rig.mjs matched them on the assembled Rocco; his
// arms, legs, tail and chain are cut from the assembled Rocco itself, at their places there (the
// tool's fromAssembled); his face is set by eye (tools/puppet-render.mjs rocco, PUPPET_OVERLAY=1).
// His head's place, and where its gold tooth is on him (the head picture's tooth, from
// tools/cut-rocco-rig.mjs's headTooth, turned and sized with the head): each mouth is fitted to it.
const HEAD = { x: 15, y: -735, turn: -1, size: 1 };
export const ROCCO_HEAD_TOOTH = { x: 64.5, y: 67.5, w: 31, h: 16 };
const TOOTH = (() => {
  const t = (HEAD.turn * Math.PI) / 180, { x, y } = ROCCO_HEAD_TOOTH;
  return { x: HEAD.x + HEAD.size * (x * Math.cos(t) - y * Math.sin(t)), y: HEAD.y + HEAD.size * (x * Math.sin(t) + y * Math.cos(t)) };
})();

export const ROCCO_PARTS = [
  // His tail, behind him (cut from the assembled Rocco, as his arms, legs and chain are).
  { part: 'tail-drawn', bone: 'tail', x: -257, y: -142, turn: 0, size: 1 },
  // His boots, and his legs' fur above them, its top under his belly.
  { part: 'boot-l', bone: 'boot-l', x: -113, y: -78, turn: 6, size: 1 },
  { part: 'boot-r', bone: 'boot-r', x: 101, y: -81, turn: -1, size: 1.03 },
  { part: 'thigh-l', bone: 'leg-l', x: -79, y: -180, turn: 0, size: 1 },
  { part: 'thigh-r', bone: 'leg-r', x: 89, y: -172, turn: 0, size: 1 },
  // His belly, with its belt and money bag.
  { part: 'belly-drawn', bone: 'hips', x: -45, y: -304, turn: 0, size: 1 },
  // His head (its far ear behind it), his face on it, his hat on top.
  // His neck's fur behind his puppet head (only with it), reaching up under his chin: no gap there.
  { part: 'neck-back', bone: 'chest', x: -1, y: -636, turn: 0, size: 1 },
  { part: 'ear-far', bone: 'head', x: 40, y: -840, turn: 0, size: 0.9 },
  { part: 'head', bone: 'head', ...HEAD },
  { part: 'eye-l', bone: 'head', x: 45, y: -768, turn: 0, size: 0.85, eye: true },
  { part: 'eye-r', bone: 'head', x: 102, y: -765, turn: 0, size: 0.7, eye: true },
  { part: 'brow-l', bone: 'head', x: 45, y: -790, turn: 8, size: 1 },
  { part: 'brow-r', bone: 'head', x: 102, y: -785, turn: -6, size: 1 },
  // His hat: his drawn heads' (data/adventure/roccoHeads.js hat-drawn), at its place on them, so it
  // doesn't change as he starts or stops a feeling (the owner, 2026-12-03).
  { part: 'hat', bone: 'hat', ...ROCCO_HEAD_FRAMES['hat-drawn'] },
  // His drawn head, for his feelings (data/adventure/roccoHeads.js): shown in place of all of the above.
  // His neck's fur behind his drawn head (only with it): fills any gap between its neck and his collar.
  { part: 'neck-solid', bone: 'chest', x: -1, y: -636, turn: 0, size: 1 },
  { part: 'head-drawn', bone: 'head', ...HEAD },
  // His upper body in one piece, as drawn: jacket and sleeves, collar (in front of his neck), strap,
  // chain and medallion.
  // His neck's fur inside his collar (only with his puppet head: a drawn head brings its own).
  { part: 'neck', bone: 'chest', x: -1, y: -619, turn: 0, size: 1 },
  { part: 'upper-body', bone: 'chest', x: -31, y: -522, turn: 0, size: 1 },
  // His mouth (or his smirk and the head's tooth), over his collar: an open mouth reaches below his
  // chin.
  { part: 'tooth', bone: 'head', x: HEAD.x, y: HEAD.y, turn: HEAD.turn, size: HEAD.size },
  { part: 'mouth', bone: 'head', x: TOOTH.x, y: TOOTH.y, turn: HEAD.turn, size: 1 },
  // His gloves (gold cuff, glove and fist), hanging beside his belly.
  { part: 'glove-l', bone: 'forearm-l', x: -226, y: -404, turn: 0, size: 1 },
  { part: 'glove-r', bone: 'forearm-r', x: 204, y: -400, turn: 0, size: 1 },
];

// His faces: which eyes, brows and mouth each shows (pictures by name), and how far his hat lifts
// (hatLift, px: up as his brows go up, and so the face sheet's bigger eyes and brows show under its
// brim). His own sly look is the simple sheet's: its eyes have their brows drawn on, so it shows no
// brow pieces (brows: null). Its smirk (smug) has no tooth: the head's own is shown with it.
export const ROCCO_FACES = {
  sly: { eyes: 'sly', brows: null, mouth: 'smug', hatLift: 0 },
  angry: { eyes: 'angry', brows: 'angry', mouth: 'snarl', hatLift: 10 },
  surprised: { eyes: 'surprised', brows: 'surprised', mouth: 'oh', hatLift: 28 },
  laugh: { eyes: 'happy', brows: 'happy', mouth: 'laugh', hatLift: 18 },
  scheming: { eyes: 'scheming', brows: 'scheming', mouth: 'smug', hatLift: 14 },
  worried: { eyes: 'surprised', brows: 'worried', mouth: 'worried', hatLift: 22 },
};

// The pictures drawn at other scales, at their own sizes (shown on the same parts as the simple
// sheet's): the face sheet's eyes, brows and mouths (its far eyes drawn smaller already), the arm
// sheet's hands.
export const ROCCO_PICTURE_SIZES = {};
const EYES = ['angry', 'surprised', 'shut', 'happy', 'scheming'];
const BROWS = ['angry', 'surprised', 'happy', 'scheming', 'cross', 'raised', 'worried'];
for (const side of ['l', 'r']) {
  for (const look of EYES) ROCCO_PICTURE_SIZES[`eye-${look}-${side}`] = SIZE.eye;
  for (const look of BROWS) ROCCO_PICTURE_SIZES[`brow-${look}-${side}`] = SIZE.brow;
  for (const hand of ['grip', 'open', 'point', 'fist-big']) ROCCO_PICTURE_SIZES[`hand-${hand}-${side}`] = SIZE.hand;
}

// His mouths, fitted to his head's tooth (the owner, 2026-12-03: no second tooth, the mouth not up at
// his nose, and not hanging under his jaw): as on the face sheet's own head, each mouth lies along
// his muzzle, its gold tooth hanging under it where the head's tooth was. All at one size, the face
// sheet's (as its eyes). Their teeth's middles from the picture's middle (px, as drawn;
// tools/cut-rocco-rig.mjs's mouthTeeth). His smirk has no tooth (the head's own is shown with it):
// its own place.
const MOUTH_SIZE = 0.8;
export const ROCCO_MOUTH_TEETH = {
  'mouth-talk': { x: 35, y: 4.5 }, 'mouth-talk-wide': { x: 36, y: -20 }, 'mouth-laugh': { x: 37.5, y: -18 },
  'mouth-snarl': { x: 43, y: 10 }, 'mouth-oh': { x: -2.5, y: 28 }, 'mouth-worried': { x: 48.5, y: 8 },
};
// Mouths moved down from there (px): the "oh" is drawn above its tooth, so it would touch his nose.
const MOUTH_DOWN = { 'mouth-oh': 16 };
const SMIRK = { x: 105, y: -688, size: 0.6 };
export const ROCCO_PICTURE_SHIFTS = { 'mouth-smug': [SMIRK.x - TOOTH.x, SMIRK.y - TOOTH.y] };
ROCCO_PICTURE_SIZES['mouth-smug'] = SMIRK.size;
for (const [mouth, t] of Object.entries(ROCCO_MOUTH_TEETH)) {
  ROCCO_PICTURE_SIZES[mouth] = MOUTH_SIZE;
  ROCCO_PICTURE_SHIFTS[mouth] = [-t.x * MOUTH_SIZE, -t.y * MOUTH_SIZE + (MOUTH_DOWN[mouth] ?? 0)];
}

// His hands for poses: the arm sheet's grip (round a cane or chain), open, point, fist.
export const ROCCO_HANDS = ['fist', 'grip', 'open', 'point'];

// His poses: how each bone is moved from his rest pose (dx, dy: px; turn, skew: degrees, clockwise),
// how strong his idle is in it (idle), and the pictures it shows (show: part -> picture).
// - stand: his rest pose, as the assembled Rocco stands, fists by his belly.
export const ROCCO_POSES = {
  stand: {},
};

// The pictures his parts show by default (none other than their own yet: his hands for poses, from
// the arm sheet, will be shown on his gloves).
export const ROCCO_PICTURES = {};
