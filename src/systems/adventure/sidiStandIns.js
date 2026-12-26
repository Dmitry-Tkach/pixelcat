// Stand-in pictures for Sidi's jobs, drawn in code until the owner draws them: a wooden gate's bars,
// a lever (its post and its handle), a floor button, a rolled-up ladder, a dead tree and the stake
// its rope is tied to, and the sign over a call spot. Each is made once as a texture, under the keys
// in SIDI_ART (and sidiTreeKey), so real art can replace one by loading a picture under the same key.

export const SIDI_ART = {
  gate: 'sidi-gate',
  leverPost: 'sidi-lever-post',
  leverHandle: 'sidi-lever-handle',
  button: 'sidi-button',
  ladderRoll: 'sidi-ladder-roll',
  sign: 'sidi-sign',
  stake: 'sidi-stake',
  bomb: 'sidi-bomb',
};
// A dead tree's trunk, by its length (px): drawn upright, its foot at the bottom.
export const sidiTreeKey = (length) => `sidi-tree-${Math.round(length)}`;
// The trunk's thickness (px), and the rope's colour and thickness.
export const TREE_THICK = 40;
export const ROPE = { color: 0xd9c08a, width: 4 };

// Their colours: dark wood, iron, the help sign's cream and Sidi's orange.
const WOOD = 0x6b4426;
const WOOD_LIGHT = 0x8d5e36;
const IRON = 0x3d4048;
const STONE = 0x6f7378;
const RED = 0xc8402c;
const CREAM = 0xfff4dc;
const ORANGE = 0xe0752d;
const INK = 0x1e2a4a;
const BARK = 0x5a3a22;
const BARK_DARK = 0x3b2516;

/** Makes the stand-in textures, if they aren't loaded already (tile: the map's cell size). */
export function makeSidiStandIns(scene, tile) {
  const make = (key, w, h, draw) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ add: false });
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  // One cell of a gate: three upright bars with iron bands across, to stack in a column.
  make(SIDI_ART.gate, tile, tile, (g) => {
    for (const x of [6, 26, 46]) {
      g.fillStyle(WOOD).fillRect(x, 0, 12, tile);
      g.fillStyle(WOOD_LIGHT).fillRect(x + 2, 0, 3, tile);
    }
    g.fillStyle(IRON).fillRect(0, 10, tile, 7).fillRect(0, tile - 17, tile, 7);
  });
  // The lever's post: a stone block with a slot. Its handle: a stick with a red knob, drawn upright,
  // turned round its foot.
  make(SIDI_ART.leverPost, 40, 26, (g) => {
    g.fillStyle(STONE).fillRoundedRect(0, 4, 40, 22, 5);
    g.fillStyle(IRON).fillRect(17, 4, 6, 8);
  });
  make(SIDI_ART.leverHandle, 16, 56, (g) => {
    g.fillStyle(WOOD).fillRect(5, 12, 6, 44);
    g.fillStyle(RED).fillCircle(8, 8, 8);
  });
  // A floor button: a red cap on an iron base.
  make(SIDI_ART.button, 44, 18, (g) => {
    g.fillStyle(IRON).fillRoundedRect(0, 8, 44, 10, 3);
    g.fillStyle(RED).fillRoundedRect(8, 0, 28, 12, 5);
  });
  // A rolled-up rope ladder, lying at an island's edge.
  make(SIDI_ART.ladderRoll, 46, 26, (g) => {
    g.fillStyle(WOOD).fillRoundedRect(0, 4, 46, 20, 10);
    g.lineStyle(3, WOOD_LIGHT).strokeCircle(12, 14, 7).strokeCircle(34, 14, 7);
  });
  // The stake the tree's rope is tied to.
  make(SIDI_ART.stake, 14, 34, (g) => {
    g.fillStyle(WOOD).fillTriangle(0, 8, 14, 8, 7, 34).fillRect(0, 0, 14, 10);
    g.fillStyle(WOOD_LIGHT).fillRect(2, 0, 3, 10);
  });
  // Her bomb: round and black, with a shine, a brass cap, and a fuse with a spark.
  make(SIDI_ART.bomb, 40, 46, (g) => {
    g.fillStyle(0x23232b).fillCircle(20, 28, 17);
    g.fillStyle(0x5a5a68).fillCircle(14, 22, 5);
    g.fillStyle(0xb8892e).fillRect(15, 8, 10, 6);
    g.lineStyle(3, 0x8a6a3a).lineBetween(20, 8, 26, 2);
    g.fillStyle(0xffd23a).fillCircle(27, 3, 3);
  });
  // The call spot's sign: a cream bubble with an orange fox ear, and room for the key's letter.
  make(SIDI_ART.sign, 48, 52, (g) => {
    g.fillStyle(ORANGE).fillTriangle(6, 14, 14, 0, 20, 12);
    g.fillStyle(CREAM).fillRoundedRect(2, 6, 44, 36, 10).fillTriangle(18, 40, 30, 40, 24, 50);
    g.lineStyle(3, INK).strokeRoundedRect(2, 6, 44, 36, 10);
  });
}

/** Makes a dead tree's trunk of this length (px), if it isn't made already: bark, rings, stubs. */
export function makeSidiTree(scene, length) {
  const key = sidiTreeKey(length);
  if (scene.textures.exists(key)) return key;
  const w = TREE_THICK + 24; // room for the branch stubs
  const h = Math.round(length);
  const mid = w / 2;
  const g = scene.make.graphics({ add: false });
  g.fillStyle(BARK).fillRect(mid - TREE_THICK / 2, 6, TREE_THICK, h - 6);
  g.fillStyle(BARK_DARK);
  for (let y = 18; y < h - 10; y += 46) g.fillRect(mid - TREE_THICK / 2 + 6, y, 4, 26).fillRect(mid + 6, y + 20, 4, 22);
  // Two broken branch stubs, and the jagged broken top.
  g.fillStyle(BARK).fillTriangle(mid + TREE_THICK / 2, h * 0.3, w, h * 0.26, mid + TREE_THICK / 2, h * 0.36);
  g.fillTriangle(mid - TREE_THICK / 2, h * 0.5, 0, h * 0.45, mid - TREE_THICK / 2, h * 0.56);
  g.fillTriangle(mid - TREE_THICK / 2, 6, mid - 8, 0, mid, 6).fillTriangle(mid, 6, mid + 10, 0, mid + TREE_THICK / 2, 6);
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}
