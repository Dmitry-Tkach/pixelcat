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
// the painted one's, to set them right against each other (on the same feet).

export const STORY_PAINTINGS = {
  'village-day': { from: 'images/story/opening/willage-day.png' },
  'village-evening': { from: 'images/story/opening/willage-evening.png' },
  'way-to-the-wizard': { from: 'images/story/opening/way-to-the-wizard.png' },
  'talking-at-the-rune': {
    from: 'images/story/opening/talking-at-the-rune.png',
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
