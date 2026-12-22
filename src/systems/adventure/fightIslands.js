// The floating islands in the Storm Owl's fight places, which its rockets break (the owner's wish,
// 2026-11-29; its storm's feathers fall through them, the owner's later wish): every fight has some,
// and OWL_FIGHT.islands.hits shots break one (data/adventure/owl.js). Plain code, no Phaser: which
// islands each place has, and their hits. The game shows them (AdventureFightIslands.js).

// The islands (runs of one-way island tiles side by side in a row: `oneWay`, their tile numbers) inside
// a fight place, between its edges `left` and `right` (columns). [{ row, left, right }]. Not a stone's
// top (`rock(col, row)`: its cells are island tiles too, but it's a rock, and never breaks).
export function placeIslands(tiles, { left, right }, oneWay, rock = () => false) {
  const found = [];
  tiles.forEach((cells, row) => {
    let from = null;
    for (let col = left + 1; col <= right; col++) {
      const island = col < right && oneWay.has(cells[col]) && !rock(col, row);
      if (island && from === null) from = col;
      if (!island && from !== null) { found.push({ row, left: from, right: col - 1 }); from = null; }
    }
  });
  return found;
}

export class FightIslands {
  // places: each fight place's islands ([[{ row, left, right }]]); hits: how many shots break one.
  constructor(places, hits) {
    this.hitsToBreak = hits;
    this.places = places.map((islands) => islands.map((island) => ({ ...island, hits: 0, broken: false })));
    this.current = -1; // the fight place being fought in: only its islands can break
  }

  // A fight at place `i` begins, or ends (-1).
  fight(i) { this.current = i; }

  // A shot landed on the top of the cell (col, row): the island it hit, if it's one of the fight's
  // and still whole, with its hits now and whether that broke it; otherwise null.
  hit(col, row) {
    const island = (this.places[this.current] ?? []).find((s) => !s.broken && s.row === row && col >= s.left && col <= s.right);
    if (!island) return null;
    island.hits++;
    island.broken = island.hits >= this.hitsToBreak;
    return island;
  }

  // Place `i`'s islands whole again (its fight starts over): the ones that were broken.
  mend(i) {
    const broken = (this.places[i] ?? []).filter((s) => s.broken || s.hits > 0);
    for (const s of broken) { s.hits = 0; s.broken = false; }
    return broken;
  }
}
