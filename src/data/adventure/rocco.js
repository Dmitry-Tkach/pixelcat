// Rocco the Rat King, the story's villain (docs/adventure-story.md), as a cut-out puppet built by the
// puppet rules (prompts/story/puppet), the way the practice knight was. His parts are the owner's three
// sheets (images/sprites/rocco: cutted-parts.png, face-parts.png, arm-parts.png), cut by
// tools/cut-rocco-rig.mjs into ROCCO_PATH; systems/adventure/roccoRig.js moves him;
// rocco-rig-preview.html shows him (in development).
//
// He faces right, three-quarters, as the sheets draw him. "-l" and "-r" are his parts on our left and
// our right as we look at him: on our left his far side (his far arm drawn darker), on our right his
// near side.
export const ROCCO_PATH = 'assets/adventure/story/rocco-rig';

// The size of his parts. The main sheet's parts are a little bigger than the Rocco it assembles from
// them (by its head, chest, hat and coat): they're shown at MAIN, so his places can be the assembled
// Rocco's. The extra sheets were drawn bigger again (as the knight's face was): their pieces are made
// the size the assembled Rocco's arms, hands and face show (never bigger than drawn).
const MAIN = 0.93;
const SIZE = { leg: 0.9, sleeve: 0.42, forearm: 0.52, hand: 0.36, eye: 0.62, brow: 0.62, mouth: 0.5 };

// His bones: each turns about its pivot (px, from the middle between his boots on the ground, up
// negative) and carries its children. Measured on the main sheet's assembled Rocco.
// - his boots stand on the ground, each moving about its sole's middle; his shins ride on them (from
//   the ankle), his thighs on his shins (from the knee), each thigh reaching up to its hip on his hips,
//   so his legs join his body however his hips and feet move;
// - his arms hang from his shoulders under his shoulder cape: the sleeve, the forearm from the elbow
//   inside the sleeve, the hand from the wrist inside the cuff;
// - his coat's two layers hang from his waist, his medallion from its chain round his neck;
// - his tail lies behind him on the ground (so it doesn't sink as he breathes), in three pieces, each
//   turning from the one before: out to our left from behind his far leg, down, and back along the
//   ground behind his far boot.
export const ROCCO_BONES = {
  hips: { parent: null, pivot: [15, -330] },
  chest: { parent: 'hips', pivot: [15, -420] },
  head: { parent: 'chest', pivot: [45, -680] },
  hat: { parent: 'head', pivot: [40, -820] },
  medallion: { parent: 'chest', pivot: [95, -640] },
  coat: { parent: 'hips', pivot: [10, -470] },
  'coat-back': { parent: 'hips', pivot: [0, -470] },
  'arm-l': { parent: 'chest', pivot: [-108, -560] },
  'forearm-l': { parent: 'arm-l', pivot: [-128, -470] },
  'hand-l': { parent: 'forearm-l', pivot: [-145, -352] },
  'arm-r': { parent: 'chest', pivot: [134, -560] },
  'forearm-r': { parent: 'arm-r', pivot: [152, -468] },
  'hand-r': { parent: 'forearm-r', pivot: [168, -350] },
  'boot-l': { parent: null, pivot: [-80, 0] },
  'boot-r': { parent: null, pivot: [45, 0] },
  'shin-l': { parent: 'boot-l', pivot: [-84, -120] },
  'shin-r': { parent: 'boot-r', pivot: [42, -120] },
  'thigh-l': { parent: 'shin-l', pivot: [-80, -185], reach: { bone: 'hips', point: [-74, -310] } },
  'thigh-r': { parent: 'shin-r', pivot: [43, -185], reach: { bone: 'hips', point: [44, -310] } },
  'tail-1': { parent: null, pivot: [-105, -150] },
  'tail-2': { parent: 'tail-1', pivot: [-250, -100] },
  'tail-3': { parent: 'tail-2', pivot: [-198, -38] },
};

