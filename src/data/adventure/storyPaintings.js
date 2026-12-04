// The owner's paintings for the adventure's story, and how tools/story-layers.mjs cuts each into
// parallax layers (in public/assets/adventure/story/opening/<name>). `from`: the painting.
// `cutOut`: characters painted into it, each cut out whole by the cut-out model and given a layer of
// its own at the depth of its feet, so it never tears apart as the layers slide. Each is a box round
// the character, in the painting's pixels: [left, top, width, height], with a little room all round.
// `behind`: the same place painted without the characters, shown behind them as the layers part.
// `drawn`: the characters drawn alone, on a see-through background, in the same poses: shown instead
// of the painted ones, fitted over them (left to right, as in the painting).

export const STORY_PAINTINGS = {
  'village-day': { from: 'images/story/opening/willage-day.png' },
  'village-evening': { from: 'images/story/opening/willage-evening.png' },
  'talking-at-the-rune': {
    from: 'images/story/opening/talking-at-the-rune.png',
    behind: 'images/story/opening/willage-day.png',
    drawn: 'images/story/opening/talking.png',
    cutOut: {
      pix: [610, 520, 260, 280],
      sidi: [880, 485, 230, 320],
    },
  },
};
