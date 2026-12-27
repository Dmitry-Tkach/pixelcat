// The ray puzzle's pictures until the owner's own are in (prompts/crystal-cave/ray-puzzle): simple shapes,
// as data, so the game (AdventureRays.js) and the level preview draw the same ones. Each: its size in px,
// where it sits on its place (origin, a share of its size), and its shapes, back to front: a polygon's
// points or a circle [x, y, radius], and its colour. A picture named the same in the world's art is used
// instead, at that picture's own size.
const STONE = 0x3d4a86, STONE_LIGHT = 0x5c6bb0, STONE_DARK = 0x27305f, GOLD = 0xe0a63a, GOLD_DARK = 0x9a6a1d;
const ASLEEP = 0x8791ad, ASLEEP_LIGHT = 0xb4bdd3, AWAKE = 0x35cfff, AWAKE_LIGHT = 0xd6fbff;

const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const poly = (points, fill) => ({ points, fill });
const circle = (x, y, r, fill) => ({ circle: [x, y, r], fill });

// A long crystal pointing right, turned about its middle.
const crystal = (body, light) => ({
  size: [104, 44], origin: [0.5, 0.5],
  shapes: [
    poly([[14, 8], [62, 4], [102, 22], [62, 40], [14, 36]], body),
    poly([[14, 8], [62, 4], [102, 22], [14, 20]], light),
    poly(box(4, 6, 14, 32), GOLD),
    circle(52, 22, 11, GOLD_DARK), circle(52, 22, 8, GOLD),
  ],
});
// A ring of stone with a crystal in it, on a foot. Its middle is 96 px over its foot.
const lock = (body, light) => ({
  size: [104, 148], origin: [0.5, 1],
  shapes: [
    poly([[18, 148], [30, 100], [74, 100], [86, 148]], STONE), poly(box(12, 136, 80, 12), STONE_DARK),
    circle(52, 52, 50, STONE_DARK), circle(52, 52, 46, STONE_LIGHT), circle(52, 52, 36, GOLD), circle(52, 52, 31, STONE_DARK),
    poly([[52, 24], [76, 42], [68, 74], [36, 74], [28, 42]], body), poly([[52, 24], [76, 42], [52, 50], [28, 42]], light),
  ],
});
// The door's slab, one cell wide, three high.
const door = (body, light) => ({
  size: [64, 192], origin: [0.5, 1],
  shapes: [
    poly(box(0, 0, 64, 192), STONE_DARK), poly(box(4, 4, 56, 184), STONE_LIGHT),
    poly(box(4, 14, 56, 12), GOLD), poly(box(4, 166, 56, 12), GOLD),
    poly(box(30, 34, 4, 124), body), poly([[32, 62], [50, 96], [32, 130], [14, 96]], body), poly([[32, 62], [50, 96], [14, 96]], light),
  ],
});

export const RAY_STAND_INS = {
  'ray-lamp': {
    size: [104, 148], origin: [0.5, 1],
    shapes: [
      poly([[12, 148], [26, 96], [78, 96], [92, 148]], STONE), poly(box(6, 136, 92, 12), STONE_DARK),
      poly([[50, 0], [76, 28], [72, 84], [28, 84], [24, 28]], AWAKE), poly([[50, 0], [76, 28], [50, 40], [24, 28]], AWAKE_LIGHT),
      poly(box(20, 78, 60, 20), GOLD), poly(box(70, 38, 26, 28), GOLD_DARK), poly(box(90, 34, 10, 36), GOLD),
    ],
  },
  'ray-stand': {
    size: [64, 100], origin: [0.5, 1],
    shapes: [
      poly([[18, 90], [24, 28], [40, 28], [46, 90]], STONE_LIGHT), poly(box(6, 86, 52, 14), STONE_DARK),
      poly([[16, 2], [22, 2], [26, 20], [38, 20], [42, 2], [48, 2], [44, 32], [20, 32]], GOLD),
    ],
  },
  'ray-crystal': crystal(ASLEEP, ASLEEP_LIGHT),
  'ray-crystal-on': crystal(AWAKE, AWAKE_LIGHT),
  'ray-lock': lock(ASLEEP, ASLEEP_LIGHT),
  'ray-lock-on': lock(AWAKE, AWAKE_LIGHT),
  'ray-door': door(ASLEEP, ASLEEP_LIGHT),
  'ray-door-on': door(AWAKE, AWAKE_LIGHT),
};
