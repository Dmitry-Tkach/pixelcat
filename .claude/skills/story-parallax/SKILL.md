---
name: story-parallax
description: How to make and fix the adventure's parallax story shots (the opening, and any later story scene) from the owner's ChatGPT paintings and character drawings, in this project's own pipeline (tools/story-layers.mjs, AdventureStoryScene, story-preview.html). Use it whenever the owner adds a painting or character picture for the story, asks for a new shot, a camera move, characters in a scene, poses, or reports something wrong in a story scene (tearing, doubles, holes, a character in the wrong place, the parallax looking wrong), and when writing ChatGPT prompts for story paintings.
---

# Story parallax shots

A shot is one of the owner's paintings, cut into layers by distance, with a slow camera move,
characters standing in it, sparkles, glows and words. Near layers slide and grow more than far
ones, so the flat painting looks deep, like a "magical parallax fairytale" video. The owner chose
this mix: ChatGPT paints the places whole, the characters come as separate PNG drawings (or are cut
out of the painting), and the magic is done in code. No AI image-to-video.

Write to the owner in short, plain sentences. No browser without asking (AGENTS.md). Preview
pictures go in `images/story/opening/preview/`, never only in a temp folder.

## The owner's standard comes first

**Read `images/story/opening/Parallax_Storytelling_Claude_Guidelines.pdf` before planning a scene.**
It is the owner's own master guide, and it wins over anything below. Its core: *composition first,
animation second*: a shot must work as a still picture, and stay believable as the camera moves.

