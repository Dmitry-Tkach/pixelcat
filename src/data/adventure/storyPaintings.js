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
// `objects`: things that get a layer of their own, each from a picture of the same place with it in
// (the painting itself is the place without them, brushed out in ChatGPT): the object is where the
// two pictures differ, and it slides at its own depth, with real painting showing behind it.
// `props`: pictures of things alone (on a see-through background), placed into the painting:
// `left`, `top`, `width` in the painting's pixels, and `ground`, a spot [x, y] it stands on, whose
// layer it moves with; `saturation`, `brightness` to match its colours to the painting's (1 keeps
// them), and `shadow`, how dark a soft shadow under it is (0-1). `water`: true to find the painting's water by its colour and make it ripple.
// `soften`: a blur for the nearest layer (the front flowers), in pixels, like a camera's focus.
// `look`: { like, strength }: the painting's colours moved toward another painting's (`like`), by
// `strength` (0-1), so shots painted a little differently match in mood. Drawn characters keep theirs.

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
    // The owner's paler version, without the bridge (way-no-bridge.png), is the shot's look. The
    // painting is that place with the village brushed out too (way-no-village.png): the cottages,
    // the windmill, the water wheel and the big house at the left come back as one object of their
    // own, so the village slides in front of the far hills instead of with them.
    from: 'images/story/opening/way-no-village.png',
    objects: { village: 'images/story/opening/way-no-bridge.png' },
    // The far hills and the castle (up to 14) part from the meadow and the wizard's house (from 17),
    // just where the village stands; then the near ground (125) and the front flowers (205).
    splits: [14, 125, 205],
    // The owner's bridge, drawn alone by ChatGPT, over the stream where the path from the market
    // crosses it on its way up to the wizard: its ramp runs onto the stone path, its far end
    // meets the path on the far bank. It moves with the ground at the middle of the stream under it.
    water: true,
    soften: 2,
    props: {
      bridge: {
        from: 'images/story/opening/bridge.png', left: 572, top: 490, width: 345, ground: [770, 630],
        // ChatGPT drew it a little brighter and pinker than the painting; a soft shadow sets it down.
        saturation: 0.82, brightness: 0.96, shadow: 0.35,
      },
    },
  },
  // Inside the wizard's house, by the fire (the owner's wizard-room.png, 1774 x 887). The round
  // room's back wall, the staircase and the armchair overlap in depth (wall 14-24, stairs 18-160,
  // chair 44-66), so the room moves as one; only the table, books and plant at the front part
  // from it, through the open floor (tools/story-cuts.mjs).
  'wizard-room': { from: 'images/story/opening/wizard-room.png', splits: [100] },
  // Rocco in the autumn ruins with the first piece of the crown (the owner's piece-found.png, 1774 x
  // 887), shown after the wizard's news. Rocco reads from depth 11 (his hat against the sky) to 160
  // (his feet), and the dream and ruins overlap him in depth, so everything moves as one; only the
  // dark rocks and plants at the front part from it (tools/story-cuts.mjs).
  'piece-found': { from: 'images/story/legend/piece-found.png', splits: [200] },
  'talking-at-the-rune': {
    from: 'images/story/opening/talking-at-the-rune.png',
    splits: [30, 88, 115],
    behind: 'images/story/opening/willage-day.png',
    drawn: {
      talking: 'images/story/opening/talking.png',
      wonder: 'images/story/opening/wander.png',
    },
    // A little paler, like the way to the wizard (the owner's wish): 75% of the way to its colours.
    look: { like: 'images/story/opening/way-no-village.png', strength: 0.75 },
    // Sidi is painted a third taller than Pix; the owner wants her nearer his size.
    sizes: { sidi: 0.82 },
    cutOut: {
      pix: [610, 520, 260, 280],
      sidi: [880, 485, 230, 320],
    },
  },
};
