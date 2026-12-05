// The owner's paintings for the adventure's story, and how tools/story-layers.mjs cuts each into
// parallax layers (in public/assets/adventure/story/opening/<name>). `from`: the painting.
// `cutOut`: characters painted into it, each cut out whole by the cut-out model and given a layer of
// its own at the depth of its feet, so it never tears apart as the layers slide. Each is a box round
// the character, in the painting's pixels: [left, top, width, height], with a little room all round.
// `behind`: the same place painted without the characters, shown behind them as the layers part.
// `drawn`: the characters drawn alone, on a see-through background, a picture for each pose: shown
// instead of the painted ones, fitted over them (left to right, as in the painting; as tall as they
// are painted, their feet on the painted feet). The first pose is the one they start in; a shot
// changes pose at times it sets (storyOpening.js `poses`). `sizes`: a drawn character's size against
// the painted one's, to set them right against each other (on the same feet). `splits`: where the
// layers part, by depth (0 far to 255 near), for a painting where the usual ones (tools/
// story-layers.mjs SPLITS) would cut through something that must move as one, like a bridge.

// Where the layers split by default, on the depth map's scale (0 = farthest, 255 = nearest). The
// scale is "nearness", so the far half of the world is squeezed into small numbers: hills and sky
// are 0-4. Each number starts a new, nearer layer. A split must never run through an object (its
// halves slide apart and show twice): check with tools/story-cuts.mjs, and set a painting's own.
export const STORY_SPLITS = [5, 18, 40, 80, 190];

export const STORY_PAINTINGS = {
  // Splits set for each painting so none runs through a house, the water wheel or the rune stone
  // (a cut object's halves slide apart and show twice): the far village (houses up to depth 27-34)
  // moves as one; the rune stone (46-62, or 77-80 where it is painted nearer) with the meadow
  // round it; then the near meadow, and the front flowers.
  'village-day': { from: 'images/story/opening/willage-day.png', splits: [30, 58, 100] },
  'village-evening': { from: 'images/story/opening/willage-evening.png', splits: [38, 68, 105] },
  'way-to-the-wizard': {
    from: 'images/story/opening/way-to-the-wizard.png',
    // Its houses, well-house, bridge and the wizard's house overlap in depth (6 to 115), and the
    // windmill's sails read as sky (0): any split above the ground cut something in two, and its
    // halves slid apart and showed twice. So the village moves as one, and only the near ground
    // (from 125) and the front flowers (from 205) are parted from it, where nothing stands.
    splits: [125, 205],
  },
  'talking-at-the-rune': {
    from: 'images/story/opening/talking-at-the-rune.png',
    splits: [30, 88, 115],
    behind: 'images/story/opening/willage-day.png',
    drawn: {
      talking: 'images/story/opening/talking.png',
      wonder: 'images/story/opening/wander.png',
    },
    // Sidi is painted a third taller than Pix; the owner wants her nearer his size.
    sizes: { sidi: 0.82 },
    cutOut: {
      pix: [610, 520, 260, 280],
      sidi: [880, 485, 230, 320],
    },
  },
};
