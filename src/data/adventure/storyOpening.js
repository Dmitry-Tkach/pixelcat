// The adventure's opening story, told in parallax shots: each shot is one of the owner's paintings,
// cut into layers by tools/story-layers.mjs, with a slow camera move, characters standing in it,
// floating sparkles and glows. AdventureStoryScene plays it; story-preview.html shows it while it's
// being made. Painting places are in the painting's own pixels (1672 x 941).
//
// Test shots for now: the village by day (Pix and Sidi from their game art) and by evening (Pix
// alone), and Pix and Sidi painted into the village, talking at the rune stone (cut out by the
// tool, see storyPaintings.js). The words are stand-ins until the owner writes the opening's lines.

import { STORY_LEGEND, STORY_LEGEND_PATH } from './storyLegend.js';
import { bookTimes, bookVoices, bookWords } from '../../systems/adventure/storyBook.js';
import { voiceLines } from '../../systems/adventure/storyVoice.js';
import { STORY_VOICES } from './storyVoices.js';
import { readLines } from '../../systems/adventure/storyWords.js';

export const STORY_PATH = 'assets/adventure/story';

// The characters the shots can use. `frames`: pictures played in a loop at `fps`. `feet`, `middle`:
// where the character stands in its picture (its feet's row and its middle's column, in pixels).
// `scale`: its size in the painting, against its picture. `breathe`: how much it stretches up as it
// breathes, standing still (of its height), and `hop`: how high it hops as it changes pose, for one
// that moves less than the others (AdventureStoryScene's CAST_BREATHE and HOP). `run`: steps a second, for a character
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
  // Pix and Sidi running, from the owner's running-sprite-3.png: 6 drawn frames each (cut by
  // tools/story-characters.mjs, which prints their feet and middle), played slower than the game's
  // run, as the owner chose. The drawings have the steps in them, so no made-up hop (`run`).
  'pix-run': {
    frames: [1, 2, 3, 4, 5, 6].map((i) => `${STORY_PATH}/characters/pix-run-${i}.png`),
    fps: 9,
    feet: 328,
    middle: 203,
    scale: 0.35,
  },
  'sidi-run': {
    frames: [1, 2, 3, 4, 5, 6].map((i) => `${STORY_PATH}/characters/sidi-run-${i}.png`),
    fps: 9,
    feet: 380,
    middle: 213,
    scale: 0.32,
  },
  // Pix and Sidi in wonder, still, from the owner's drawing (wander.png, cut apart by
  // tools/story-characters.mjs), both facing right: listening to the wizard. Middle: between
  // their feet.
  'pix-wonder': { frames: [`${STORY_PATH}/characters/pix-wonder.png`], feet: 400, middle: 157, scale: 0.4 },
  // Pix standing and talking, from the owner's talking drawing (talking.png, cut apart by
  // tools/story-characters.mjs): the first shot's Pix, in the story's drawn style (owner, 2026-12-26:
  // the game's idle sprite, \`pix\`, didn't match it). As tall as that one stood (180 px).
  'pix-talk': { frames: [`${STORY_PATH}/characters/pix-talk.png`], feet: 400, middle: 152, scale: 0.45 },
  'sidi-wonder': { frames: [`${STORY_PATH}/characters/sidi-wonder.png`], feet: 400, middle: 190, scale: 0.45 },
  // Sidi with the wizard's flying pack on her back (the owner's sidi-pack.png), proud: the end of
  // the gift. Middle: between her feet, like her wonder pose, so she stays on her spot.
  'sidi-pack': { frames: [`${STORY_PATH}/characters/sidi-pack.png`], feet: 400, middle: 162, scale: 0.45 },
  // The old wizard, in the owner's four poses (each drawn alone, all at one size, prepared by
  // tools/story-characters.mjs, which prints their feet and middle). A shot starts him in one and
  // changes to others with its cast's `poses`. All face left, to the visitors. He's big, so he
  // breathes much less than Pix and Sidi, and doesn't hop when he changes pose (the owner found
  // him moving too much).
  ...Object.fromEntries(Object.entries({
    telling: [621, 210], magic: [623, 279], welcome: [621, 305], give: [627, 295],
  }).map(([pose, [feet, middle]]) => [`wizard-${pose}`, {
    frames: [`${STORY_PATH}/characters/wizard-${pose}.png`], feet, middle, scale: 0.56, breathe: 0.004, hop: 0,
  }])),
};

