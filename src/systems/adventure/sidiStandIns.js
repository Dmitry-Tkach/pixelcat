// Stand-in pictures for Sidi's jobs, drawn in code until the owner draws them: a wooden gate's bars,
// a lever (its post and its handle), a floor button, a rolled-up ladder, and the sign over a call
// spot. Each is made once as a texture, under the keys in SIDI_ART, so real art can replace one by
// loading a picture under the same key.

export const SIDI_ART = {
  gate: 'sidi-gate',
  leverPost: 'sidi-lever-post',
  leverHandle: 'sidi-lever-handle',
  button: 'sidi-button',
  ladderRoll: 'sidi-ladder-roll',
  sign: 'sidi-sign',
};

// Their colours: dark wood, iron, the help sign's cream and Sidi's orange.
const WOOD = 0x6b4426;
const WOOD_LIGHT = 0x8d5e36;
const IRON = 0x3d4048;
const STONE = 0x6f7378;
const RED = 0xc8402c;
const CREAM = 0xfff4dc;
const ORANGE = 0xe0752d;
const INK = 0x1e2a4a;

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
  // The call spot's sign: a cream bubble with an orange fox ear, and room for the key's letter.
  make(SIDI_ART.sign, 48, 52, (g) => {
    g.fillStyle(ORANGE).fillTriangle(6, 14, 14, 0, 20, 12);
    g.fillStyle(CREAM).fillRoundedRect(2, 6, 44, 36, 10).fillTriangle(18, 40, 30, 40, 24, 50);
    g.lineStyle(3, INK).strokeRoundedRect(2, 6, 44, 36, 10);
  });
}
