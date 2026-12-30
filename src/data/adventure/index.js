// The adventure levels, for the battle cat, and the art each world needs. The art is prepared from
// the free world packs by tools/adventure-art.mjs, into public/assets/adventure/<world>.
import { WOOD_LEVEL } from './wood.js';
import { WOOD_MILL_LEVEL } from './wood2.js';
import { WOOD_HEART_LEVEL } from './wood3.js';
import { AUTUMN_VILLAGE_LEVEL } from './autumn1.js';
import { AUTUMN_DAM_LEVEL } from './autumn2.js';
import { AUTUMN_STORM_LEVEL } from './autumn3.js';
import { MILL_ART } from './millArt.js';
import { PTERO_KEYS } from './birds.js';
import { HERO_JUMP } from './heroJump.js';
import { AUTUMN_ART } from './autumnArt.js';
import { CAVES_ART } from './cavesArt.js';

export const ADVENTURE_LEVELS = [
  // A level's music: one of the game's composed tracks (data/music.js, at its bpm), or one of the
  // owner's recorded tunes (`recording`, data/adventure/recordings.js).
  { ...WOOD_LEVEL, music: { recording: 'into-the-roots' }, sky: '#8fd18f' },
  { ...WOOD_MILL_LEVEL, music: { recording: 'mill-falls' }, sky: '#9fdc9a' },
  { ...WOOD_HEART_LEVEL, music: { recording: 'heart-of-the-tree' }, sky: '#7fc98a' },
  { ...AUTUMN_VILLAGE_LEVEL, music: { recording: 'forgotten-village' }, sky: '#f2c890' },
  { ...AUTUMN_DAM_LEVEL, music: { recording: 'hidden-dam' }, sky: '#f2c890' },
  { ...AUTUMN_STORM_LEVEL, music: { recording: 'owl-level' }, sky: '#f2c890' },
];

// Every image a world uses, by its name in public/assets/adventure/<world>.
export const ADVENTURE_ART = {
  wood: [
    'tiles', 'back-far', 'back-near', 'ladder', 'spike', 'steel-spike-1', 'steel-spike-2', 'steel-spike-3', 'bonus', 'bonus-used', 'box', 'stone', 'roots',
    'coin-1', 'coin-2', 'coin-3', 'coin-4', 'coin-5', 'coin-6', 'gem', 'key', 'chest-locked', 'chest-open',
    'heart', 'bush-1', 'plant-1', 'statue', 'sign-right', 'sign-up', 'bullet', 'enemy-bullet', 'enemy-arrow',
    'pillar-cap', 'pillar-middle', 'pillar-base', 'minigun',
    'bullet-explosive', 'bullet-laser', 'ammo-standard', 'ammo-explosive', 'ammo-laser', 'ammo-freeze', 'ammo-fire',
    'bridge', 'leaves', 'silver-key', 'chest-silver-locked', 'chest-silver-open',
    'layer-sky', 'layer-middle', // the backdrop's layers (data/adventure/backdrop.js), from the owner's pictures
    // The automatic decoration (data/adventure/decor.js): grass, flowers and hanging vines.
    'decor-tuft-1', 'decor-tuft-2', 'decor-flowers-1', 'decor-flowers-2', 'decor-vine-1', 'decor-vine-2', 'decor-vine-3',
    // The gates (data/adventure/gates.js): the start gate, the checkpoint flags and the portal's arch.
    'gate-ring', 'gate-swirl', 'flag-pole', 'flag-down', 'flag-up', 'portal-arch', 'portal-swirl', 'portal-post',
    // The moving traps (data/adventure/traps.js): the mace, the crusher, the dart idol and the mushroom.
    'trap-gallows', 'trap-chain', 'trap-mace', 'trap-crusher', 'trap-crusher-angry', 'trap-idol', 'trap-idol-angry', 'trap-dart',
    'trap-mushroom', 'trap-mushroom-squashed',
    // The angry flower's frames (data/adventure/traps.js, flower).
    'trap-flower-1', 'trap-flower-2', 'trap-flower-3', 'trap-flower-4', 'trap-flower-5', 'trap-flower-6', 'trap-flower-7', 'trap-flower-8',
    // The angry mushroom's frames (data/adventure/traps.js, angryMushroom).
    'trap-angry-mushroom-1', 'trap-angry-mushroom-2', 'trap-angry-mushroom-3', 'trap-angry-mushroom-4',
    'trap-angry-mushroom-5', 'trap-angry-mushroom-6', 'trap-angry-mushroom-7', 'trap-angry-mushroom-8',
    // The stone guardian, the level 1 finale's giant (data/adventure/traps.js, guardian).
    'guardian-body', 'guardian-awake', 'guardian-arm-left', 'guardian-arm-right', 'guardian-ball', 'guardian-chain',
    // Mill Falls (level 2): the water wheel, waterfalls and props (data/adventure/millArt.js).
    ...MILL_ART,
    // The pterodactyl's frames (data/adventure/birds.js).
    ...PTERO_KEYS,
    // The dead tree Sidi fells (data/adventure/sidi.js, SIDI_TREE_ART).
    'sidi-tree',
  ],
  // The Autumn Forest (data/adventure/autumnArt.js): only its own pictures. It borrows the rest
  // from the Wood world (see adventureArtWorld).
  autumn: AUTUMN_ART,
  caves: CAVES_ART, // the Crystal Cavern (data/adventure/cavesArt.js)
};

// The worlds the game has a level in: a player's game loads only their art (scenes/adventureLoading.js);
// while developing, every world's, for the test levels.
export const PLAYED_WORLDS = new Set(ADVENTURE_LEVELS.map((level) => level.world));

// The world every other world borrows from: what a world has no picture of its own for is this
// world's.
export const ADVENTURE_ART_BASE = 'wood';
const OWN_ART = Object.fromEntries(Object.entries(ADVENTURE_ART).map(([world, names]) => [world, new Set(names)]));

// Whose picture `name` is, for a level in `world`: its own, or the base world's.
export const adventureArtWorld = (world, name) => (OWN_ART[world]?.has(name) ? world : ADVENTURE_ART_BASE);
// The texture key of picture `name` for a level in `world`.
export const adventureArtKey = (world, name) => adventureKey(adventureArtWorld(world, name), name);

// Who the hero is, and how big he's shown in the adventure, against the size he's drawn: smaller
// than in the main game, so the tiles and enemies feel bigger around him. He starts each level with
// bare paws (character), and becomes `armed` when he finds the minigun. jump: how he jumps, quicker
// and higher than the main game's cat (heroJump.js, Cat.setAirSpeed).
export const ADVENTURE_HERO = { character: 'pawsCat', armed: 'pawsCatArmed', scale: 0.8, jump: HERO_JUMP };

// Where tools/adventure-art.mjs cuts the earth pillar (roots.png, 160px tall) into its cap, middle
// and base: the rows each starts at. The middle is the narrow twisting trunk.
export const PILLAR = { capFrom: 8, middleFrom: 56, baseFrom: 116, height: 160 };

export const adventureKey = (world, name) => `adventure-${world}-${name}`;
export const adventurePath = (world, name) => `assets/adventure/${world}/${name}.png`;
