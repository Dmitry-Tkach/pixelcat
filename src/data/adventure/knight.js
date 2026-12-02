// The practice knight (the owner's wish, 2026-12-02): a puppet built only to practise the puppet rules
// (prompts/story/puppet/README.md) before Rocco. Not in the game. His parts are the owner's sheet
// (images/sprites/rocco/knights-parts.png), cut by tools/cut-knight.mjs into KNIGHT_PATH; his idle is
// moved by systems/adventure/knightRig.js; knight-preview.html shows him (in development).
//
// He faces us three-quarters, turned to our left, as the sheet's assembled knight does. "-l" and "-r"
// are his parts on our left and our right.
export const KNIGHT_PATH = 'assets/adventure/practice/knight';

// His bones: each turns about its pivot (px, from the middle between his feet on the ground, up
// negative), and carries its children. Measured on the sheet's assembled knight
// (tools/knight-render.mjs, KNIGHT_JOINTS=1 draws them).
// - hips: the root of his body; it sinks and rises as he breathes.
// - his shins (with their boots) stand on the ground: each moves about its sole's middle, so a pose
//   can set his feet apart without lifting or tilting a boot.
// - his thighs aren't children of the hips: each is carried by its shin (its pivot is the knee) and
//   reaches up to its hip (on the hips), turning and stretching between them, so his legs always join
//   his body, however his hips and feet move.
export const KNIGHT_BONES = {
  hips: { parent: null, pivot: [0, -300] },
  chest: { parent: 'hips', pivot: [-4, -330] },
  head: { parent: 'chest', pivot: [-12, -560] },
  hair: { parent: 'head', pivot: [-14, -660] },
  cape: { parent: 'chest', pivot: [10, -560] },
  shield: { parent: 'chest', pivot: [120, -500] },
  'arm-l': { parent: 'chest', pivot: [-128, -500] },
  'forearm-l': { parent: 'arm-l', pivot: [-168, -398] },
  'hand-l': { parent: 'forearm-l', pivot: [-182, -318] },
  'arm-r': { parent: 'chest', pivot: [112, -505] },
  'forearm-r': { parent: 'arm-r', pivot: [158, -400] },
  'hand-r': { parent: 'forearm-r', pivot: [162, -315] },
  'shin-l': { parent: null, pivot: [-94, 0] },
  'shin-r': { parent: null, pivot: [101, 0] },
  'thigh-l': { parent: 'shin-l', pivot: [-60, -180], reach: { bone: 'hips', point: [-58, -290] } },
  'thigh-r': { parent: 'shin-r', pivot: [60, -178], reach: { bone: 'hips', point: [58, -288] } },
};

// His poses: how each bone is moved from his rest pose (dx, dy: px; turn, skew: degrees, clockwise).
// His idle breathes on top of whichever pose he's in, and the preview eases from one to the next.
// - stand: his rest pose, as the sheet draws him.
// - ready: a fighter's stance, like the owner's example (knight-idle-example.gif): feet wide apart,
//   body lower (his thighs angle out to his wider feet), leaning forward (to our left, the way he
//   faces), his head held up to look ahead; his near arm reaching out forward, his other arm a little
//   back and bent; his cape blown back behind him.
export const KNIGHT_POSES = {
  stand: {},
  ready: {
    'shin-l': { dx: -34 },
    'shin-r': { dx: 34 },
    hips: { dy: 24 },
    chest: { turn: -6 },
    head: { turn: 5, dx: 4 },
    'arm-l': { turn: 58 },
    'forearm-l': { turn: 18 },
    'hand-l': { turn: 12 },
    'arm-r': { turn: -14 },
    'forearm-r': { turn: 16 },
    'hand-r': { turn: 6 },
    cape: { turn: -3, skew: 9 },
    shield: { turn: 4 },
  },
};

// His parts in drawing order (the first drawn behind), each on a bone, at its rest place: its middle
// (px, from his feet's middle), its turn (degrees, clockwise) and size (a share of its drawn size,
// never more). Their places were found by tools/cut-knight.mjs matching each part to the assembled
// knight, then set by eye where the match couldn't see (the face's small pieces, the parts behind him).
export const KNIGHT_PARTS = [
  // His cape, behind him, in two layers: the hooded cape (cape-top) low behind, its hood hidden by his
  // body, for the cape's length to his ankles as the assembled knight's; the open cape over it, from
  // his shoulders. Each piece alone is shorter than the cape he wears (they can't be drawn bigger).
  { part: 'cape-top', bone: 'cape', x: 20, y: -245, turn: 0, size: 1 },
  { part: 'cape-back', bone: 'cape', x: 14, y: -405, turn: 0, size: 1 },
  // His shield on his back.
  { part: 'shield', bone: 'shield', x: 150, y: -530, turn: -8, size: 0.88 },
  // His legs: thighs (under his hips' armour), then shins with their boots.
  { part: 'thigh-l', bone: 'thigh-l', x: -63, y: -237, turn: 0, size: 1 },
  { part: 'thigh-r', bone: 'thigh-r', x: 61, y: -232, turn: 0, size: 1 },
  { part: 'shin-l', bone: 'shin-l', x: -94, y: -104, turn: 0, size: 1 },
  { part: 'shin-r', bone: 'shin-r', x: 101, y: -103, turn: -3, size: 1 },
  { part: 'hips', bone: 'hips', x: -7, y: -309, turn: -4, size: 1 },
  { part: 'chest', bone: 'chest', x: -9, y: -433, turn: -1, size: 1 },
  // His head, its face on it, his hair over it. The head is drawn with his moustache and chin beard
  // on it, so the sheet's separate beard (a ring round his mouth) isn't used: it would double them.
  // The face's pieces were drawn about twice too big for his head (as on Rocco's sheets): each is the
  // size the assembled knight's face shows, and where it shows it, his brows slanting down to the
  // middle (he frowns).
  { part: 'head', bone: 'head', x: -7, y: -668, turn: 0, size: 1 },
  { part: 'eye-l', bone: 'head', x: -75, y: -657, turn: 0, size: 0.55, eye: true },
  { part: 'eye-r', bone: 'head', x: -23, y: -658, turn: 0, size: 0.55, eye: true },
  { part: 'brow-l', bone: 'head', x: -72, y: -676, turn: 14, size: 0.7, brow: true },
  { part: 'brow-r', bone: 'head', x: -22, y: -678, turn: -14, size: 0.66, brow: true },
  { part: 'mouth', bone: 'head', x: -58, y: -608, turn: 0, size: 0.4 },
  { part: 'hair', bone: 'hair', x: -23, y: -713, turn: 3, size: 1 },
  // His arms over his chest's sides: each upper arm, its forearm over it, its hand over that.
  { part: 'arm-l', bone: 'arm-l', x: -143, y: -449, turn: 7, size: 1 },
  { part: 'forearm-l', bone: 'forearm-l', x: -180, y: -351, turn: 14, size: 1 },
  { part: 'hand-l', bone: 'hand-l', x: -188, y: -281, turn: 16, size: 1 },
  { part: 'arm-r', bone: 'arm-r', x: 122, y: -455, turn: -7, size: 1 },
  { part: 'forearm-r', bone: 'forearm-r', x: 167, y: -352, turn: -12, size: 1 },
  { part: 'hand-r', bone: 'hand-r', x: 163, y: -275, turn: -8, size: 1 },
];
