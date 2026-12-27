// The Crystal Cavern world's own art (world 3), prepared by tools/adventure-caves-art.mjs into
// public/assets/adventure/caves from the free Crystal Caves pack. Every other picture a level asks for
// (the steel spikes, the gates, the traps...) is the Wood world's (data/adventure/index.js, adventureArtKey).
// Its crystal ray puzzle's pictures are apart (data/adventure/rays.js, RAY_ART).
export const CAVES_ART = [
  // With the same names as the Wood world's.
  'tiles', 'ladder', 'bonus', 'bonus-used', 'box', 'stone', 'bridge', 'soil',
  'coin-1', 'coin-2', 'coin-3', 'coin-4', 'coin-5', 'coin-6', 'gem', 'key', 'silver-key',
  'chest-locked', 'chest-open', 'chest-silver-locked', 'chest-silver-open', 'heart', 'sign-right', 'sign-up',
  'cave-back',
  // The backdrop (data/adventure/backdrop.js).
  'layer-far', 'layer-near',
  // Small things that grow by themselves (data/adventure/decor.js): dim beside the puzzle's own crystals.
  'decor-crystal-1', 'decor-crystal-2', 'decor-crystal-3', 'decor-rock', 'decor-stones', 'decor-hang-1', 'decor-hang-2',
  // Scenery a level places by hand (its props): `-back` ones are darker, to stand behind the level.
  'tree', 'tree-back', 'pillar', 'pillar-back', 'crystal-pile', 'crystal-rocks', 'violet-stones',
  'hang-crystals', 'hang-stones', 'rune-house', 'candles', 'barrel',
];
