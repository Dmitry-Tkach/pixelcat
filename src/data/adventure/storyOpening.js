// The adventure's opening story, told in parallax shots: each shot is one of the owner's paintings,
// cut into layers by tools/story-layers.mjs, with a slow camera move, characters standing in it,
// floating sparkles and glows. AdventureStoryScene plays it; story-preview.html shows it while it's
// being made. Painting places are in the painting's own pixels (1672 x 941).
//
// Test shots for now: the village by day (Pix and Sidi from their game art) and by evening (Pix
// alone), and Pix and Sidi painted into the village, talking at the rune stone (cut out by the
// tool, see storyPaintings.js). The words are stand-ins until the owner writes the opening's lines.

export const STORY_PATH = 'assets/adventure/story';

// The characters the shots can use. `frames`: pictures played in a loop at `fps`. `feet`, `middle`:
// where the character stands in its picture (its feet's row and its middle's column, in pixels).
// `scale`: its size in the painting, against its picture. `run`: steps a second, for a character
// drawn running, which bobs and leans with each step as it moves along its path.
export const STORY_CHARACTERS = {
  pix: {
    frames: [1, 2, 3, 4, 5, 6].map((i) => `${STORY_PATH}/characters/pix-idle-${i}.png`),
    fps: 6,
    feet: 244,
    middle: 128,
    scale: 0.95,
  },
  sidi: {
    frames: [`${STORY_PATH}/characters/sidi.png`],
    feet: 360,
    middle: 180,
    scale: 0.52,
  },
  // Pix and Sidi running, from the owner's run.png (cut by tools/story-characters.mjs, 480 tall).
  'pix-run': {
    frames: [`${STORY_PATH}/characters/pix-run.png`],
    feet: 480,
    middle: 220,
    scale: 0.5,
    run: 3.2,
  },
  'sidi-run': {
    frames: [`${STORY_PATH}/characters/sidi-run.png`],
    feet: 480,
    middle: 300,
    scale: 0.5,
    run: 3,
  },
};

// Each shot. `painting`: its layers' folder under STORY_PATH/opening, cut from one of the owner's
// paintings (data/adventure/storyPaintings.js). `seconds`: how long it lasts.
// `camera`: its moves (storyParallax.js cameraAt): keep x within ±150 and y within ±60 at zoom 1,
// or a layer's edge shows (the tests check); `pan` turns it to travel across the painting.
// `cast`: who stands where (x, y: their feet), facing `flip` for left; or who runs along a `path`
// ([{ t, x, y, height }]: their feet at t seconds, and how tall they are there, in painting pixels,
// smaller further away; a runner shows up at its first key, fading in, so start it behind something
// near). `sparkles`: floating motes of light, `count` of them in `color`. `glows`: soft
// pulsing lights (the rune stone's runes), each may `flare` up brighter and bigger at `t` over
// `seconds`. `poses`: when drawn characters change pose ([{ t, pose }], storyPaintings.js `drawn`).
// `words`: the line shown under the shot, or lines that change ([{ t, text }]).
export const STORY_SHOTS = {
  'village-day': {
    painting: 'village-day',
    seconds: 10,
    camera: [
      { t: 0, x: -140, y: 10, zoom: 1, push: 0 },
      { t: 10, x: 120, y: -20, zoom: 1.05, push: 0.15 },
    ],
    cast: [
      { who: 'pix', x: 600, y: 745 },
      { who: 'sidi', x: 770, y: 745, flip: true },
    ],
    sparkles: { count: 36, color: 0xfff4c2 },
    glows: [{ x: 1213, y: 500, radius: 110, color: 0x6fe8ff }],
    words: 'Pix and Sidi were best friends. Every morning they played by the old rune stone...',
  },
  'village-evening': {
    painting: 'village-evening',
    seconds: 10,
    camera: [
      { t: 0, x: 0, y: 0, zoom: 1, push: 0 },
      { t: 10, x: 70, y: -30, zoom: 1.06, push: 0.25 },
    ],
    cast: [{ who: 'pix', x: 760, y: 740 }],
    sparkles: { count: 44, color: 0xffc46b },
    glows: [{ x: 1236, y: 525, radius: 120, color: 0x6fe8ff }],
    words: '...but that evening, Pix was alone.',
  },
  // After the rune stone shines, Sidi leads Pix through the village to the old wizard's house:
  // down the lane, over the bridge, to his steps.
  'way-to-the-wizard': {
    painting: 'way-to-the-wizard',
    seconds: 9.5,
    camera: [
      // Zoomed in a little, for room to travel: it turns to follow them from the lane to the house
      // (pan), walking a little that way too (x), so near things slide past faster.
      { t: 0, pan: -290, x: -60, y: 30, zoom: 1.14, push: 0 },
      { t: 9.5, pan: 290, x: 60, y: -20, zoom: 1.16, push: 0.06 },
    ],
    cast: [
      {
        who: 'sidi-run',
        path: [
          { t: 0.6, x: 330, y: 885, height: 260 },
          { t: 1.9, x: 560, y: 740, height: 190 },
          { t: 2.9, x: 690, y: 640, height: 150 },
          { t: 4.1, x: 900, y: 590, height: 120 },
          { t: 5.3, x: 1110, y: 610, height: 118 },
          { t: 7.1, x: 1330, y: 600, height: 110 },
          { t: 9.5, x: 1515, y: 470, height: 92 },
        ],
      },
      {
        who: 'pix-run',
        path: [
          { t: 1.5, x: 330, y: 885, height: 250 },
          { t: 2.8, x: 560, y: 740, height: 180 },
          { t: 3.8, x: 690, y: 640, height: 140 },
          { t: 5, x: 900, y: 590, height: 112 },
          { t: 6.2, x: 1110, y: 610, height: 110 },
          { t: 8, x: 1300, y: 605, height: 104 },
          { t: 9.5, x: 1445, y: 525, height: 96 },
        ],
      },
    ],
    sparkles: { count: 40, color: 0xfff4c2 },
    glows: [{ x: 1552, y: 410, radius: 70, color: 0xffd27a }],
    words: 'Sidi knew the way: the old wizard lived at the edge of the village.',
  },
  'talking-at-the-rune': {
    painting: 'talking-at-the-rune',
    seconds: 12,
    camera: [
      { t: 0, x: -60, y: 10, zoom: 1, push: 0 },
      { t: 12, x: 60, y: -20, zoom: 1.06, push: 0.2 },
    ],
    cast: [],
    // They talk; the stone shines out; they turn to it in wonder.
    poses: [{ t: 5.6, pose: 'wonder' }],
    sparkles: { count: 36, color: 0xfff4c2 },
    glows: [{ x: 1256, y: 565, radius: 130, color: 0x6fe8ff, flare: { t: 5, seconds: 0.8 } }],
    words: [
      { t: 0, text: '"So, Sidi, what does your old map say?"' },
      { t: 5.6, text: '"Pix, look! The rune stone is shining!"' },
    ],
  },
};
