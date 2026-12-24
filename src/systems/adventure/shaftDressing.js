// Where the Rising Shaft's pictures go (data/adventure/risingShaft.js, its art data/adventure/
// towerTrapArt.js): the brick wall behind it, its two stone pillars (the right one with a doorway at
// the top, out to the clifftop), Rocco's beam (its ends behind the pillars), the shelves on its walls (its
// islands, drawn as shelves) and its decorations. Plain: no Phaser, so the game (systems/adventure/
// AdventureRisingShaft.js) and the preview tool (tools/adventure-preview.mjs) place them alike.

// beamTuck: how far (px) the beam's ends go in behind the pillars. shelfUp: how far (px) a shelf's
// picture is over its island's top (its plank's top edge, where Pix stands, on the island's).
// pipeTuck: how far (px) the pipe's end goes in behind its pillar, so it comes out of it.
export const SHAFT_LOOK = { beamTuck: 40, shelfUp: 3, pipeTuck: 14 };
// The balcony outside the top doorways (shaftBalcony): how far (px) its stones tuck in behind the
// right pillar, and a corbel under every how many joints between its stones.
export const BALCONY_LOOK = { tuck: 10, corbelEvery: 2 };

// sizes: { name: { w, h } }: each picture's size, as cut. Returns px:
//   wall: { x, y, w, h } (from the middle of one pillar to the other's: the pillars are drawn
//     narrower than their walls, so it shows each side of them); pillars: [{ x, top, bottom,
//     footH, cells }] (x: its middle; cells: the ground's tiles its picture replaces, hidden: all
//     of its walls' but, under a doorway, those it says to keep (`keep`: ground seen
//     beside it)); beam: { y, left: x, middle: { x, w }, right: x };
//   shelves: [{ x, y, w, cells }]; decor: [{ name, x, y, front, flip }] (x, y: its top's middle).
/**
 * Where the pipe goes (level.shaft.pipe: { row, wall }: its arm's middle row, and the wall it comes
 * out of, 'left' or 'right'): one piece, the owner's bend (the owner's wish: one part is enough),
 * coming out of that pillar, its end tucked `pipeTuck` px in behind the pillar's picture, and
 * bending down to its mouth. The bend is drawn coming from the right: from the left wall, it's
 * flipped (`flip`). In px: the bend's picture's top left, and the mouth (its middle and bottom:
 * where the water pours from).
 * sizes: { 'shaft-pillar': { w }, 'shaft-pipe-bend': { w } }.
 */
export function shaftPipe(shaft, sizes, tile, fit) {
  const { bend } = fit;
  const y = shaft.pipe.row * tile;
  const flip = shaft.pipe.wall === 'left';
  const side = flip ? shaft.pillars.left : shaft.pillars.right;
  const middle = (side.cols[0] + side.cols[1] + 1) / 2 * tile;
  const w = sizes['shaft-pipe-bend'].w, half = sizes['shaft-pillar'].w / 2;
  const x = flip ? middle + half - SHAFT_LOOK.pipeTuck : middle - half + SHAFT_LOOK.pipeTuck - w;
  return { bend: { x, y: y - bend.arm }, flip, mouth: { x: x + (flip ? w - bend.mouthX : bend.mouthX), y: y - bend.arm + bend.mouthY } };
}

/**
 * The shelves on the shaft's walls: each run of island cells in a row inside the shaft, in px
 * (x, y: its picture's top left; w: its width) and its cells ([col, row]), from the top down.
 * The game breaks them (a stone on one, AdventureRisingShaft), so they're cover only once.
 */
