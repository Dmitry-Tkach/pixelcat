// Rocco the Rat King, the story's villain (docs/adventure-story.md), as a cut-out puppet built by the
// puppet rules (prompts/story/puppet). His second, simpler puppet (the owner's choice, 2026-12-03): a
// short jacket, a round belly with a belt and a money bag, short legs. His parts are the owner's sheets
// (images/sprites/rocco: simple-parts.png, with faces from face-parts.png and hands from
// arm-parts.png), cut by tools/cut-rocco-rig.mjs into ROCCO_PATH; systems/adventure/roccoRig.js moves
// him; rocco-rig-preview.html shows him (in development).
//
// He faces right, three-quarters. "-l" and "-r" are his parts on our left and our right as we look at
// him: on our left his far side, on our right his near side.
export const ROCCO_PATH = 'assets/adventure/story/rocco-rig';

// The sizes of the pictures drawn on other sheets, at other scales: the face sheet's eyes, brows and
// mouths; the arm sheet's hands.
const SIZE = { eye: 0.7, brow: 0.7, mouth: 0.5, hand: 0.48 };

// His bones: each turns about its pivot (px, from the middle between his boots on the ground, up
// negative) and carries its children. Measured on the simple sheet's assembled Rocco.
// - his belly (hips) is his body's root; his jacket (chest) sits on it, his head on that;
// - his boots stand on the ground; each leg rides on its boot (from the ankle) and reaches up to its
//   hip under his belly, so his legs join his body however it moves;
// - his arms hang from his shoulders: the puffy upper sleeve, the lower sleeve from the elbow (with its
//   gold cuff), the gloved hand from the wrist;
// - his tail lies behind him on the ground, turning a little from where it leaves his body.
export const ROCCO_BONES = {
  hips: { parent: null, pivot: [-20, -180] },
  chest: { parent: 'hips', pivot: [-25, -400] },
  head: { parent: 'chest', pivot: [20, -640] },
  hat: { parent: 'head', pivot: [10, -830] },
  medallion: { parent: 'chest', pivot: [0, -625] },
  'arm-l': { parent: 'chest', pivot: [-180, -590] },
  'forearm-l': { parent: 'arm-l', pivot: [-222, -530] },
  'hand-l': { parent: 'forearm-l', pivot: [-232, -470] },
  'arm-r': { parent: 'chest', pivot: [160, -590] },
  'forearm-r': { parent: 'arm-r', pivot: [185, -525] },
  'hand-r': { parent: 'forearm-r', pivot: [205, -470] },
  'boot-l': { parent: null, pivot: [-95, 0] },
  'boot-r': { parent: null, pivot: [100, 0] },
  'leg-l': { parent: 'boot-l', pivot: [-72, -150], reach: { bone: 'hips', point: [-72, -300] } },
  'leg-r': { parent: 'boot-r', pivot: [86, -150], reach: { bone: 'hips', point: [86, -300] } },
  tail: { parent: null, pivot: [-185, -235] },
};

// His parts in drawing order (the first drawn behind), each on a bone, at its rest place: its middle
// (px, from his feet's middle), its turn (degrees, clockwise) and size (a share of its drawn size).
// The big parts' places are where tools/cut-rocco-rig.mjs matched them on the assembled Rocco; his
// arms, legs and face are set by eye on him (tools/puppet-render.mjs rocco, PUPPET_OVERLAY=1).
export const ROCCO_PARTS = [
  // His tail, behind him.
  { part: 'tail', bone: 'tail', x: -150, y: -150, turn: 0, size: 0.88 },
  // His boots, and his legs over their open tops, the legs' tops under his belly.
  { part: 'boot-l', bone: 'boot-l', x: -113, y: -78, turn: 6, size: 1 },
  { part: 'boot-r', bone: 'boot-r', x: 101, y: -81, turn: -1, size: 1.03 },
  { part: 'leg-l', bone: 'leg-l', x: -72, y: -232, turn: 0, size: 1 },
  { part: 'leg-r', bone: 'leg-r', x: 86, y: -235, turn: 0, size: 1 },
  // His belly, with its belt and money bag.
  { part: 'belly', bone: 'hips', x: -40, y: -290, turn: 3, size: 1 },
  // His puffy upper sleeves, their tops under his jacket's shoulders.
  { part: 'arm-l', bone: 'arm-l', x: -222, y: -532, turn: 20, size: 1 },
  { part: 'arm-r', bone: 'arm-r', x: 182, y: -518, turn: -15, size: 1 },
  // His head (its far ear behind it), his face on it, his hat on top.
  { part: 'ear-far', bone: 'head', x: 40, y: -840, turn: 0, size: 0.9 },
  { part: 'head', bone: 'head', x: 15, y: -735, turn: -1, size: 1 },
  { part: 'eye-l', bone: 'head', x: 45, y: -768, turn: 0, size: 0.85, eye: true },
  { part: 'eye-r', bone: 'head', x: 102, y: -765, turn: 0, size: 0.7, eye: true },
  { part: 'brow-l', bone: 'head', x: 45, y: -790, turn: 8, size: 1 },
  { part: 'brow-r', bone: 'head', x: 102, y: -785, turn: -6, size: 1 },
  { part: 'mouth', bone: 'head', x: 105, y: -688, turn: 0, size: 0.6 },
  { part: 'hat', bone: 'hat', x: 12, y: -869, turn: 3, size: 0.97 },
  // His jacket (its collar in front of his neck), his medallion on it.
  { part: 'chest', bone: 'chest', x: -30, y: -519, turn: 1, size: 1.03 },
  { part: 'medallion', bone: 'medallion', x: 53, y: -575, turn: -5, size: 0.9 },
  // His lower sleeves (their tops inside the upper sleeves' open ends) and gloved hands, hanging
  // beside his belly.
  { part: 'forearm-l', bone: 'forearm-l', x: -215, y: -529, turn: 20, size: 1 },
  { part: 'hand-l', bone: 'hand-l', x: -230, y: -400, turn: 8, size: 1 },
  { part: 'forearm-r', bone: 'forearm-r', x: 182, y: -527, turn: -15, size: 1 },
  { part: 'hand-r', bone: 'hand-r', x: 215, y: -405, turn: -6, size: 1 },
];

// His faces: which eyes, brows and mouth each shows (pictures by name), and how far his hat lifts
// (hatLift, px: up as his brows go up, and so the face sheet's bigger eyes and brows show under its
// brim). His own sly look is the simple sheet's: its eyes have their brows drawn on, so it shows no
// brow pieces (brows: null).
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
for (const mouth of ['talk', 'talk-wide', 'laugh', 'snarl', 'oh', 'worried']) ROCCO_PICTURE_SIZES[`mouth-${mouth}`] = SIZE.mouth;

// His hands: fist (the simple sheet's), and the arm sheet's grip (round a cane or chain), open, point.
export const ROCCO_HANDS = ['fist', 'grip', 'open', 'point'];

// His poses: how each bone is moved from his rest pose (dx, dy: px; turn, skew: degrees, clockwise),
// how strong his idle is in it (idle), and the pictures it shows (show: part -> picture).
// - stand: his rest pose, as the assembled Rocco stands, fists by his belly.
export const ROCCO_POSES = {
  stand: {},
};

// The pictures his parts show by default: his fists.
export const ROCCO_PICTURES = { 'hand-l': 'hand-fist-l', 'hand-r': 'hand-fist-r' };
