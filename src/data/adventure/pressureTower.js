// The Pressure Tower (the owner's puzzle at The Hidden Dam's end, 2026-12-23, in place of the flood):
// a tall tower with floors, two lifts on pistons, and one tank of water they share. Pix races Rocco
// to the top: Rocco's gang pumps water into his piston all the time, so his lift creeps up; Pix
// pulls a valve on his floor, which sends water to his own piston (and takes it from Rocco's, whose
// lift sinks back a little), then rides his lift up a floor. Whoever reaches the top first wins:
// Rocco first, he laughs, Pix loses a heart and the race starts again; Pix first, Rocco's piston
// bursts and he falls down his shaft with a splash ("Next time, cat!"). The rules are plain code
// (systems/adventure/towerRace.js); systems/adventure/AdventurePressureTower.js shows them.
//
// A level sets tower: { floors, pix, rocco, levers, tank, start }:
//   floors: the rows he stands on at each floor, bottom to top (the lifts stop there, their decks
//     a row under, flush with the floor);
//   pix, rocco: each lift's shaft: { col, width }, its first column and how wide; Pix's lift is
//     ridden (systems/AdventurePlatforms.js lifts), Rocco's is his alone, drawn only;
//   levers: Pix's valves, one a floor below the top, { col, row }: valve k charges his lift to go
//     from floor k to floor k+1;
//   tank: { cols, rows }: the shared tank's place on the tower's back wall, drawn;
//   start: the column that starts the race as he passes it, at the foot.

// liftSpeed: px a second, a lift rising or sinking. rocco: his lift's floors a second while racing
// (the gang pumping), how far back one of Pix's valves sets it (floors), and how long after the race
// starts he sets off (ms). reach: px round a valve's cell's middle that Pix must touch to pull it.
// lostMs: after Rocco wins, how long his laugh shows before Pix is sent back.
export const TOWER = {
  liftSpeed: 170,
  rocco: { floorsPerSecond: 0.1, steal: 0.5, delayMs: 2000 },
  reach: 40,
  lostMs: 1400,
  burst: { dropMs: 700, spinDeg: 720 },
};

// What Rocco says (his stand-in until his art: AdventurePressureTower.js).
export const ROCCO_LINES = {
  start: 'Rocco: "Race you to the top, cat! The crown piece is mine!"',
  steal: 'Rocco: "Hey! That\'s MY water!"',
  won: 'Rocco: "Too slow, cat! Ha ha!"',
  lost: 'Rocco: "Nooo! Next time, cat!"',
};

// What's wrong with a level's tower, as messages.
export function towerProblems(level) {
  const tower = level.tower;
  if (!tower) return [];
  const errors = [];
  const { floors = [], levers = [] } = tower;
  if (floors.length < 2) errors.push('the tower needs at least two floors');
  if (floors.some((row, k) => k > 0 && !(row < floors[k - 1]))) errors.push("the tower's floors must go up (each a smaller row than the one before)");
  if (levers.length !== floors.length - 1) errors.push('the tower needs a valve on every floor but the top');
  levers.forEach((lever, k) => {
    if (level.map[lever.row]?.[lever.col] !== '.') errors.push(`tower valve ${k + 1} must be in an empty cell`);
  });
  for (const name of ['pix', 'rocco']) {
    const shaft = tower[name];
    if (!shaft) { errors.push(`the tower needs ${name}'s lift`); continue; }
    for (let c = shaft.col; c < shaft.col + shaft.width; c++) {
      for (let r = floors.at(-1); r <= floors[0] + 1; r++) {
        if (level.map[r]?.[c] !== '.') { errors.push(`${name}'s lift shaft must be open: column ${c}, row ${r}`); break; }
      }
    }
  }
  return errors;
}

/** The tower's lifts the cat rides (systems/AdventurePlatforms.js lifts): Pix's, at the foot. */
export function towerLifts(tower) {
  if (!tower) return [];
  return [{ col: tower.pix.col, width: tower.pix.width, row: tower.floors[0] + 1, speed: TOWER.liftSpeed }];
}
