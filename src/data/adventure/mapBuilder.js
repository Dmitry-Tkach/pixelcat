// Builds an adventure level's map (see systems/adventureMap.js for what each letter is) from named
// pieces, so a big level reads as its sections rather than as rows of letters:
//   ground(from, to, top)  solid ground from column `from` to `to`, its surface at row `top`
//   gap(from, to)          no ground there at all: falling in loses a heart and goes back to the checkpoint
//   island(from, to, row)  a floating island; bridge(from, to, row) a thin one
//   ladder(col, top, bottom)  from the island at `top` down to `bottom`
//   vine(col, top, bottom)  a climbing vine: a ladder that looks like a vine. vines() lists its cells.
//   cracked(from, to, row)  cracked floor in the ground's surface: it breaks for good when landed on
//   drawbridge(switchCol, switchRow, from, to, row, { shot, look, falls, holdMs })  a bridge that
//                          drops into place when its switch is shot or touched
//                          (systems/adventure/drawbridges.js); shot: its switch is out of reach, to be
//                          shot from across; look: its planks' picture (the world's drawbridge plank
//                          if none); falls: planks that give way under the cat; holdMs: down only this
//                          long. drawbridges() lists them.
//   ropeBridge(from, to, row, look)  a bridge that's simply there, of rope planks: a drawbridge with
//                          no switch, down from the start.
//   thorns(from, to, row)  thorns at the bottom of a pit: a fall on them is a fall out (pitThorns())
//   swing(col, row, { length, swingDeg, periodMs, phaseMs })  a rope swinging by itself from a beam
//                          (data/adventure/swings.js); swings() lists them.
//   rope(from, to, { sag, knots, branches, gaps })  a rope he slides along, hanging, a zip line
//                          (data/adventure/ropes.js), tied to a post at each end: from and to are
//                          [col, row], the cells the posts stand in, or [col, row, 'tall'] for a tall
//                          pole. Its obstacles (the owner's zip-line runs, 2026-11-29), by column:
//                          knots (thorny knots on it: hop over them), branches (low branches over it:
//                          don't hop there), gaps ([from, to]: where it's broken: hop across).
//                          ropes() lists them.
//   shifted(cols)          the same builder, everything placed `cols` columns further on: for a
//                          section that moved along the map, written from its own columns.
//   put(col, row, letter)  one thing: a coin, an enemy, a sign...
//   coins(from, to, row)   a line of coins; arc(from, to, row, rise) coins over a jump
//   mover(col, row, { across, up, width, speed })  a moving log: it starts at (col, row), its left
//                          end, and glides `across` cells sideways and `up` cells up (negative for
//                          left or down), and back. movers() lists them for the level.
//   wheel(col, row, options)  a water wheel, its hub at (col, row), with seats round it that stay level
//                          (systems/adventure/wheels.js for the options). wheels() lists them.
//   bird(kind, col, row, options)  a pterodactyl, 'diver' or 'hover' (data/adventure/birds.js). birds() lists them.
//   hollow(from, to, top, bottom)  clears the ground in just those rows: a cave in the rock
//   fill(from, to, top, bottom)  solid ground in just those rows, over a hollow (a cave's roof)
//   trap(kind, col, row, options)  a moving trap: a mace, crusher, idol, mushroom, flower or angryMushroom (see
//                          data/adventure/traps.js for each kind's options). traps() lists them.
// Everything but ground and gaps must go in an empty cell, so pieces can't silently overwrite each other.
import { rockLayout } from '../../systems/adventure/rockLayout.js';
export function mapBuilder(cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const movers = [];
  const traps = [];
  const wheels = [];
  const birds = [];
  const vines = [];
  const drawbridges = [];
  const ropes = [];
  const swings = [];
  const pitThorns = [];
  const walkways = [];
  const masonry = [];
  const rocks = [];
  const hiddenTiles = [];
  const inside = (c, r) => {
    if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || c >= cols || r < 0 || r >= rows) throw new Error(`(${c}, ${r}) is outside the map`);
  };
  const place = (c, r, letter, over = '.') => {
    inside(c, r);
    if (!over.includes(grid[r][c])) throw new Error(`(${c}, ${r}) already has ${grid[r][c]}, so ${letter} can't go there`);
    grid[r][c] = letter;
  };
  const span = (from, to, each) => { for (let c = from; c <= to; c++) each(c); };
  const builder = {
    ground(from, to, top) {
      span(from, to, (c) => { for (let r = 0; r < rows; r++) { inside(c, r); grid[r][c] = r >= top ? '#' : (grid[r][c] === '#' ? '.' : grid[r][c]); } });
      return builder;
    },
    gap(from, to) {
      span(from, to, (c) => { for (let r = 0; r < rows; r++) if (grid[r][c] === '#') grid[r][c] = '.'; });
      return builder;
    },
    island(from, to, row) { span(from, to, (c) => place(c, row, '=')); return builder; },
    bridge(from, to, row) { span(from, to, (c) => place(c, row, '-')); return builder; },
    // A timber walkway on posts (data/adventure/scaffolds.js): bridge cells, drawn by the scaffold kit.
    walkway(from, to, row, { posts } = {}) {
      builder.bridge(from, to, row);
      walkways.push({ from, to, row, ...(posts ? { posts: [...posts] } : {}) });
      return builder;
    },
    // A rock from the rock kit (data/adventure/rocks.js), behind the level, its tops stood on: island
    // cells (one-way: he lands on them, and jumps up through the rock in front of it) along every
    // top of its shape, not shown (hiddenTiles), so its own picture is what he stands on. A top cell
    // that's taken, or has ground, an island or a ladder over it (resting on the rock), is left as it
    // is; a pickup over it stands on it.
    rock(parts, { foot, look, front } = {}) {
      for (const { cols: [c0, c1], rows: [r0, r1] } of parts) { inside(c0, r0); inside(c1, r1); }
      rocks.push({ parts: parts.map((p) => ({ cols: [...p.cols], rows: [...p.rows] })), ...(foot ? { foot } : {}), ...(look ? { look } : {}), ...(front ? { front } : {}) });
      for (const { row, from, to } of rockLayout({ parts }).tops) {
        let run = null;
        for (let c = from; c <= to; c++) {
          if (grid[row][c] === '.' && row > 0 && !'#=-H'.includes(grid[row - 1][c])) {
            grid[row][c] = '=';
            if (run && run.cols[1] === c - 1) run.cols[1] = c; else { run = { cols: [c, c], row }; hiddenTiles.push(run); }
          } else run = null;
        }
      }
      return builder;
    },
    // Ground drawn as stone brick (data/adventure/bricks.js): a wall, or a two-cell pillar.
    wall(from, to, top, bottom, { look } = {}) {
      builder.fill(from, to, top, bottom);
      masonry.push({ cols: [from, to], rows: [top, bottom], ...(look ? { look } : {}) });
      return builder;
    },
    brickPillar(col, top, bottom) { return builder.wall(col, col + 1, top, bottom, { look: 'pillar' }); },
    // Its top cell is on the island's row, and is part of the island (or of a walkway's deck: a
    // bridge cell; or of a trapdoor).
    ladder(col, top, bottom) {
      for (let r = top; r <= bottom; r++) place(col, r, 'H', r === top ? '=-Y.' : '.');
      return builder;
    },
    vine(col, top, bottom) {
      builder.ladder(col, top, bottom);
      for (let r = top; r <= bottom; r++) vines.push({ col, row: r });
      return builder;
    },
    drawbridge(switchCol, switchRow, from, to, row, { shot = false, look, falls = false, holdMs } = {}) {
      inside(switchCol, switchRow);
      inside(from, row);
      inside(to, row);
      drawbridges.push({
        switch: { col: switchCol, row: switchRow }, from, to, row,
        ...(shot ? { shot } : {}), ...(look ? { look } : {}), ...(falls ? { falls } : {}), ...(holdMs ? { holdMs } : {}),
      });
      return builder;
    },
    cracked(from, to, row) { span(from, to, (c) => place(c, row, 'Z', '#.')); return builder; },
    // A trapdoor in the ground's surface (systems/adventureMap.js, Y): drawn as the ground, one-way.
    trapdoor(from, to, row) { span(from, to, (c) => place(c, row, 'Y', '#.')); return builder; },
    // A rope bridge that's simply there: a drawbridge with no switch, down from the start.
    ropeBridge(from, to, row, look = 'rope-plank') {
      inside(from, row);
      inside(to, row);
      drawbridges.push({ from, to, row, look });
      return builder;
    },
    // A swinging rope (data/adventure/swings.js): its beam in the empty cell (col, row), the rope
    // hanging from that cell's bottom. Options: length (cells), swingDeg, periodMs, phaseMs.
    swing(col, row, { length, swingDeg, periodMs, phaseMs } = {}) {
      inside(col, row);
      if (grid[row][col] !== '.') throw new Error(`(${col}, ${row}) already has ${grid[row][col]}, so a swinging rope's beam can't go there`);
      const given = { length, swingDeg, periodMs, phaseMs };
      swings.push({ col, row, ...Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined)) });
      return builder;
    },
    // Thorns at the bottom of a pit he can't climb out of (a dry dip under a wheel): spikes in row
    // `row` from `from` to `to`, and a fall on them is a fall out of the level, a heart and back to
    // the checkpoint, not a hit that leaves him standing on more of them. pitThorns() lists them.
    thorns(from, to, row) {
      for (let col = from; col <= to; col++) builder.put(col, row, '^');
      pitThorns.push({ from, to, row });
      return builder;
    },
    // Its posts stand on the floor of their cells, so the cells must be empty.
    rope(from, to, { sag, knots, branches, gaps } = {}) {
      for (const [c, r, kind] of [from, to]) {
        if (kind !== undefined && kind !== 'tall') throw new Error(`a rope's end is [col, row] or [col, row, 'tall'], not '${kind}'`);
        inside(c, r);
        if (grid[r][c] !== '.') throw new Error(`(${c}, ${r}) already has ${grid[r][c]}, so a rope's post can't go there`);
      }
      const [left, right] = [Math.min(from[0], to[0]), Math.max(from[0], to[0])];
      const on = (c) => { if (!(c > left && c < right)) throw new Error(`a rope's obstacle at column ${c} must be between its posts (${left} to ${right})`); };
      for (const c of [...(knots ?? []), ...(branches ?? []), ...(gaps ?? []).flat()]) on(c);
      ropes.push({
        from: [...from], to: [...to], ...(sag !== undefined ? { sag } : {}),
        ...(knots?.length ? { knots: [...knots] } : {}), ...(branches?.length ? { branches: [...branches] } : {}), ...(gaps?.length ? { gaps: gaps.map((g) => [...g]) } : {}),
      });
      return builder;
    },
    // The same builder, everything placed `dc` columns further on (its columns shifted; rows as they are).
    shifted(dc) {
      const c = (col) => col + dc;
      const end = ([col, ...rest]) => [c(col), ...rest];
      const view = {};
      const wrap = (name, shift) => { view[name] = (...args) => { builder[name](...shift(...args)); return view; }; };
      for (const name of ['ground', 'island', 'bridge', 'cracked', 'trapdoor', 'coins', 'arc', 'hollow', 'fill', 'wall']) wrap(name, (a, b, ...rest) => [c(a), c(b), ...rest]);
      wrap('gap', (a, b) => [c(a), c(b)]);
      wrap('ropeBridge', (a, b, ...rest) => [c(a), c(b), ...rest]);
      wrap('walkway', (a, b, row, opts = {}) => [c(a), c(b), row, opts.posts ? { ...opts, posts: opts.posts.map(c) } : opts]);
      for (const name of ['brickPillar', 'ladder', 'vine', 'put', 'mover']) wrap(name, (col, ...rest) => [c(col), ...rest]);
      wrap('wheel', (col, ...rest) => [c(col), ...rest]);
      wrap('trap', (kind, col, ...rest) => [kind, c(col), ...rest]);
      wrap('bird', (kind, col, row, opts = {}) => [kind, c(col), row, opts.wake !== undefined ? { ...opts, wake: c(opts.wake) } : opts]);
      wrap('rock', (parts, opts) => [parts.map((p) => ({ ...p, cols: p.cols.map(c) })), opts]);
      wrap('drawbridge', (sc, sr, a, b, ...rest) => [c(sc), sr, c(a), c(b), ...rest]);
      wrap('rope', (from, to, opts = {}) => [end(from), end(to), {
        ...opts, ...(opts.knots ? { knots: opts.knots.map(c) } : {}), ...(opts.branches ? { branches: opts.branches.map(c) } : {}), ...(opts.gaps ? { gaps: opts.gaps.map((g) => g.map(c)) } : {}),
      }]);
      view.shifted = (more) => builder.shifted(dc + more);
      return view;
    },
    put(col, row, letter) { place(col, row, letter); return builder; },
    coins(from, to, row) { span(from, to, (c) => place(c, row, 'o')); return builder; },
    // Coins rising and falling over a jump: `rise` rows higher in the middle than at the ends.
    arc(from, to, row, rise) {
      const mid = (from + to) / 2, half = (to - from) / 2 || 1;
      span(from, to, (c) => place(c, row - Math.round(rise * (1 - ((c - mid) / half) ** 2)), 'o'));
      return builder;
    },
    mover(col, row, { across = 0, up = 0, width = 3, speed, arrow, parks, picture } = {}) {
      inside(col, row);
      movers.push({ col, row, width, across, up, ...(speed ? { speed } : {}), ...(arrow ? { arrow } : {}), ...(parks ? { parks } : {}), ...(picture ? { picture } : {}) });
      return builder;
    },
    hollow(from, to, top, bottom) {
      span(from, to, (c) => { for (let r = top; r <= bottom; r++) { inside(c, r); if (grid[r][c] === '#') grid[r][c] = '.'; } });
      return builder;
    },
    fill(from, to, top, bottom) {
      span(from, to, (c) => { for (let r = top; r <= bottom; r++) { inside(c, r); grid[r][c] = '#'; } });
      return builder;
    },
    bird(kind, col, row, options = {}) {
      inside(col, row);
      birds.push({ kind, col, row, ...options });
      return builder;
    },
    wheel(col, row, options = {}) {
      inside(col, row);
      wheels.push({ col, row, ...options });
      return builder;
    },
    trap(kind, col, row, options = {}) {
      inside(col, row);
      traps.push({ kind, col, row, ...options });
      return builder;
    },
    rows: () => grid.map((r) => r.join('')),
    movers: () => movers.map((m) => ({ ...m })),
    traps: () => traps.map((t) => ({ ...t })),
    wheels: () => wheels.map((w) => ({ ...w })),
    birds: () => birds.map((b) => ({ ...b })),
    vines: () => vines.map((v) => ({ ...v })),
    rocks: () => rocks.map((r) => ({ ...r, parts: r.parts.map((p) => ({ cols: [...p.cols], rows: [...p.rows] })) })),
    hiddenTiles: () => hiddenTiles.map((h) => ({ cols: [...h.cols], row: h.row })),
    walkways: () => walkways.map((w) => ({ ...w, ...(w.posts ? { posts: [...w.posts] } : {}) })),
    masonry: () => masonry.map((m) => ({ ...m, cols: [...m.cols], rows: [...m.rows] })),
    swings: () => swings.map((s) => ({ ...s })),
    pitThorns: () => pitThorns.map((t) => ({ ...t })),
    ropes: () => ropes.map((r) => ({ ...r, from: [...r.from], to: [...r.to], ...(r.knots ? { knots: [...r.knots] } : {}), ...(r.branches ? { branches: [...r.branches] } : {}), ...(r.gaps ? { gaps: r.gaps.map((g) => [...g]) } : {}) })),
    drawbridges: () => drawbridges.map((d) => ({ ...d, ...(d.switch ? { switch: { ...d.switch } } : {}) })),
  };
  return builder;
}

// A level's vine cells (vines()) as runs, one for each vine: { col, top, bottom }.
export function vineRuns(cells) {
  const runs = [];
  for (const { col, row } of [...cells].sort((a, b) => a.col - b.col || a.row - b.row)) {
    const last = runs.at(-1);
    if (last && last.col === col && last.bottom === row - 1) last.bottom = row;
    else runs.push({ col, top: row, bottom: row });
  }
  return runs;
}
