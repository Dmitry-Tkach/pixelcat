// A character drawn by the owner in ChatGPT sheets and played as strips of frames (Rocco, his helper
// rats): what every such character's data has, and the names of its frames and animations.
//
// Each is described as data (data/adventure/rocco.js, ratHelper.js):
//   id: its name in keys and files ('rocco': public/assets/sprites/rocco/<move>-n.png);
//   folder: its folder in images/sprites, where the sheets are and its frames are cut to (frames/);
//   frame: { w, h, feet, middle }: every frame is this size, its feet on row `feet`, the middle of
//     its body (not its tail or arms) on column `middle`;
//   height: how tall it stands in its frame (px, feet to the top of its head or hat);
//   sheets: [{ file, drawn?, rows: [{ move, frames, cut? }] }]: the owner's sheets, each with a move
//     a row (top to bottom), its frames left to right; drawn: how big it's drawn in that sheet,
//     against the sheet it stands in (1 if as big: ChatGPT draws a little bigger or smaller each
//     time); cut: false for a row no longer used (a newer sheet has it), found but not cut; a move
//     drawn in two rows is named in both, its frames one after the other;
//   stand: { move, frame }: the frame it stands straight in, the one it's scaled by;
//   anims: { [name]: { move, frames: [n, ...], fps, loop } }: what it plays, from its cut frames;
//   holds: { x, up }: where the stone it holds up is, in its last Lift frame, from its feet's point
//     (facing right). tools/cutCharacter.mjs measures it, when it's drawn in its frames;
//   hands: { [anim]: [{ x, up }, ...] }: for one drawn with empty hands, where the game's stone
//     goes in each frame of its Lift (and Throw), likewise (measured from the cut frames).
// tools/cutCharacter.mjs cuts the sheets, npm run assets prepares the frames,
// scenes/adventureLoading.js loads them and makes the animations.

/** A character's data, with the names of its frames and animations. */
export function stripCharacter(id, def) {
  return {
    id,
    ...def,
    // Its cut moves, and how many frames each has.
    moves: def.sheets.flatMap((sheet) => sheet.rows).filter((row) => row.cut !== false)
      .reduce((moves, { move, frames }) => ({ ...moves, [move]: (moves[move] ?? 0) + frames }), {}),
    // Its picture's place: its feet row and middle column as a fraction of its frame (its origin).
    origin: { x: def.frame.middle / def.frame.w, y: def.frame.feet / def.frame.h },
    frameKey: (move, frame) => `${id}-${move.toLowerCase()}-${frame}`,
    framePath: (move, frame) => `assets/sprites/${id}/${move.toLowerCase()}-${frame}.png`,
    animKey: (name) => `${id}-${name}`,
    /** How long an animation takes to play once (ms). */
    animMs: (name) => (def.anims[name].frames.length / def.anims[name].fps) * 1000,
  };
}