export function shaftShelves(level, tile) {
  const { shaft } = level;
  const [c0, c1] = shaft.cols;
  const shelves = [];
  for (let r = shaft.towerTop; r < level.map.length; r++) {
    let run = null;
    for (let c = c0; c <= c1 + 1; c++) {
      const island = c <= c1 && level.map[r]?.[c] === '=';
      if (island) { run ??= { from: c, cells: [] }; run.cells.push([c, r]); continue; }
      if (run) {
        shelves.push({ x: run.from * tile, y: r * tile - SHAFT_LOOK.shelfUp, w: (c - run.from) * tile, cells: run.cells });
        run = null;
      }
    }
  }
  return shelves;
}

/**
 * Whether a piece of the level's own decoration (decorPlacement.js: { x, y, hang }, in px) grows
 * on this shelf (shaftShelves: its cells): a plant on its top, or a vine under it. They fall with
 * it when it breaks (the owner's wish), and come back with it. Plants stand on their cell's top,
 * vines hang from its bottom, each a few px into it, and nudged across less than half a cell.
 */
export function onShelf(shelf, { x, y, hang }, tile) {
  const col = Math.floor(x / tile), row = Math.round(y / tile) - (hang ? 1 : 0);
  return shelf.cells.some(([c, r]) => c === col && r === row);
}

/**
 * Rocco's and his helpers' way (level.shaft.stair, pile, away), in px, their feet's points: the
 * landing outside the doorway on the beam (from the pillar's outer face to the stair's top, on the
 * beam's level), the stair (its top and its foot, on the clifftop), the stone pile (its middle, on
 * the landing: close to Rocco, the owner's wish), where they run off to (`away`, on the clifftop),
 * the helpers' route from the pile in to the pillar's inner face on the beam (`route`), and the way
 * out at the end, from there (`out`: the doorway, the stair's top and foot, away).
 * `pillarW`: the pillar picture's width.
 */
export function shaftWay(shaft, tile, pillarW) {
  const right = shaft.pillars.right;
  const middle = (right.cols[0] + right.cols[1] + 1) / 2 * tile;
  const { stair, pile } = shaft;
  const y = stair.top * tile;
  const top = { x: stair.cols[0] * tile, y };
  const foot = { x: (stair.cols[1] + 1) * tile, y: stair.bottom * tile };
  const pileAt = { x: (pile.col + 0.5) * tile, y };
  const inside = { x: middle - pillarW / 2, y };
  const away = { x: (shaft.away + 0.5) * tile, y: foot.y };
  return {
    landing: { left: middle + pillarW / 2, right: top.x, y },
    stair: { top, foot }, pile: pileAt, away,
    route: [pileAt, inside],
    out: [inside, top, foot, away],
  };
}

/**
 * The stone balcony outside the tower's top doorways (level.shaft.balcony: { cols, row }), with open
 * sky round it and under it (the owner's wish): Pix walks out onto it, and Rocco's stair comes down
 * onto it. In px: its top (`y`, where he stands), its left (tucked `tuck` px in behind the right
 * pillar's picture, so no gap shows) and right ends, its stone blocks' left edges (the pillar's foot
 * picture, `blockW` px wide, side by side, as many as cover it), and the corbels under it (their
 * middles: under every `corbelEvery`th joint between the blocks, holding it up).
 * `pillarW`: the pillar picture's width; `blockW`: the block picture's.
 */
export function shaftBalcony(shaft, tile, pillarW, blockW) {
  const { balcony, pillars } = shaft;
  if (!balcony) return null;
  const middle = (pillars.right.cols[0] + pillars.right.cols[1] + 1) / 2 * tile;
  const left = middle + pillarW / 2 - BALCONY_LOOK.tuck;
  const right = (balcony.cols[1] + 1) * tile;
  const blocks = [];
  for (let x = left; x < right; x += blockW) blocks.push(x);
  const corbels = [];
  for (let i = 1; i < blocks.length; i += BALCONY_LOOK.corbelEvery) corbels.push(blocks[i]);
  return { y: balcony.row * tile, left, right, blocks, corbels };
}