Before any new scene, follow its order, and show the owner the plan in plain words before art or
code:
1. The story: what the shot is for, its main event, its feeling, how it starts and ends.
2. The composition: the one focal point; characters and the key object on the thirds (a character
   on the left third, the building on the right third, open space between); foreground framing at
   the edges only; lines that lead the eye (a path, a river, the characters' gaze); empty space for
   the action and the words.
3. The camera, with a reason for every move:
   - **still** for talking and feelings;
   - **zoom in** for a discovery or a strong reaction;
   - **zoom out** to show size or a threat;
   - **pan** to reveal a place;
   - **tracking** to follow a journey, leaving space ahead;
   - **shake** only for impacts, short.
   Plan the start, the end and the middle positions, and check all three.
4. The depth layers, and what moves on its own (water, smoke, birds, leaves, fire) versus what is
   fixed in the world (houses, bridges, ground, shadows) versus what is on the screen (the words).
5. Light and atmosphere, each effect with a story purpose.
6. Only then art prompts or code.

The opening follows its story order:
1. establishing: the village;
2. introduction: Pix and Sidi talk;
3. discovery: the rune stone shines;
4. reaction: their wonder;
5. movement: the run to the wizard;
6. transition: the wizard's door;
7. development: the legend.

The owner's choices so far, within the guide:
- In the run to the wizard, Pix and Sidi run along the stone path to the wizard's steps, with the
  owner's drawn run (running-sprite-3.png, 6 frames, 9 a second: the owner wanted it slower), and the
  camera follows (owner's choice, 2026-12-06).
- Characters must stand clear of the words band (its bottom 92 screen pixels).

## The files

| What | Where |
|---|---|
| Paintings and how each is cut | `src/data/adventure/storyPaintings.js` (`STORY_PAINTINGS`, `STORY_SPLITS`) |
| Shots and characters | `src/data/adventure/storyOpening.js` (`STORY_SHOTS`, `STORY_CHARACTERS`) |
| Camera maths, no Phaser | `src/systems/adventure/storyParallax.js` |
| The scene that plays a shot | `src/scenes/AdventureStoryScene.js` |
| Cut a painting into layers | `node tools/story-layers.mjs <painting>` |
| Prepare character pictures | `node tools/story-characters.mjs` |
| Where the layer splits run | `node tools/story-cuts.mjs <painting> [splits] [--box name=l,t,r,b]` |
| Frames of a shot, no browser | `node tools/story-frame.mjs <shot> [seconds ...]` |
| Tests | `tests/adventure-story-parallax.test.js` (in `npm test`) |
| The owner's preview | `http://localhost:5173/story-preview.html?shot=<shot>` (dev server) |

The owner's art is in `images/story/opening/` (never overwrite or delete it). Prompts go in
`prompts/` (git-ignored).

## Making a new shot, step by step

1. **Look at the picture first.** Its size and aspect, whether it has a real alpha channel (read the
   alpha, don't trust the look: a "glow" round a character may be colour in fully see-through
   pixels, which is fine), whether characters are painted into it, and what in it must move as one.
2. **Add the painting** to `STORY_PAINTINGS` (`from`, and `cutOut`, `behind`, `drawn`, `sizes`,
   `splits` as needed, see below). Cut it: `node tools/story-layers.mjs <name>`.
3. **Check the splits** with `node tools/story-cuts.mjs <name>` and look at the picture. Every split
   must run only through open ground, sky or haze. If one crosses an object, set the painting's own
   `splits` (next section) and cut again. Do this before anything else: it is the most common fault.
4. **Add the shot** to `STORY_SHOTS`: camera, cast, poses, sparkles, glows, words.
5. **Check the frames**: `node tools/story-frame.mjs <shot> 0 <middle> <end>`, plus the times
   where something changes (a pose, a flare). Look at each for the faults listed under "Checks".
6. `npm test` and `npx vite build`, then commit by file name on the story branch.
7. Tell the owner what they'll see, the preview link, the picture files, and what you didn't check
   (the browser).

## Splits: where the layers part

The depth model gives each pixel a nearness, 0 (sky) to 255 (nearest). Each split starts a nearer
layer, with a soft edge of ±3 levels. **A split through an object cuts it in two: its halves slide
apart, and each layer keeps a copy of the other half behind it, so the object shows twice.** The
owner saw this as "the building doubles" and "the bridge parallax looks wrong".

- Measure the objects: `node tools/story-cuts.mjs <name> --box house=l,t,r,b --box bridge=...`
  prints each box's depths (5th, 25th, 50th, 75th, 95th in a hundred). A split between the 95th of
  what's behind and the 5th of what's in front misses both.
- Thin things against the sky (windmill sails, lamp tops, flag poles) read as far away. A split
  between them and their body tears them off.
- Objects in a village often overlap in depth (houses 6-33, well-house 28-45, bridge 38-115). Then
  no split above the ground is safe: let the whole village move as one layer, and part only the
  near ground and the front flowers (way-to-the-wizard: `splits: [125, 205]`). The camera's pan
  gives the travel; the near layers still give depth.
- Cutting through open ground is fine: the tool keeps the painting's own pixels where a surface
  goes on (`continuedSurface`), so no seam shows.
- Tree leaves at the picture's top corners usually get cut; they are at the edge and soft. Mention
  it, don't chase it.
- **Rooms** (wizard-room): a round room's back wall, staircase and armchair overlap in depth, so
  the room moves as one, and only the things at the front edges part from it (`splits: [100]`).
  A room needs little parallax: its shots are mostly still, for talking.
- The cut-out model (isnet-anime) only finds characters. It cannot cut out a bridge or a house.
- **Objects of their own** (way-to-the-wizard's village): the owner brushes the objects out of the
  painting in ChatGPT (a brush edit, not a new picture; prompts/story/parallax/05-way-layers.md).
  The empty picture becomes `from`, and `objects: { name: 'picture with them' }` cuts each object
  where the two pictures differ (local colour and detail, so a slight change of light across the
  edit isn't taken for an object). It moves with the band its ground is in, and real painting shows
  behind it. Check the cut with a picture of `object-<name>.webp` on magenta: it should hold whole
  objects only. A redrawn picture (the stream moved, the path changed) can't give an object: only
  a brush edit can.
- **Props** (way-to-the-wizard's bridge): a thing ChatGPT drew alone on a see-through background,
  placed into the painting with `props: { name: { from, left, top, width, ground: [x, y] } }`.
  ChatGPT's "transparent" pictures are ~90% solid with a faint haze: the tool clears the haze and
  makes the rest solid (PROP_FAINT, PROP_SOLID). `ground` is a spot it stands on, in the middle of
  its footing: it moves with that spot's band, so pick one whose band also holds both its ends
  (check with story-cuts `--box`). Try the placement first by compositing on the painting.

## Characters

Three ways to put characters in a shot:

1. **Painted into the picture, with the owner's drawings over them** (talking-at-the-rune):
   `cutOut: { who: [left, top, width, height] }` boxes round each painted figure, `behind`: the same
   place painted without them (shown behind as the layers part), `drawn: { pose: file }`: the owner's
   drawings of all of them alone, one file per pose (left to right as in the painting), fitted over
   the painted ones (as tall, feet on the painted feet). `sizes: { who: 0.82 }` scales one against
   the painted size (the owner found Sidi too tall). A shot switches pose with
   `poses: [{ t, pose }]`, with a small hop that hides the swap.
2. **Separate pictures standing in the painting** (village-day, way-to-the-wizard): a
   `STORY_CHARACTERS` entry (frames, `feet` row, `middle` column, `scale`), prepared by
   `tools/story-characters.mjs` (it also cuts a drawing of several characters apart, like
   `run.png`). In the shot's `cast`: `{ who, x, y }` at their feet, `height` in painting pixels,
   `flip` to face left. Put their feet on open ground, clear of bridges, posts and fences, and size
   them against nearby things (a door, a barrel): smaller further away.
3. **Running along a path**: `path: [{ t, x, y, height }]` at an even pace. With drawn run frames
   (an animation sheet, a row per character, cut by `SHEETS` in `tools/story-characters.mjs`, which
   prints the feet and middle), leave `run` out; `run` adds a made-up hop and lean for a single
   drawing. Start the path before 0 s so they're already running when the shot opens.

4. **Changing pose while standing** (the-legend's wizard): the owner draws each pose alone, all at
   one size; `POSES` in `tools/story-characters.mjs` keeps them at one `scale` (so the character
   doesn't grow or shrink) and prints each one's feet and middle (the body's, not the staff's). Each
   pose is its own `STORY_CHARACTERS` entry with the same `scale`; the cast entry starts in one
   (`who`) and changes with `poses: [{ t, who }]`, on the same spot, with a small hop.

A runner can stop and stand (the-legend: Pix and Sidi run in, then listen): its `path` ends, and a
pose `{ t, who, height }` at that time swaps the run frames for a still picture (no hop for a
runner). Any character standing still in a single picture breathes (CAST_BREATHE in the scene);
the frame tool leaves breathing out.

A glow on something a character holds (the wizard's staff crystal) takes `ground: [x, y]`, the
holder's feet, to move with them, and `from` to light up only when the pose changes; `until` puts
it out (when the holder changes to a pose where the thing is elsewhere: give it two glows).

Things flying by magic (`flying`, storyFlight.js): the book off its shelf and back (`away`), and
the wizard's flying pack from his palms into Sidi's back (`into`: it fades in at its start and out
at its end, where her pose with the pack takes over).

A character is drawn just in front of the layer under its feet. Nearer layers leave its shape
empty, so if its feet's layer changes (new splits), it still isn't covered by a blurry fill.

## The camera

Keys `{ t, pan, tilt, x, y, zoom, push }`, eased between (two equal keys hold it still):
- **pan**: the camera turns. Every layer slides the same, so it can travel across the whole
  painting. Use it to go somewhere (from the market to the wizard's house).
- **tilt**: the same, up and down (positive looks lower): to lift the characters clear of the words
  band, or to show more sky.
- **x, y**: the camera walks. Near layers slide much more than far ones. This is the depth; keep it
  small next to a pan (±60), or near layers run out of picture while far ones barely move.
- **zoom**: a little zoom-in (1.1-1.16) gives room to pan and move.
- **push**: moving in; near things grow more.
- **through: true** on a key: the camera passes through it without stopping (a smooth curve through
  the keys either side), so several keys make one flowing move. Without it, the camera eases into
  each key and stops there: right for "move, then hold still while they talk".

The tests fail if a whole-picture layer's edge shows at any time: when they do, lower pan or x, or
zoom in a little. A painting about 2:1 has much more room side to side than up and down.

## Paintings: what to ask ChatGPT for

Follow the image-generation skill for prompt writing (prose, labelled parts, positive wording, the
keep-list for fixes), plus these rules for paintings that cut well:
- Wide (1536 x 1024 or wider), the place only. Describe it as empty ("a quiet, empty meadow, like a
  stage before the actors come on"); keep the "leave out" list short and at the end.
- Clear distance planes, one behind the other: front frame (plants only at the edges and bottom),
  open ground for the characters, the main place, the distance, the sky.
- Nothing reaching from one plane into another: no path running from the front to the back, no
  tree near at its trunk and far at its top. Objects stand fully on the ground, ground visible
  round their base. Keep important things away from the edges (they get cropped).
- One light, the same on every plane, described richly (where it comes from, highlights, shadows,
  haze in the distance).
- To keep paintings matching each other, attach a main village painting as the place reference.
- Fixing: one change at a time, always ending with "Keep unchanged: ...". Start again if the layout
  or style is wrong, or after 3 fixes that didn't work.

## Life and atmosphere (way-to-the-wizard has them all)

- **Moving water:** `water: true` on the painting finds the water by colour (blue-green or white
  foam, nearer than the first split, big pieces only) and saves `water-<band>.webp`, just in front
  of its band and behind what stands in it. The shot's `water: { flow: [x, y] }` makes it ripple
  with glints running downstream (`systems/adventure/AdventureStoryWater.js`, a WebGL shader). The
  frame tool can't show ripples: only the browser can.
- **Haze** over the farthest layer (`haze: { color, alpha, top, bottom }`): far hills paler, so the
  village stands out. **Smoke** from chimneys on a named object or prop (`smoke: { on, chimneys }`),
  **petals** (`petals: { count, color, area, near }`), **birds** over the far sky
  (`birds: { count, area }`): their maths is in `systems/adventure/storyLife.js` (tested), and the
  frame tool draws them plainly, so check where they are there.
- **Soft focus:** `soften` on the painting blurs the nearest layer in the tool (free at run time).
- The preview page has switches for water, haze, and smoke/petals/birds, to compare.

## The book: the wizard's legend

The legend is told from a book, not in parallax (the owner's choice: flat pictures, no layers):
- `data/adventure/storyLegend.js`: its pages (`picture`, `words` up to WORDS_FIT letters a line,
  `seconds`, `drawn`). Only `drawn` pages show: set it to true when the owner's picture is in.
- `systems/adventure/storyBook.js`: the timing (move in, pages, turns, move out), the page turn and
  the book's sizes; tested in `tests/adventure-story-book.test.js`.
- `node tools/story-book-art.mjs`: prepares `images/story/legend/page-N.png` as WebP and draws the
  book (cover, paper, gutter), each page printed on its paper and the dark room behind it.
- `scenes/AdventureStoryBookScene.js` plays a shot with `book` (`the-legend-book`); the preview
  switches to it. `node tools/story-frame.mjs the-legend-book <seconds>` draws its frames.
- The owner's page prompts: `prompts/story/legend/legend-pages.md`, scenario in `scenario.md`.
- The book comes in **closed** (its front cover, `front.png`, drawn by story-book-art), the cover
  swings open over the spine as a stiff board (`curlAt` with no bend, COVER_STRIPS), the left
  page's picture appears like magic ink (LEFT_APPEAR), and at the end the cover shuts again.
- **Room, book, news** (owner's choices, 2026-12-14): `the-legend` (they run in; "Let me show you";
  his book glows out of the shelf and flies to float before them; the camera moves in on it; fade
  to black), `the-legend-book`, then `the-news` (fade in; the book flies back to its shelf; he
  rises with his staff for the news). The room shot's camera ends with the book where the book
  shot's closed book starts (the middle of the screen, about as big), so the fade feels continuous.
- Things flying by magic: a shot's `flying` (`systems/adventure/storyFlight.js`): a picture, a
  `path` of `{ t, x, y, width, through }` eased like the camera, a `ground` spot for its layer, a
  `glow`, and `away` to fade as it gets back. A shot's `fade: { in, out }` fades from or to black.
- The preview's "One after another" plays the shots in order, to see the joins.
- **Words and timing until the voice comes:** lines are timed by `readLines` (storyWords.js, a slow
  storyteller's pace by letters); a page shows as long as its words take (`pageSeconds`). A long
  sentence breaks at a comma and the next box starts in small letters (no "..."; dots only for a
  spoken pause). The owner records the wizard from `prompts/story/voice/wizard-voice-script.md`
  (17 files into `images/story/voice/`); then times come from the recordings' pauses.
- **Skip** (`AdventureStorySkip.js`, both scenes): a click or Escape ends the shot and emits
  'story-skip', for the game to leave the whole story.

## The recorded voice

The owner records the wizard's words (mp3, in `images/story/legend/mp3/`: 1-14 the book's pages,
15 the news). `node tools/story-voice.mjs` (macOS: it reads them with afconvert) copies them to
`public/assets/adventure/story/voice/<name>.mp3` and saves each one's length and pieces of speech in
`data/adventure/storyVoices.js` (made by the tool: don't edit). A page with a recording lasts as long
as it (storyBook.js pageSeconds), and its words change at the voice's pauses (storyVoice.js
voiceLines); a shot's `voices` ([{ t, name, seconds }]) are played by AdventureStoryVoice.js
through the game's sound channel, in step with the shot's time (it stops or jumps with it).
To check a recording matches its text, compare its length with the text's letters (about 15 a
second) and its pauses with the sentences.

## Words: the dialog box

Lines show in a dialog box (`systems/adventure/storyWords.js`, drawn by `AdventureStoryDialog.js` in
both scenes, and by the frame tool): ink-blue, gold border, rounded. A spoken line (`words: [{ t, who, text }]`) gets its speaker's
name label in their colour (`STORY_SPEAKERS` in storyOpening.js: Pix red, Sidi teal) and cream
words, without quote marks; narration (a plain string, or no `who`) is pale-gold italic.

## Checks before showing the owner

Look at the cut map and at frames from the start, middle, end and at each change (the guide's
quality control), and look for:
- **doubles**: any object seen twice, or a faint copy beside it (a split through it);
- **tearing**: parts of one object sliding apart (a bridge's arch and its lamps);
- **holes**: magenta in the frame (story-frame draws magenta under everything);
- **blurry patches** round characters or objects (a fill showing where a layer parted);
- **characters**: feet on the ground, not overlapping a bridge or post, the right size, nothing
  covering them, see-through edges clean;
- **the camera**: does it reach what it should (a house fully in view at the end)? Does each move
  have a reason? Is it still while they talk?
- **composition**: one clear focal point, on a third; nothing important cut by the edges or hidden
  under the words band (draw the band over the frame to check: a dark strip over the bottom 92
  pixels).

Then `npm test`, `npx vite build`. Say plainly what was checked by picture and that the browser
was not used.

## Traps already met

- sharp: `resize` runs before `composite` in one chain; composite to a buffer first. Offsets must
  be whole and pieces inside the canvas. A grey PNG read raw needs `extractChannel(0)`.
- onnxruntime-node has no Intel-Mac build: the tools run the models through onnxruntime-web.
- A scene restart (switching shots in the preview) keeps the scene object: `init` must reset
  `ready`, or the new shot draws with the last one's state.
- Painted figures leave a faint outline in the grass and bright rings unless `behind` is set and
  matched to the painting's light (the tool does it).
