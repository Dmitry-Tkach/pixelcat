// The character packs' characters not in the game yet (images/assets/worlds/characters, Craftpix):
// prepared by tools/adventure-pack-characters.mjs, each as one atlas of all its moves, at its size in
// the game (`height`: how tall it stands, px, its idle's first frame; Pix stands about 120), for the
// character gallery (characters.html) and for a level to use one day. The ones the game already
// uses (three zombies and three gunners from the gangsta cats, the first big troll, the elf archer)
// aren't here.
//
// A pack: { pack, group, height, frames: how its moves are found, characters: [{ id, name, dir }] }.
//   frames 'flat': every frame in the character's folder, named <prefix><MOVE>_<n>.png (`prefix`
//     cut off, a regular expression); 'folders': a folder a move (Idle, Walk...), its frames in it.
// The tool writes each character's atlas (<id>-<page>.webp, <id>.json: frames <move>-<n>) and one list of
// them all (pack-characters.json: each one's moves, frames, speed, frame size and feet).

export const PACK_CHARACTERS_PATH = 'assets/adventure/pack-characters';
export const packCharacterKey = (id) => `pack-${id}`;
export const packAnimKey = (id, move) => `pack-${id}-${move}`;

// The most frames a move keeps: a longer one keeps every n-th, at a speed to match.
export const PACK_MAX_FRAMES = 15;
// The speed of a move with this many frames or fewer (frames a second); longer ones (the gangsta
// cats', drawn at 30 a second) are played at that, over the frames they keep.
export const PACK_FPS = { short: 12, packDrawnFps: 30 };
// Moves played over and over; the rest play once.
export const PACK_LOOPING = ['idle', 'walk', 'run', 'fly', 'animation'];
// Moves not kept: the orc pack's 'ORIGINAL' (its standing pose again, not a move).
export const PACK_SKIPPED_MOVES = ['original'];
// The packs' own names for moves, made one word each ('ATTAK' is the orc pack's spelling).
export const PACK_MOVE_NAMES = { attak: 'attack', dead: 'die', 'fly-attack': 'fly-attack' };

const GANGSTA = 'images/assets/worlds/characters/gangsta-cats/Png';
const PACKS_DIR = 'images/assets/worlds/characters';
const three = (pack, dirs, names) => dirs.map((dir, i) => ({ id: `${pack}-${i + 1}`, name: names[i], dir: `${PACKS_DIR}/${dir}` }));