/**
 * The tower's front, outside (level.shaft.front: { cols, top, bottom, door, pillars: { left, right },
 * decor }), when its inside is a room of its own: in px, its brick wall (between its pillars'
 * middles), its two pillars, full height (x: middle; top, bottom, footH), its door (x: middle,
 * bottom) and its decorations ({ name, x, y, front, flip }: x, y its top's middle). Drawn behind
 * him: he walks in front of it, to its door.
 */
export function towerFront(front, sizes, tile) {
  const middle = (cols) => (cols[0] + cols[1] + 1) / 2 * tile;
  const [left, right] = [middle(front.pillars.left), middle(front.pillars.right)];
  const top = front.top * tile, bottom = (front.bottom + 1) * tile;
  const footH = sizes['shaft-pillar-foot'].h;
  return {
    wall: { x: left, y: top, w: right - left, h: bottom - top },
    // cells: the ground's tiles each replaces (the right one is the clifftop's wall), hidden.
    pillars: [front.pillars.left, front.pillars.right].map((cols) => {
      const cells = [];
      for (let r = front.top; r <= front.bottom; r++) for (let c = cols[0]; c <= cols[1]; c++) cells.push([c, r]);
      return { x: middle(cols), top, bottom, footH, cells };
    }),
    door: { x: middle(front.door.cols), bottom: (front.door.rows[1] + 1) * tile },
    decor: (front.decor ?? []).map(({ art, col, row, front: before = false, flip = false }) => ({ name: art, x: col * tile, y: row * tile, front: before, flip })),
  };
}

export function shaftDressing(level, sizes, tile) {
  const shaft = level.shaft;
  const [c0, c1] = shaft.cols;
  const foot = level.pools[shaft.pool].bottom;
  const top = shaft.towerTop * tile;
  const middleOf = (side) => (side.cols[0] + side.cols[1] + 1) / 2 * tile;
  const [left, right] = [middleOf(shaft.pillars.left), middleOf(shaft.pillars.right)];
  // A tower that's a room of its own (`room`) has its back wall out to the room's left edge.
  const wallX = shaft.room ? shaft.pillars.left.cols[0] * tile : left;
  const wall = { x: wallX, y: top, w: right - wallX, h: (foot + 1) * tile - top };

  // Each pillar, in pieces round its doorways (`doors`: their rows, top to bottom): from its top to
  // its bottom row's bottom.
  const pillars = [];
  for (const side of [shaft.pillars.left, shaft.pillars.right]) {
    const x = middleOf(side);
    const doors = side.doors ?? (side.door ? [side.door] : []);
    const spans = [];
    let from = shaft.towerTop;
    for (const [first, last] of doors) {
      if (first > from) spans.push([from, first - 1]);
      from = last + 1;
    }
    spans.push([from, side.bottom]);
    for (const [from, to] of spans) {
      const under = doors.length > 0 && from > doors.at(-1)[1]; // under the lowest doorway
      const cells = [];
      for (let r = from; r <= to; r++) for (let c = side.cols[0]; c <= side.cols[1]; c++) if (!(under && side.keep?.includes(c))) cells.push([c, r]);
      pillars.push({ x, top: from * tile, bottom: (to + 1) * tile, footH: sizes['shaft-pillar-foot'].h, cells });
    }
  }

  const beamY = shaft.beamRow * tile;
  const x0 = c0 * tile - SHAFT_LOOK.beamTuck, x1 = (c1 + 1) * tile + SHAFT_LOOK.beamTuck;
  const lw = sizes['shaft-beam-left'].w, rw = sizes['shaft-beam-right'].w;
  const beam = { y: beamY, left: x0, middle: { x: x0 + lw, w: x1 - rw - (x0 + lw) }, right: x1 - rw };

  const shelves = shaftShelves(level, tile);

  const decor = (shaft.decor ?? []).map(({ art, col, row, front = false, flip = false }) => ({ name: art, x: col * tile, y: row * tile, front, flip }));
  return { wall, pillars, beam, shelves, decor };
}
