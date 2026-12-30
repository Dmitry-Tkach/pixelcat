// The character gallery (characters.html): every character the adventure plays as frames, from the
// game's own data, so a new enemy, gunner or character shows up there by itself. Each is shown at
// its size in the game, its feet on the ground line, playing the animations the game plays.
// (The puppets, built from parts, have a page of their own: puppets.html.)
//
// Each entry: { id, name, group, anims: [{ name, key }], scale, origin: { x, y } } (scale: on its
// frames, which the art tools mostly cut at their size in the game already). An animation's
// `key` is the game's own (scenes/adventureLoading.js, characterLoading.js make them); one the game
// plays frame by frame in code (the biting traps, the birds) has `frames` ([{ key }]), `fps` and
// `repeat` too, and the page makes it. The Walking Oak's frames are listed by a file the game loads
// (`oak`: the page makes its animations from that), and so are the packs' characters' (`pack`: their
// list, pack-characters.json, made by tools/adventure-pack-characters.mjs).
import { ADVENTURE_HERO, adventureKey } from './index.js';
import { CHARACTERS, animKey } from '../characters.js';
import { PAWS_FRAME } from './heroes.js';
import { SIDI_LOOK, SIDI_MOVES, sidiAnimKey } from './sidi.js';
import { STRIP_CHARACTERS } from './stripCharacters.js';
import { ENEMIES, enemyAnimKey, enemyLayout } from './enemies.js';
import { GUNNERS, gunnerAnimKey, gunnerLayout } from './gunners.js';
import { BOSSES, bossAnimKey, bossLayout } from './bosses.js';
import { TRAPS } from './traps.js';
import { PTERO_FRAMES, PTERO_LOOKS } from './birds.js';
import { PACK_CHARACTERS, PACK_SOURCES } from './packCharacters.js';

// The groups, in the order the page shows them: the game's characters, then the character packs'
// characters not in the game yet (data/adventure/packCharacters.js), by their groups.
export const PACK_GROUP = (group) => `Not in the game yet: ${group}`;
export const GALLERY_GROUPS = ['Heroes', 'Rocco and his gang', 'Enemies', 'Gunners', 'Creatures', 'Bosses',
  ...[...new Set(PACK_SOURCES.map((p) => p.group))].map(PACK_GROUP)];

// Names for the page, where the data has only an id (a kind not named here shows its id).
const NAMES = {
  rocco: 'Rocco the Rat King', 'rat-helper': "Rocco's helper rat",
  goon: 'Goon', cone: 'Cone Head', spiky: 'Spiky', pumpkin: 'Pumpkin Head', boar: 'Boar', crab: 'Crab', lizard: 'Crystal Lizard', mimic: 'Monster Chest', mole: 'Mole',
  blaster: 'Blaster gunner', raygun: 'Ray gun gunner', rifle: 'Rifle gunner', squirrel: 'Squirrel gunner',
  troll1: 'The Troll',
};
const nameOf = (id) => NAMES[id] ?? id[0].toUpperCase() + id.slice(1);

// Frames the game plays in code, as an animation: `names` of the world's pictures, at `fps`.
const framesAnim = (name, world, names, fps, repeat = -1) => ({
  name, key: `gallery-${world}-${name}-${names[0]}`, frames: names.map((n) => ({ key: adventureKey(world, n) })), fps, repeat,
});

// The biting traps' animations, from their frame order and timing (data/adventure/traps.js).
function biterAnims(id, rules) {
  const per = (state, ms) => Math.max(1, rules.order[state].length) / (ms / 1000);
  return [
    framesAnim('calm', 'wood', rules.order.calm.map((i) => rules.frames[i]), rules.order.calm.length > 1 ? 1000 / rules.calmFrameMs : 1),
    framesAnim('warning', 'wood', rules.order.warn.map((i) => rules.frames[i]), per('warn', rules.warnMs)),
    framesAnim('biting', 'wood', rules.order.open.map((i) => rules.frames[i]), 1000 / rules.chompMs),
  ].map((anim) => ({ ...anim, key: `gallery-${id}-${anim.name}` }));
}

// A bird's animations (data/adventure/birds.js): each run of its frames.
function birdAnims(prefix, world) {
  const runs = {};
  for (const name of Object.keys(PTERO_FRAMES)) (runs[name.replace(/-\d+$/, '')] ??= []).push(`${prefix}-${name}`);
  return Object.entries(runs).map(([run, names]) => ({ ...framesAnim(run, world, names, 9), key: `gallery-${prefix}-${run}` }));
}