export const PACK_SOURCES = [
  {
    // The first, the elf archer, is the game's Wood world gunner already (data/adventure/gunners.js).
    pack: 'Elves', group: 'Fantasy heroes', height: 125, frames: 'flat', prefix: '^Elf_\\d+__',
    characters: [
      { id: 'elf-2', name: 'Elf swordsman', dir: `${PACKS_DIR}/elfs/_PNG/2` },
      { id: 'elf-3', name: 'Elf mage', dir: `${PACKS_DIR}/elfs/_PNG/3` },
    ],
  },
  {
    pack: 'Fairies', group: 'Fantasy heroes', height: 120, frames: 'flat', prefix: '^Fairy_\\d+__',
    characters: three('fairy', ['fairy/_PNG/1', 'fairy/_PNG/2', 'fairy/_PNG/3'], ['Fire fairy', 'Ice fairy', 'Leaf fairy']),
  },
  {
    pack: 'Woman warriors', group: 'Fantasy heroes', height: 125, frames: 'flat', prefix: '^Warrior_\\d+__',
    characters: three('warrior', ['wooman-archer/_PNG/1', 'wooman-archer/_PNG/2', 'wooman-archer/_PNG/3'], ['Shield maiden', 'Sword warrior', 'Woman archer']),
  },
  {
    pack: 'Wizards', group: 'Fantasy heroes', height: 130, frames: 'flat', prefix: '^\\d+_',
    characters: three('wizard', ['wizzard/PNG/wizard', 'wizzard/PNG/wizard_fire', 'wizzard/PNG/wizard_ice'], ['Wizard', 'Fire wizard', 'Ice wizard']),
  },
  {
    pack: 'Knights', group: 'Fantasy enemies', height: 125, frames: 'flat', prefix: '^\\d+ ',
    characters: three('knight', ['knight/PNG/black_knight', 'knight/PNG/bronze_knight', 'knight/PNG/silver_knight'], ['Black knight', 'Bronze knight', 'Silver knight']),
  },
  {
    pack: 'Orcs', group: 'Fantasy enemies', height: 150, frames: 'flat', prefix: '^ORK_\\d+_',
    characters: three('orc', ['ork/_PNG/1_ORK', 'ork/_PNG/2_ORK', 'ork/_PNG/3_ORK'], ['Orc with a hammer', 'Orc with a blade', 'Orc with an axe']),
  },
  {
    pack: 'Trolls', group: 'Fantasy enemies', height: 150, frames: 'flat', prefix: '^Troll_\\d+_\\d+_',
    characters: three('troll', ['troll/_PNG/1_TROLL', 'troll/_PNG/2_TROLL', 'troll/_PNG/3_TROLL'], ['Troll with a club', 'Grey troll', 'Cave troll']),
  },
  {
    // The first of the big trolls is the game's troll boss already (data/adventure/bosses.js).
    pack: 'Big trolls', group: 'Fantasy enemies', height: 230, frames: 'flat', prefix: '^',
    characters: [
      { id: 'big-troll-2', name: 'Big troll, spiked', dir: `${PACKS_DIR}/troll-bosses/PNG/Animation/Troll2` },
      { id: 'big-troll-3', name: 'Big troll, furred', dir: `${PACKS_DIR}/troll-bosses/PNG/Animation/Troll3` },
    ],
  },
  {
    pack: 'Sellers', group: 'Shopkeepers', height: 200, frames: 'flat', prefix: '^Seller_\\d+_',
    characters: three('seller', ['seller/_PNG/1', 'seller/_PNG/2', 'seller/_PNG/3'], ['Potion seller', 'Weapon seller', 'Trinket seller']),
  },
  {
    // The gangsta cats with guns; C3, C8 and C13 are the game's gunners already (data/adventure/gunners.js).
    pack: 'Gangsta cats', group: 'Gangsta cats', height: 105, frames: 'folders',
    characters: [1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15].map((n) => ({ id: `cat-c${n}`, name: `Gun cat ${n}`, dir: `${GANGSTA}/Characters/C${n}` })),
  },
  {
    pack: 'Gangsta cats', group: 'Gangsta cats', height: 120, frames: 'folders',
    characters: [
      { id: 'cat-guardian', name: 'Cat guardian', dir: `${GANGSTA}/Cat Guardian` },
      { id: 'cat-boxing', name: 'Boxing cat', dir: `${GANGSTA}/CatBoxing` },
    ],
  },
  {
    // The zombies; 5, 6 and 7 are the game's Goon, Cone Head and Spiky already (data/adventure/enemies.js).
    pack: 'Gangsta cats', group: 'Zombies', height: 110, frames: 'folders',
    characters: [1, 2, 3, 4, 8].map((n) => ({ id: `zombie-${n}`, name: `Zombie ${n}`, dir: `${GANGSTA}/Enemies/Enemy Reg ${n}` })),
  },
  {
    pack: 'Gangsta cats', group: 'Zombies', height: 150, frames: 'folders',
    characters: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `zombie-boss-${n}`, name: `Zombie boss ${n}`, dir: `${GANGSTA}/Enemies/Enemy Boss ${n}` })),
  },
];

/** Every pack character, with its pack's settings: [{ id, name, dir, pack, group, height, frames, prefix }]. */
export const PACK_CHARACTERS = PACK_SOURCES.flatMap(({ characters, ...pack }) => characters.map((c) => ({ ...pack, ...c })));

/** A pack's move name, as the game names moves ('FLY_ATTACK' -> 'fly-attack', 'ATTAK' -> 'attack'). */
export function packMoveName(raw) {
  const name = raw.trim().toLowerCase().replace(/[\s_]+/g, '-');
  return PACK_MOVE_NAMES[name] ?? name;
}

/** How a move of `count` frames plays: which frames it keeps (every `step`-th), its speed, if it loops. */
export function packMoveTiming(move, count) {
  const step = Math.max(1, Math.ceil(count / PACK_MAX_FRAMES));
  const fps = count <= PACK_MAX_FRAMES ? PACK_FPS.short : Math.round(PACK_FPS.packDrawnFps / step);
  return { step, fps, loop: PACK_LOOPING.includes(move) };
}