// Who speaks in the story's dialog box: their name on its label, in their colour (Pix's red scarf,
// Sidi's teal jacket).
export const STORY_SPEAKERS = {
  pix: { name: 'Pix', color: 0xd2453a },
  sidi: { name: 'Sidi', color: 0x1f9c90 },
  // A stand-in name until the owner names him; his robe's deep blue.
  wizard: { name: 'Wizard', color: 0x3448a8 },
  // His ragged coat's purple.
  rocco: { name: 'Rocco', color: 0x8a3c9c },
};

// Each shot. `painting`: its layers' folder under STORY_PATH/opening, cut from one of the owner's
// paintings (data/adventure/storyPaintings.js). `seconds`: how long it lasts.
// `camera`: its moves (storyParallax.js cameraAt): keep x within ±150 and y within ±60 at zoom 1,
// or a layer's edge shows (the tests check); `pan` turns it to travel across the painting, `tilt`
// up and down (positive looks lower).
// `cast`: who stands where (x, y: their feet; `height` in painting pixels, else the character's
// own scale), facing `flip` for left, with `dust` kicked up behind their feet; or who runs along a
// `path`
// ([{ t, x, y, height }]: their feet at t seconds, and how tall they are there, in painting pixels,
// smaller further away; a runner shows up at its first key, fading in, so start it behind something
// near). `sparkles`: floating motes of light, `count` of them in `color`. `glows`: soft
// pulsing lights (the rune stone's runes), each may `flare` up brighter and bigger at `t` over
// `seconds`, light up only `from` a time, and move with a `ground` spot [x, y] (its holder's feet).
// `poses`: when drawn characters change pose ([{ t, pose }], storyPaintings.js `drawn`); a cast
// member's own `poses` ([{ t, who }]) change it to another picture, standing on the same spot.
// `water`: { flow: [x, y] }, the way the painting's water runs, to make it ripple (storyPaintings.js
// `water` finds it). `haze`: { color, alpha, top, bottom }, a haze over the farthest layer, from
// none at painting row `top` to `alpha` at `bottom`. `smoke`: { on, chimneys }, puffs rising from
// each chimney [x, y] of the object or placed picture `on`. `petals`: { count, color, area, near },
// falling from the top of `area` ([left, top, width, height]). `birds`: { count, area }, crossing
// the far sky. `falls`: waterfalls ({ left, right, top, foot }), with streaks running down them,
// mist and spray at their foot (storyLife.js).
// `words`: the line shown under the shot (narration), or lines that change ([{ t, text, who }]: `who`
// speaks it, from STORY_SPEAKERS, or none for narration), in the dialog box (storyWords.js).
// The wizard's room, before his book: he welcomes Pix and Sidi as they run in (ROOM_WELCOME), then
// says he'll show them his book (ROOM_BOOK). His staff calls the book as he says "my old book"
// (its line, ROOM_BOOK's second), and it flies for BOOK_FLIGHT seconds to float before them; the
// camera moves in on it as he finishes, and the shot fades out ROOM_END after his last word.
// Times come from how long his lines take to read (storyWords.js readLines), until his recorded
// voice gives the real ones.
const ROOM_WELCOME = readLines('wizard', [
  'Come in, my little ones, come in!',
  "There's room for you both beside the fire.",
  'Make yourselves comfortable.',
  'Tonight, I have a most extraordinary tale to tell.',
], 1);
const ROOM_BOOK = readLines('wizard', [
  "Ah, I see you're curious!",
  'Then let me show you something very special: my old book.',
  'Its pages hold a secret older than this kingdom itself,',
  'hidden for centuries.',
], ROOM_WELCOME.end + 0.4);
const BOOK_CALLED = ROOM_BOOK.lines[1].t + 2.6;
const BOOK_FLIGHT = 2.4;
const BOOK_LANDS = BOOK_CALLED + BOOK_FLIGHT;
const ROOM_END = 1.6;
const ROOM_SECONDS = Math.max(ROOM_BOOK.end, BOOK_LANDS + 2) + ROOM_END;
// Back in the room after the legend: the news, in the owner's recording (storyVoices.js), from when
// he rises with his staff (NEWS_START), its words changing at the voice's pauses; the shot holds
// NEWS_END seconds after it ends.
const NEWS_START = 1.6;
const NEWS = voiceLines('wizard', [
  'But now, my little ones...',
  'something extraordinary has happened.',
  'Tonight, the ancient rune stone has awakened.',
  'Its forgotten symbols are shining once more.',
  'And hidden within its glow...',
  'the first piece of the golden crown has been found!',
  'The old legend is beginning again...',
], STORY_VOICES.news, NEWS_START);
const NEWS_END = 2;
const NEWS_SECONDS = NEWS.end + NEWS_END;
// Then, far away, the one who found it: Rocco, in the autumn ruins, holding up the piece, his dream
// of the throne glowing beside him. Only the viewer sees him: Pix and Sidi never learn who it was.
// The camera starts close on him and the piece (the discovery), then turns slowly to his dream (the
// reveal), and the shot fades out PIECE_END after his last word.
const PIECE_START = 1.4;
const PIECE = readLines('rocco', [
  'Ha! The first piece is mine!',
  'Six more... and the whole kingdom will bow to King Rocco!',
], PIECE_START);
const PIECE_TURN = 4.5;
const PIECE_END = 2.4;
const PIECE_SECONDS = Math.max(PIECE.end, PIECE_TURN + 4) + PIECE_END;
// Back in the wizard's room: Pix and Sidi decide to find the other pieces first, though they don't
// know who has the first; then the wizard gives Sidi his flying pack. Each speaker's lines follow the
// last one's, DECIDE_GAP apart (said, below).
const DECIDE_START = 1.2;
const DECIDE_GAP = 0.4;
const said = (lines, from) => lines.reduce((before, [who, text]) => {
  const next = readLines(who, [text], before.end + (before.lines.length ? DECIDE_GAP : 0));
  return { lines: [...before.lines, ...next.lines], end: next.end };
}, { lines: [], end: from });
const DECIDE = said([
  ['sidi', 'But who found it? The stone doesn\'t say...'],
  ['pix', 'Whoever it is, we can\'t let them find all seven!'],
  ['sidi', 'Then we\'ll find the other pieces first!'],
  ['pix', 'Together!'],
  ['wizard', 'Brave words, little ones. Then you will need some help.'],
  ['wizard', 'Sidi, this is for you: my old flying pack.'],
], DECIDE_START);
// The gift: as he says it, the wizard holds out his open palms (his give pose: his staff's crystal
// moves with it), and the pack glows into being above them PACK_SHOWS later, floats there, then
// flies to Sidi (PACK_FLIGHT) and fades into her back, where her pose with it takes over (a hop).
// His last words wait for it to land, PACK_WAIT after; Sidi thanks him (a stand-in line).
const GIFT_LINE = DECIDE.lines.at(-1).t;
const PACK_SHOWS = GIFT_LINE + 1.4;
const PACK_FLIES = PACK_SHOWS + 1.2;
const PACK_FLIGHT = 2;
const PACK_LANDS = PACK_FLIES + PACK_FLIGHT;
const PACK_WAIT = 0.5;
const THANKS = said([
  ['wizard', 'It will carry you where paws cannot climb.'],
  ['sidi', 'Thank you! I\'ll keep it safe, I promise!'],
], Math.max(DECIDE.end + DECIDE_GAP, PACK_LANDS + PACK_WAIT));
// The camera is on the two friends while they talk, and turns to take in the wizard as he speaks.
const DECIDE_WIZARD = DECIDE.lines.find((line) => line.who === 'wizard').t;
const DECIDE_END = 2.4;
const DECIDE_SECONDS = THANKS.end + DECIDE_END;

