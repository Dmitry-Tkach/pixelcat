// What the geode mines do (data/adventure/geode.js). Plain code, no Phaser: they're shown by AdventureGeodes.js.
import { MINE, WALL } from '../../data/adventure/geode.js';
import { TILE } from '../adventureMap.js';

/** A mine's place, in px: its middle, and the floor it stands on. */
export const mineAt = ({ col, row }, rules = MINE) => ({ x: (col + 0.5) * TILE, y: (row + 1) * TILE - rules.body.tall / 2, floor: (row + 1) * TILE });

/** A cracked wall as a box, in px. */
export const wallBox = ({ col, row }) => ({ left: col * TILE, right: (col + WALL.cols) * TILE, top: (row + 1 - WALL.rows) * TILE, bottom: (row + 1) * TILE });
export const wallCells = ({ col, row }) => ({ cols: [col, col + WALL.cols - 1], rows: [row + 1 - WALL.rows, row] });

/** Whether a blast from (x, y) reaches a box. */
export function blastReaches({ x, y }, { left, right, top, bottom }, radius = MINE.blast) {
  const dx = x - Math.min(right, Math.max(left, x)), dy = y - Math.min(bottom, Math.max(top, y));
  return Math.hypot(dx, dy) <= radius;
}

// A level's mines. Each is 'asleep', 'awake', 'ready' (about to explode), or 'after'.
export class GeodeMines {
  constructor(mines, rules = MINE) {
    this.rules = rules;
    this.mines = mines.map((def) => ({ ...mineAt(def, rules), state: 'asleep', leftMs: 0 }));
  }

  /** Wakes mine i, if it's asleep. Whether it was. */
  wake(i) {
    const mine = this.mines[i];
    if (mine.state !== 'asleep') return false;
    Object.assign(mine, { state: 'awake', leftMs: this.rules.fuseMs });
    return true;
  }

  /** Moves on by `ms`, Pix's middle at `him`. What happened, as { wakes: i } and { explodes: i }. */
  update(ms, him) {
    const { wakes, readyMs, chainMs, blast } = this.rules;
    const events = [];
    this.mines.forEach((mine, i) => {
      if (mine.state === 'asleep' && Math.abs(him.x - mine.x) <= wakes.across && Math.abs(him.y - mine.y) <= wakes.up) {
        this.wake(i);
        events.push({ wakes: i });
      } else if (mine.state === 'awake' || mine.state === 'ready') mine.leftMs -= ms;
    });
    this.mines.forEach((mine, i) => {
      if (mine.state === 'awake' && mine.leftMs <= readyMs) mine.state = 'ready';
      if (mine.state !== 'ready' || mine.leftMs > 0) return;
      mine.state = 'after';
      events.push({ explodes: i });
      for (const other of this.mines) {
        if (!['asleep', 'awake', 'ready'].includes(other.state) || Math.hypot(other.x - mine.x, other.y - mine.y) > blast) continue;
        Object.assign(other, { state: 'ready', leftMs: other.state === 'asleep' ? chainMs : Math.min(other.leftMs, chainMs) });
      }
    });
    return events;
  }
}

/** The mines that would break a cracked wall. */
export const minesFor = (level, wall) => (level.mines ?? []).filter((mine) => blastReaches(mineAt(mine), wallBox(wall)));

/** Whether something growing in a cell would stand on a mine, or in a cracked wall. */
export const byGeodes = ({ mines = [], crackedWalls = [] }, col, row) => mines.some((m) => m.row === row && Math.abs(m.col - col) <= 1)
  || crackedWalls.some((w) => w.row === row && col >= w.col - 1 && col <= w.col + WALL.cols);

/** What's wrong with a level's mines and cracked walls, as messages. */
export function geodeProblems(level) {
  const errors = [];
  const { map } = level;
  const open = (c, r) => map[r]?.[c] !== undefined && !'#=-'.includes(map[r][c]);
  const floor = (c, r) => '#=-'.includes(map[r + 1]?.[c] ?? ' ');
  for (const [i, { col, row }] of (level.mines ?? []).entries()) if (!open(col, row) || !floor(col, row)) errors.push(`mine ${i + 1} isn't standing on a floor`);
  for (const [i, wall] of (level.crackedWalls ?? []).entries()) {
    const { cols: [c0, c1], rows: [r0, r1] } = wallCells(wall);
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) if (map[r]?.[c] !== '.') errors.push(`cracked wall ${i + 1}: column ${c}, row ${r} isn't empty`);
      if (!floor(c, r1) || open(c, r0 - 1)) errors.push(`cracked wall ${i + 1} doesn't fill its way from floor to roof in column ${c}`);
    }
    if (!minesFor(level, wall).length) errors.push(`cracked wall ${i + 1} has no mine near enough to break it`);
  }
  return errors;
}