/** Every character the adventure plays as frames, in GALLERY_GROUPS' order. */
export function galleryCharacters() {
  const list = [];
  // Pix, in both his looks: bare paws, and with the minigun.
  for (const [look, label] of [[ADVENTURE_HERO.character, 'Pix'], [ADVENTURE_HERO.armed, 'Pix, armed']]) {
    list.push({
      id: look, name: label, group: 'Heroes',
      anims: Object.keys(CHARACTERS[look].anims).map((role) => ({ name: role, key: animKey(look, role) })),
      scale: CHARACTERS[look].scale * ADVENTURE_HERO.scale,
      origin: { x: PAWS_FRAME.middle / PAWS_FRAME.w, y: PAWS_FRAME.feet / PAWS_FRAME.h },
    });
  }
  list.push({
    id: 'sidi', name: 'Sidi', group: 'Heroes',
    anims: Object.keys(SIDI_MOVES).map((move) => ({ name: move, key: sidiAnimKey(move) })),
    scale: SIDI_LOOK.scale, origin: { x: SIDI_LOOK.originX, y: SIDI_LOOK.originY },
  });
  for (const ch of STRIP_CHARACTERS) {
    list.push({ id: ch.id, name: nameOf(ch.id), group: 'Rocco and his gang', anims: Object.keys(ch.anims).map((a) => ({ name: a, key: ch.animKey(a) })), scale: 1, origin: ch.origin });
  }
  for (const [kind, { anims }] of Object.entries(ENEMIES)) {
    const l = enemyLayout(kind);
    list.push({ id: kind, name: nameOf(kind), group: 'Enemies', anims: Object.keys(anims).map((a) => ({ name: a, key: enemyAnimKey(kind, a) })), scale: 1, origin: { x: 0.5, y: l.feet / l.frameH } });
  }
  for (const [kind, { anims }] of Object.entries(GUNNERS)) {
    const l = gunnerLayout(kind);
    list.push({ id: kind, name: nameOf(kind), group: 'Gunners', anims: Object.keys(anims).map((a) => ({ name: a, key: gunnerAnimKey(kind, a) })), scale: 1, origin: { x: 0.5, y: l.feet / l.frameH } });
  }
  // The creatures the game plays frame by frame: the angry flower and mushroom, the birds.
  for (const [id, label] of [['flower', 'Angry flower'], ['angryMushroom', 'Angry mushroom']]) {
    list.push({ id, name: label, group: 'Creatures', anims: biterAnims(id, TRAPS.wood[id]), scale: 1, origin: { x: 0.5, y: 1 } });
  }
  list.push({ id: 'ptero', name: 'Pterodactyl', group: 'Creatures', anims: birdAnims(PTERO_LOOKS.orange, 'wood'), scale: 1, origin: { x: 0.5, y: 0.5 } });
  list.push({ id: 'ptero2', name: 'Pterodactyl, green', group: 'Creatures', anims: birdAnims(PTERO_LOOKS.green, 'wood'), scale: 1, origin: { x: 0.5, y: 0.5 } });
  list.push({ id: 'owl-bird', name: 'Autumn owl', group: 'Creatures', anims: birdAnims(PTERO_LOOKS.owl, 'autumn'), scale: 1, origin: { x: 0.5, y: 0.5 } });
  list.push({ id: 'bat-dragon', name: 'Crystal Bat-dragon', group: 'Creatures', anims: birdAnims(PTERO_LOOKS.bat, 'caves'), scale: 1, origin: { x: 0.5, y: 0.5 } });
  list.push({ id: 'walking-oak', name: 'Walking Oak', group: 'Creatures', anims: [], oak: true, scale: 1, origin: { x: 0.5, y: 1 } });
  for (const [kind, { anims }] of Object.entries(BOSSES)) {
    const l = bossLayout(kind);
    list.push({ id: kind, name: nameOf(kind), group: 'Bosses', anims: Object.keys(anims).map((a) => ({ name: a, key: bossAnimKey(kind, a) })), scale: 1, origin: { x: l.feetX / l.frameW, y: l.feetY / l.frameH } });
  }
  for (const c of PACK_CHARACTERS) list.push({ id: c.id, name: c.name, group: PACK_GROUP(c.group), anims: [], pack: true, scale: 1, origin: { x: 0.5, y: 1 } });
  return list;
}