export const STORY_SHOTS = {
  'village-day': {
    painting: 'village-day',
    seconds: 10,
    camera: [
      { t: 0, x: -140, y: 10, zoom: 1, push: 0 },
      { t: 10, x: 120, y: -20, zoom: 1.05, push: 0.15 },
    ],
    cast: [
      { who: 'pix-talk', x: 600, y: 745 },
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
    cast: [{ who: 'pix-talk', x: 760, y: 740 }],
    sparkles: { count: 44, color: 0xffc46b },
    glows: [{ x: 1236, y: 525, radius: 120, color: 0x6fe8ff }],
    words: '...but that evening, Pix was alone.',
  },
  // After the rune stone shines, Sidi leads Pix through the village to the old wizard's house.
  'way-to-the-wizard': {
    painting: 'way-to-the-wizard',
    seconds: 10.5,
    camera: [
      // One smooth move with a reason for each part (the owner's guide): it opens high on the sky,
      // the castle and the village roofs (where we are); comes down to the bridge and the stream as
      // it turns; tracks along the path to Pix and Sidi, with room ahead of them; and ends moving
      // in on the wizard's glowing door, where the next shot begins. The middle keys are passed
      // through without stopping. x walks it too, so near things slide faster: the depth.
      { t: 0, pan: -275, tilt: -70, x: -90, zoom: 1.18 },
      { t: 3.5, pan: -40, tilt: 10, x: -30, zoom: 1.16, through: true },
      { t: 7, pan: 210, tilt: 40, x: 50, zoom: 1.2, push: 0.04, through: true },
      { t: 10.5, pan: 380, tilt: 0, x: 80, zoom: 1.32, push: 0.1 },
    ],
    // They come running down the far path from the hills, small and far away when the shot opens,
    // growing as they come nearer (the owner's wish), then along the stones to the wizard's steps,
    // Sidi in front (she knows the way); the camera comes down to them and follows. Their size
    // follows the distance: as tall as their height at row 600, in proportion to how far below the
    // horizon (row 400) their feet are. Their paths start before the shot, so they're already running.
    cast: [
      {
        who: 'pix-run',
        dust: true,
        path: [
          { t: -0.5, x: 862, y: 494, height: 56 },
          { t: 1.8, x: 920, y: 500, height: 62 },
          { t: 5, x: 1045, y: 518, height: 71 },
          { t: 9, x: 1150, y: 600, height: 120 },
          { t: 10.5, x: 1215, y: 603, height: 121 },
        ],
      },
      {
        who: 'sidi-run',
        dust: true,
        path: [
          { t: -0.5, x: 900, y: 497, height: 60 },
          { t: 2.5, x: 1045, y: 518, height: 73 },
          { t: 6.5, x: 1180, y: 600, height: 124 },
          { t: 10.5, x: 1440, y: 598, height: 123 },
        ],
      },
    ],
    sparkles: { count: 40, color: 0xfff4c2 },
    glows: [{ x: 1552, y: 410, radius: 70, color: 0xffd27a }],
    // The stream runs from the water wheel at the left down to the right.
    water: { flow: [1, 0.3] },
    // A soft blue-white haze over the far hills, strongest where they meet the meadow: far things
    // look paler, so the village stands out in front of them.
    haze: { color: 0xe4edf5, alpha: 0.3, top: 120, bottom: 470 },
    // Smoke from the village's chimneys (the left house, the second house, the middle and the
    // right cottage), petals from the pink tree at the top left, birds over the far hills.
    smoke: { on: 'village', chimneys: [[115, 228], [348, 350], [718, 338], [1121, 323]] },
    petals: { count: 14, color: 0xf7b3cc, area: [0, 20, 560, 160], near: 0.45 },
    birds: { count: 3, area: [380, 120, 900, 130] },
    // The water wheel's fall and the stream's, with streaks, mist and spray.
    falls: [
      { left: 506, right: 566, top: 456, foot: 518 },
      { left: 1225, right: 1345, top: 648, foot: 712 },
    ],
    words: 'Sidi knew the way: the old wizard lived at the edge of the village.',
  },
  'talking-at-the-rune': {
    painting: 'talking-at-the-rune',
    seconds: 12,
    // The owner's guide: a still camera while they talk; when the stone shines (a discovery), a
    // slow move in on it and them, then still again for their wonder.
    camera: [
      { t: 0, pan: 40, tilt: 55, zoom: 1.08 },
      { t: 5, pan: 40, tilt: 55, zoom: 1.08 },
      { t: 7.5, pan: 130, tilt: 75, zoom: 1.16, push: 0.06 },
      { t: 12, pan: 130, tilt: 75, zoom: 1.16, push: 0.06 },
    ],
    cast: [],
    // They talk; the stone shines out; they turn to it in wonder.
    poses: [{ t: 5.6, pose: 'wonder' }],
    sparkles: { count: 36, color: 0xfff4c2 },
    glows: [{ x: 1256, y: 565, radius: 130, color: 0x6fe8ff, flare: { t: 5, seconds: 0.8 } }],
    words: [
      { t: 0, who: 'pix', text: 'So, Sidi, what does your old map say?' },
      { t: 5.6, who: 'sidi', text: 'Pix, look! The rune stone is shining!' },
    ],
  },
  // Inside the wizard's house: Pix and Sidi run in, and he welcomes them by the fire (the owner's
  // guide: development). "Let me show you": he points, his staff's crystal glows, and his old book
  // glows out of the shelf behind him and flies to float before them. The camera moves in on it
  // (a discovery), and the shot fades to black into the book (the-legend-book).
  'the-legend': {
    painting: 'wizard-room',
    seconds: ROOM_SECONDS,
    fade: { out: 0.9 },
    // Still while they come in and while he talks; then in on the floating book, till it fills the
    // middle of the screen as the book shot's closed book does at its start.
    camera: [
      { t: 0, pan: 0, tilt: 50, zoom: 1.06 },
      { t: BOOK_LANDS + 0.5, pan: 0, tilt: 50, zoom: 1.06 },
      { t: ROOM_SECONDS - 0.2, pan: 138, tilt: 45, zoom: 1.6 },
      { t: ROOM_SECONDS, pan: 138, tilt: 45, zoom: 1.6 },
    ],
    // Pix and Sidi run in from the left (from behind the table at the front), Sidi first, and stop
    // on the rug in front of him; then they stand still in wonder and listen, breathing (the owner's
    // wish). He sits in his armchair at the right, telling, his finger up.
    cast: [
      {
        who: 'sidi-run',
        path: [{ t: 0, x: 40, y: 704, height: 165 }, { t: 2.3, x: 800, y: 694, height: 165 }],
        poses: [{ t: 2.3, who: 'sidi-wonder', height: 172 }],
      },
      {
        who: 'pix-run',
        path: [{ t: 0.4, x: 40, y: 712, height: 140 }, { t: 2.6, x: 610, y: 700, height: 140 }],
        poses: [{ t: 2.6, who: 'pix-wonder', height: 160 }],
      },
      { who: 'wizard-telling', x: 1300, y: 702 },
    ],
    // His book: it glows out of the top shelf behind him, lifts, and flies in an arc to float over
    // the rug between them, glowing (storyFlight.js). `ground`: the rug below where it floats.
    flying: [{
      picture: `${STORY_LEGEND_PATH}/closed.png`,
      ground: [1025, 650],
      glow: { color: 0xffd98a, radius: 110 },
      path: [
        { t: BOOK_CALLED, x: 1231, y: 326, width: 32 },
        { t: BOOK_CALLED + 0.6, x: 1200, y: 290, width: 50, through: true },
        { t: BOOK_CALLED + 1.4, x: 1110, y: 300, width: 82, through: true },
        { t: BOOK_LANDS, x: 1025, y: 470, width: 110 },
      ],
    }],
    // A sparkle of magic as the book glows out of its shelf (data/adventure/sounds.js).
    // The wizard's welcome, recorded, as his first words show (data/adventure/recordings.js).
    sounds: [{ t: ROOM_WELCOME.lines[0].t, sound: 'wizardWelcome' }, { t: BOOK_CALLED, sound: 'storyMagic' }],
    sparkles: { count: 30, color: 0xffd9a0 },
    glows: [
      // The fire's warm light, and the crystal ball's on the mantel.
      { x: 885, y: 520, radius: 140, color: 0xffa040 },
      { x: 1000, y: 245, radius: 50, color: 0x6fe8ff },
      // His staff's crystal, as he calls the book: it lights up and flares.
      { x: 1419, y: 437, ground: [1300, 702], radius: 55, color: 0x6fe8ff, from: BOOK_CALLED - 0.3, flare: { t: BOOK_CALLED - 0.2, seconds: 0.8 } },
    ],
    words: [...ROOM_WELCOME.lines, ...ROOM_BOOK.lines],
  },
  // The wizard's legend, told from his old book (storyLegend.js; AdventureStoryBookScene plays a
  // shot with `book`): its length and words come from its pages.
  'the-legend-book': {
    book: STORY_LEGEND,
    seconds: bookTimes(STORY_LEGEND).seconds,
    words: bookWords(STORY_LEGEND),
    voices: bookVoices(STORY_LEGEND),
  },
  // Back in the wizard's room after the legend (it fades in from black): the book flies back to its
  // shelf, and he rises with his staff for the news, its crystal flaring, as the camera moves in on
  // him slowly.
  'the-news': {
    painting: 'wizard-room',
    seconds: NEWS_SECONDS,
    fade: { in: 0.8, out: 0.8 },
    camera: [
      { t: 0, pan: 0, tilt: 50, zoom: 1.06 },
      { t: 2.2, pan: 0, tilt: 50, zoom: 1.06 },
      { t: 5, pan: 70, tilt: 55, zoom: 1.14, push: 0.05 },
      { t: NEWS_SECONDS, pan: 70, tilt: 55, zoom: 1.14, push: 0.05 },
    ],
    // Pix and Sidi where they stopped to listen; he sits, then rises with his staff.
    cast: [
      { who: 'sidi-wonder', x: 800, y: 694, height: 172 },
      { who: 'pix-wonder', x: 610, y: 700, height: 160 },
      { who: 'wizard-telling', x: 1300, y: 702, poses: [{ t: NEWS_START, who: 'wizard-magic' }] },
    ],
    // The magic falling away as the book flies home.
    sounds: [{ t: 0.1, sound: 'storyMagicBack' }],
    flying: [{
      picture: `${STORY_LEGEND_PATH}/closed.png`,
      ground: [1025, 650],
      glow: { color: 0xffd98a, radius: 110 },
      away: true,
      path: [
        { t: 0, x: 1025, y: 470, width: 110 },
        { t: 0.8, x: 1120, y: 290, width: 80, through: true },
        { t: 1.5, x: 1231, y: 326, width: 32 },
      ],
    }],
    sparkles: { count: 30, color: 0xffd9a0 },
    glows: [
      { x: 885, y: 520, radius: 140, color: 0xffa040 },
      { x: 1000, y: 245, radius: 50, color: 0x6fe8ff },
      // His staff's crystal, held high as he rises: it lights up and flares (the news).
      { x: 1183, y: 392, ground: [1300, 702], radius: 70, color: 0x6fe8ff, from: 1.6, flare: { t: 1.7, seconds: 1 } },
    ],
    words: NEWS.lines,
    voices: [{ t: NEWS_START, name: 'news', seconds: STORY_VOICES.news.seconds }],
  },
  // Rocco with the first piece (see PIECE above). Glows: the piece flaring as he lifts it, the
  // round stone's runes, the gold in the chest, and his dream, which swells as the camera reaches it.
  'piece-found': {
    painting: 'piece-found',
    seconds: PIECE_SECONDS,
    fade: { in: 0.8, out: 1 },
    // Rocco is painted into the picture, and moves with it.
    cast: [],
    camera: [
      { t: 0, pan: -150, tilt: 60, zoom: 1, push: 0.04 },
      { t: PIECE_TURN - 1.5, pan: -150, tilt: 60, zoom: 1, push: 0.04 },
      // Wide enough at the end for the dream's crown at the top and Rocco's feet above the words.
      { t: PIECE_TURN + 3.5, pan: 40, tilt: -13, zoom: 0.85 },
      { t: PIECE_SECONDS, pan: 48, tilt: -13, zoom: 0.85 },
    ],
    sparkles: { count: 40, color: 0xffc860 },
    glows: [
      { x: 868, y: 255, radius: 120, color: 0xffd060, flare: { t: 0.6, seconds: 1.4 } },
      { x: 350, y: 390, radius: 190, color: 0x5fc8ff },
      { x: 245, y: 660, radius: 70, color: 0xffb040 },
      { x: 1390, y: 260, radius: 260, color: 0xff9a40, flare: { t: PIECE_TURN + 2.5, seconds: 2 } },
    ],
    words: PIECE.lines,
  },
  // Pix and Sidi decide, and the wizard gives Sidi his flying pack (see DECIDE above), in his room
  // as the news left it: the friends still wondering, the wizard standing with his staff. The
  // opening ends here, fading out.
  'the-decision': {
    painting: 'wizard-room',
    seconds: DECIDE_SECONDS,
    fade: { in: 0.8, out: 1.4 },
    camera: [
      { t: 0, pan: -230, tilt: 100, zoom: 1.3 },
      { t: DECIDE_WIZARD - 1.2, pan: -220, tilt: 100, zoom: 1.32 },
      { t: DECIDE_WIZARD + 1.2, pan: 0, tilt: 50, zoom: 1.06 },
      { t: DECIDE_SECONDS, pan: 0, tilt: 50, zoom: 1.06 },
    ],
    cast: [
      { who: 'sidi-wonder', x: 800, y: 694, height: 172, poses: [{ t: PACK_LANDS, who: 'sidi-pack', height: 172 }] },
      { who: 'pix-wonder', x: 610, y: 700, height: 160 },
      { who: 'wizard-magic', x: 1300, y: 702, poses: [{ t: GIFT_LINE, who: 'wizard-give' }] },
    ],
    // The pack: it glows into being above his palms, floats, then flies in an arc to Sidi's back.
    sounds: [{ t: PACK_SHOWS, sound: 'storyMagic' }],
    flying: [{
      picture: `${STORY_PATH}/characters/fly-pack.png`,
      ground: [800, 694],
      glow: { color: 0x6fe8ff, radius: 90 },
      into: true,
      path: [
        // Just above his open palms in his give pose, growing as it glows into being.
        { t: PACK_SHOWS, x: 1150, y: 505, width: 70 },
        { t: PACK_FLIES, x: 1150, y: 485, width: 120 },
        { t: PACK_FLIES + PACK_FLIGHT * 0.5, x: 975, y: 420, width: 100, through: true },
        { t: PACK_LANDS, x: 772, y: 592, width: 60 },
      ],
    }],
    sparkles: { count: 30, color: 0xffd9a0 },
    glows: [
      { x: 885, y: 520, radius: 140, color: 0xffa040 },
      { x: 1000, y: 245, radius: 50, color: 0x6fe8ff },
      // His staff's crystal, in his magic pose, then in his give pose (it moves with the pose).
      { x: 1183, y: 392, ground: [1300, 702], radius: 70, color: 0x6fe8ff, until: GIFT_LINE },
      { x: 1377, y: 440, ground: [1300, 702], radius: 70, color: 0x6fe8ff, from: GIFT_LINE },
    ],
    words: [...DECIDE.lines, ...THANKS.lines],
  },
};

// The opening, shot after shot, as the game plays it (systems/adventure/AdventureStoryRun.js): the
// first time the adventure's first level is opened, and from the home screen's Story button. The
// village, the rune stone shining, the way to the wizard, his room and his book, the news, Rocco
// with the first piece, and the friends deciding. (village-evening, from the first story, where
// Pix was left alone, isn't part of it.)
export const STORY_OPENING = [
  'village-day', 'talking-at-the-rune', 'way-to-the-wizard',
  'the-legend', 'the-legend-book', 'the-news', 'piece-found', 'the-decision',
];

// The opening's music (systems/adventure/AdventureStoryRun.js): each recorded tune
// (data/adventure/recordings.js) and the shots it plays over. It starts with the first of them, fades
// out (`fadeOut` seconds) at a shot that isn't one of them, or when the story's over or skipped.
export const STORY_MUSIC = [
  // The owner's village tune: their 33 s, for the 32.5 s of the three village shots.
  { tune: 'story-village', shots: ['village-day', 'talking-at-the-rune', 'way-to-the-wizard'], fadeOut: 1.5 },
  // The owner's legend tune (2026-12-26), under the wizard's book as its pages turn.
  { tune: 'story-legend', shots: ['the-legend-book'], fadeOut: 1.5 },
];

// The opening's sounds that go on (data/adventure/recordings.js ADVENTURE_SOUNDS), and the shots
// they're heard in, as for STORY_MUSIC: each fades in at the first of them and out at a shot that
// isn't one of them. The fire crackles all through the wizard's room (the owner's, 2026-12-26),
// his book told by it too; not while the piece is found far away.
export const STORY_AMBIENCE = [
  { sound: 'fireplace', shots: ['the-legend', 'the-legend-book', 'the-news', 'the-decision'] },
];
