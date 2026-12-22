// Spikes (map letter ^): one in each spike's cell (pictures: chosen for each cell by its place, so a
// row isn't copied, and the same each time), standing on its floor. Only the part of its cell a
// picture fills hurts the cat: hit, a box at the cell's foot, w px wide (inside the cell) and h px tall
// (most of its drawn height: its tips thin out at the top). tests/adventure-spikes.test.js checks each
// box against its world's pictures.
// Every world has the same steel spikes (the owner's wish, 2026-11-29: tall, sharp and grey, low
// enough to jump over), drawn in code by tools/adventure-spikes-art.mjs: a riveted plate a tile wide,
// so a row joins into one, and spikes up to about 62 px, under a tile. (They were the Wood pack's low
// spikes and the Autumn thorn bushes.) A world can still have its own, by its name here.
export const STEEL_SPIKES = { pictures: ['steel-spike-1', 'steel-spike-2', 'steel-spike-3'], hit: { w: 52, h: 44 } };
export const SPIKES = {
  wood: STEEL_SPIKES,
  autumn: STEEL_SPIKES,
};
// Which of a world's pictures each cell gets: cellRandom's seed (systems/adventure/decorPlacement.js).
export const SPIKE_SEED = 31;
export const spikesOf = (world) => SPIKES[world] ?? STEEL_SPIKES;
// The picture for the spike in a cell. random(col, row): a number in [0, 1) for the cell.
export const spikePicture = (world, col, row, random) => {
  const { pictures } = spikesOf(world);
  return pictures[Math.floor(random(col, row) * pictures.length) % pictures.length];
};
