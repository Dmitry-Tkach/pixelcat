import { ADVENTURE_ART, adventureArtWorld } from '../../data/adventure/index.js';
import { BOSSES } from '../../data/adventure/bosses.js';
import { bossesOf } from './levelBosses.js';

// Which art a level needs besides what every level shares, so only that is in memory (a phone has little). Plain
// data, without Phaser, so it can be tested; scenes/adventureLevelArt.js loads it.

/** Every picture of a level in `world`, as [{ world, name }]: the world's own, and the rest from the Wood world it borrows from. */
export function worldPictures(world) {
  const own = (ADVENTURE_ART[world] ?? []).map((name) => ({ world, name }));
  const borrowed = ADVENTURE_ART.wood.filter((name) => adventureArtWorld(world, name) !== world).map((name) => ({ world: 'wood', name }));
  return world === 'wood' ? own : [...own, ...borrowed];
}

/**
 * The parts a level needs: { world, bosses (kinds with an atlas), extras }. extras: 'rootbreaker', 'owl' (the Storm Owl, its
 * little owls and effects), 'giant' (the Walking Oak), 'rune' (the rune stones), 'crystals' (the cave's puzzles, golem and traps).
 */
export function levelParts(level) {
  const kinds = bossesOf(level);
  const extras = [
    kinds.includes('rootbreaker') && 'rootbreaker',
    level.owl && 'owl',
    level.giant && 'giant',
    level.rocks?.some((rock) => rock.look === 'rune') && 'rune',
    level.world === 'caves' && 'crystals',
  ].filter(Boolean);
  return { world: level.world, bosses: kinds.filter((kind) => BOSSES[kind]), extras };
}

/** A name for a level's parts: two levels with the same one need the same art. */
export const partsId = ({ world, bosses, extras }) => [world, ...bosses, ...extras].join(' ');
