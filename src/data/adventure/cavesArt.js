// The Crystal Cavern world's own art (world 3), prepared by tools/adventure-caves-art.mjs into
// public/assets/adventure/caves from the free Crystal Caves pack. Every other picture a level asks for
// (the gates, the traps...) is the Wood world's (data/adventure/index.js, adventureArtKey).
// Its crystal ray puzzle's pictures are apart (data/adventure/rays.js, RAY_ART).
import { BAT_KEYS } from './birds.js';

export const CAVES_ART = [
  // With the same names as the Wood world's.
  'tiles', 'ladder', 'bonus', 'bonus-used', 'box', 'stone', 'bridge', 'soil',
  'coin-1', 'coin-2', 'coin-3', 'coin-4', 'coin-5', 'coin-6', 'gem', 'key', 'silver-key',
  'chest-locked', 'chest-open', 'chest-silver-locked', 'chest-silver-open', 'heart', 'sign-right', 'sign-up',
  'cave-back',
  // Its thorns, the owner's (data/adventure/spikes.js): on the floor, and hanging from the roof.
  'thorn-1', 'thorn-2', 'thorn-3', 'thorn-4', 'thorn-roof-1', 'thorn-roof-2', 'thorn-roof-3', 'thorn-roof-4',
  // The backdrop, the owner's paintings (data/adventure/backdrop.js, tools/adventure-backdrop-art.mjs).
  'layer-far', 'layer-middle',
  // The owner's decorations. Small things that grow by themselves (data/adventure/decor.js): dim beside the puzzle's
  // own crystals.
  'decor-crystal-1', 'decor-crystal-2', 'decor-rock', 'decor-mushrooms', 'decor-plant', 'decor-hang-1', 'decor-hang-2', 'decor-vine-1', 'decor-vine-2',
  // Scenery a level places by hand (its props): `-back` ones are darker, to stand behind the level.
  'tree', 'tree-back', 'pillar', 'pillar-back', 'crystal-pile', 'mine-cart', 'mine-lamp',
  'hang-crystals', 'hang-stones', 'barrel',
  // Its flying enemy, the owner's bat-dragon (tools/adventure-bat-art.mjs).
  ...BAT_KEYS,
];