// His parts in drawing order (the first drawn behind), each on a bone, at its rest place: its middle
// (px, from his feet's middle), its turn (degrees, clockwise) and size (a share of its drawn size).
// The main parts' places are the assembled Rocco's (tools/cut-rocco-rig.mjs matched them where it
// could see them; the rest, and the extra sheets' pieces, are set by eye on him: tools/puppet-render.mjs
// rocco, PUPPET_OVERLAY=1).
export const ROCCO_PARTS = [
  // His coat's back layer, its dark inside showing behind his legs.
  { part: 'coat-back', bone: 'coat-back', x: 10, y: -340, turn: 0, size: 1 },
  // His thighs and belly (a soft oval of fur over their tops), behind his coat's front: they show
  // through its opening (its lining made see-through) and under its hem.
  { part: 'thigh-l', bone: 'thigh-l', x: -78, y: -232, turn: 0, size: SIZE.leg },
  { part: 'thigh-r', bone: 'thigh-r', x: 44, y: -232, turn: 0, size: SIZE.leg },
  { part: 'hips', bone: 'hips', x: 25, y: -330, turn: 0, size: MAIN },
  { part: 'coat-front', bone: 'coat', x: 40, y: -335, turn: 0, size: 1 },
  // His tail, lying behind him, its end behind his far shin.
  { part: 'tail-3', bone: 'tail-3', x: -156, y: -42, turn: 180, size: MAIN, flip: true },
  { part: 'tail-2', bone: 'tail-2', x: -222, y: -64, turn: 50, size: MAIN },
  { part: 'tail-1', bone: 'tail-1', x: -168, y: -124, turn: -8, size: MAIN },
  // His shins and boots, in front of his coat's hem.
  { part: 'shin-l', bone: 'shin-l', x: -82, y: -148, turn: 0, size: SIZE.leg },
  { part: 'shin-r', bone: 'shin-r', x: 42, y: -148, turn: 0, size: SIZE.leg },
  { part: 'boot-l', bone: 'boot-l', x: -65, y: -62, turn: 0, size: 1 },
  { part: 'boot-r', bone: 'boot-r', x: 79, y: -62, turn: 0, size: 1 },
  // His arms (the pieces drawn slanting: turned to hang down), their tops under his shoulder cape.
  { part: 'sleeve-l', bone: 'arm-l', x: -98, y: -522, turn: -32, size: SIZE.sleeve },
  { part: 'forearm-l', bone: 'forearm-l', x: -138, y: -418, turn: -22, size: SIZE.forearm },
  { part: 'hand-l', bone: 'hand-l', x: -150, y: -310, turn: 0, size: SIZE.hand },
  { part: 'sleeve-r', bone: 'arm-r', x: 126, y: -525, turn: -32, size: SIZE.sleeve },
  { part: 'forearm-r', bone: 'forearm-r', x: 160, y: -415, turn: -22, size: SIZE.forearm },
  { part: 'hand-r', bone: 'hand-r', x: 172, y: -306, turn: 0, size: SIZE.hand },
  // His head (its far ear behind it), his face on it (the main sheet's sly face, measured on the
  // assembled Rocco: his near eye big, his far eye small beyond his snout's bridge), his hat on top.
  { part: 'ear-far', bone: 'head', x: 75, y: -835, turn: 0, size: MAIN },
  { part: 'head', bone: 'head', x: 44, y: -746, turn: -8, size: MAIN },
  { part: 'eye-l', bone: 'head', x: 57, y: -780, turn: 0, size: 0.85, eye: true },
  { part: 'eye-r', bone: 'head', x: 119, y: -776, turn: 0, size: 0.6, eye: true },
  { part: 'brow-l', bone: 'head', x: 66, y: -800, turn: 8, size: 0.85 },
  { part: 'brow-r', bone: 'head', x: 124, y: -792, turn: -6, size: 0.5 },
  { part: 'mouth', bone: 'head', x: 105, y: -718, turn: 0, size: 0.75 },
  { part: 'hat', bone: 'hat', x: 27, y: -882, turn: 3, size: MAIN },
  // His chest (shoulder cape, strap, and his collar, open, his neck showing inside it), his medallion.
  { part: 'chest', bone: 'chest', x: 9, y: -568, turn: 0, size: MAIN },
  { part: 'medallion', bone: 'medallion', x: 100, y: -566, turn: 0, size: MAIN },
];

// His faces: which eyes, brows and mouth each shows (pictures by name; the main sheet's sly face is
// his own look). Each look's brows are the ones drawn over its eyes.
export const ROCCO_FACES = {
  sly: { eyes: 'sly', brows: 'sly', mouth: 'smug' },
  angry: { eyes: 'angry', brows: 'angry', mouth: 'snarl' },
  surprised: { eyes: 'surprised', brows: 'surprised', mouth: 'oh' },
  laugh: { eyes: 'happy', brows: 'happy', mouth: 'laugh' },
  scheming: { eyes: 'scheming', brows: 'scheming', mouth: 'smug' },
  worried: { eyes: 'surprised', brows: 'worried', mouth: 'worried' },
};

// The face sheet's pictures, drawn bigger than the main sheet's face they replace (shown on the same
// parts): their own sizes (its far eyes are drawn smaller already).
export const ROCCO_PICTURE_SIZES = {};
const EYES = ['angry', 'surprised', 'shut', 'happy', 'scheming'];
const BROWS = ['angry', 'surprised', 'happy', 'scheming', 'cross', 'raised', 'worried'];
for (const side of ['l', 'r']) {
  for (const look of EYES) ROCCO_PICTURE_SIZES[`eye-${look}-${side}`] = SIZE.eye;
  for (const look of BROWS) ROCCO_PICTURE_SIZES[`brow-${look}-${side}`] = SIZE.brow;
}
for (const mouth of ['talk', 'talk-wide', 'laugh', 'snarl', 'oh', 'worried']) ROCCO_PICTURE_SIZES[`mouth-${mouth}`] = SIZE.mouth;

// His hands: grip (round his cane or chain), open, point, fist.
export const ROCCO_HANDS = ['grip', 'open', 'point', 'fist'];

// His poses: how each bone is moved from his rest pose (dx, dy: px; turn, skew: degrees, clockwise),
// how strong his idle is in it (idle), and the pictures it shows (show: part -> picture).
// - stand: his rest pose, as the assembled Rocco stands, hands loose fists.
export const ROCCO_POSES = {
  stand: { show: { 'hand-l': 'hand-fist-l', 'hand-r': 'hand-fist-r' } },
};

// The pictures his parts show by default (the face: his own sly look).
export const ROCCO_PICTURES = {
  'eye-l': 'eye-sly-l', 'eye-r': 'eye-sly-r', 'brow-l': 'brow-sly-l', 'brow-r': 'brow-sly-r', mouth: 'mouth-smug',
  'hand-l': 'hand-fist-l', 'hand-r': 'hand-fist-r',
};
