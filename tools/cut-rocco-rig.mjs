// Cuts Rocco the Rat King's puppet parts (docs/adventure-story.md) into
// public/assets/adventure/story/rocco-rig, and measures where each main part sits on the assembled
// Rocco his sheet draws. His second, simpler puppet (the owner's choice, 2026-12-03: the first, with a
// long coat and cape, couldn't be put together well):
// - simple-parts.png: his parts (a short jacket, a round belly with a belt and a money bag, short
//   legs), his near eye with its brow, and Rocco assembled from them (prompts/story/puppet/rocco-07);
// - face-parts.png: his other faces: eyes (each with its brows drawn over it), brows, mouths;
// - arm-parts.png: only his hands (grip, open, point, fist, near and far), for his poses;
// - cutted-parts.png (his first sheet): only his smug mouth, the simple sheet's head having none.
// Pieces from the other sheets were drawn at other sizes: data/adventure/rocco.js sizes them.
//
// Writes rocco.json: each part's size; for the simple sheet's parts, their place on the assembled
// Rocco (their middle, px from the middle between his feet on the ground, up negative; turn, size, and
// how well they matched: 0 perfect, 1 nothing alike). The owner's files are only read.
// Run: node tools/cut-rocco-rig.mjs (ROCCO_MATCH=0: keep the places the last run found, as matching
// takes minutes).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutFromSheet, readSheet, savePiece } from './puppetSheet.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = 'images/sprites/rocco';
const OUT = join(ROOT, 'public/assets/adventure/story/rocco-rig');
const MATCH = process.env.ROCCO_MATCH !== '0';

// He faces right, three-quarters. "-l" and "-r" are his parts on our left and our right as we look at
// him: on our left his far side, on our right his near side.

// The simple sheet's pieces by their middles (px), and where each may be looked for on the assembled
// Rocco (shares of his box: left, top, right, bottom; null: not on him, or too small to match). The
// sheet draws three arms alike: the middle and right ones are used (its left one, and a third leg
// piece, are spares). The tail's box overlaps the belly's: it's cut keeping only what lies left of
// the belly or below it (a clip: px on the sheet).
const MAIN = {
  head: [[416, 141], [0, 0, 1, 0.45]],
  'ear-far': [[120, 140], [0, 0, 0.7, 0.4]],
  hat: [[835, 119], [0, 0, 1, 0.3]],
  'eye-sly-l': [[554, 89], null],
  'eye-sly-r': [[637, 94], null],
  chest: [[319, 408], [0, 0.25, 1, 0.75]],
  medallion: [[538, 377], [0.2, 0.25, 1, 0.6]],
  belly: [[334, 702], [0, 0.45, 1, 0.95]],
  tail: [[208, 838], [0, 0.55, 0.7, 1], (x, y) => x < 152 || y > 870],
  'leg-l': [[638, 764], [0, 0.7, 0.6, 1]],
  'leg-r': [[760, 765], [0.3, 0.7, 1, 1]],
  'boot-l': [[504, 924], [0, 0.75, 0.6, 1]],
  'boot-r': [[712, 924], [0.3, 0.75, 1, 1]],
  'arm-l': [[712, 311], [0, 0.25, 0.5, 0.7]],
  'forearm-l': [[728, 455], [0, 0.35, 0.5, 0.8]],
  'hand-fist-l': [[725, 596], [0, 0.45, 0.5, 0.85]],
  'arm-r': [[853, 310], [0.5, 0.25, 1, 0.7]],
  'forearm-r': [[873, 453], [0.5, 0.35, 1, 0.8]],
  'hand-fist-r': [[876, 596], [0.5, 0.45, 1, 0.85]],
};
const ASSEMBLED = [1234, 513];
// His feet's middle on the sheet (px): halfway between his boots (his tail lies beside them).
const FEET_X = 1280;

// Parts cut straight from the assembled Rocco (puppetSheet.mjs cutFromSheet), where the sheet's own
// pieces are drawn differently from how he wears them (the owner, 2026-12-03: his arms, legs, tail and
// chain looked wrong): each exactly his drawing, at its rest place. Boxes and seeds are px from his
// feet's middle, up negative.
// - his upper body in one piece (his sleeves are painted as one with his jacket);
// - his gloves (gold cuff, glove, fist) and his legs' fur below his belly: grown from seeds, stopping
//   at their outlines;
// - his tail: by its pink.
const pink = (r, g, b) => r > 140 && r - g > 55 && b > 60;
const GLOVE_L = [[-235, -478], [-260, -485], [-230, -475], [-205, -470], [-260, -445], [-245, -415], [-250, -370], [-220, -350], [-275, -380]];
const GLOVE_R = [[175, -470], [190, -475], [165, -465], [195, -440], [205, -405], [210, -370], [220, -340], [190, -420]];
// (Only a glove's brown seeds are taken off his upper body: its gold cuff touches his sleeve's gold
// trim, and taking it would take the trim too. The cuffs stay under the gloves, which cover them.)
const BROWN = (seeds) => seeds.filter(([x, y]) => !GOLD_SEEDS.has(`${x},${y}`));
const GOLD_SEEDS = new Set(['-260,-485', '175,-470', '190,-475']);
const FROM_ASSEMBLED = {
  // His upper body: jacket, sleeves, collar (with his neck inside it), strap, chain and medallion, in one
  // piece (its sleeves and jacket are painted as one): everything there but his belly below and his
  // gloves.
  'upper-body': { box: [-335, -665, 275, -380], all: true, minus: [[-100, -395], [100, -400], [-40, -390], [-170, -395], [-140, -390], ...BROWN(GLOVE_L), ...BROWN(GLOVE_R)] },
  'glove-l': { box: [-310, -500, -150, -300], seeds: GLOVE_L },
  'glove-r': { box: [140, -490, 260, -300], seeds: GLOVE_R },
  // His belly with its belt and money bag: everything below his jacket, down to his boots, but his gloves
  // and tail (the tops of his legs too: his thighs, drawn over it, cover them).
  'belly-drawn': { box: [-300, -460, 250, -150], all: true, minus: [...BROWN(GLOVE_L), ...BROWN(GLOVE_R), [-280, -200], [-250, -250], [-200, -270]] },
  'thigh-l': { box: [-140, -230, -20, -130], seeds: [[-72, -165]] },
  'thigh-r': { box: [40, -212, 145, -130], seeds: [[85, -170]] },
  'tail-drawn': { box: [-345, -300, -130, -5], colour: pink, skip: (x, y) => x > -168 && y > -85 },
};

// The face sheet's pieces. Each look's eyes are drawn with their own brows over them: both are cut,
// the brows as that look's (brow-<look>-l/r). The near angry eye's brow touches its lid: the two are
// cut apart along the line between them. The reference head (top left) isn't cut.
const ANGRY_LID = (x) => 356 - (x - 561) * 0.1;
const FACE = {
  'eye-angry-l': [501, 370], 'brow-angry-l': [499, 337],
  'eye-angry-r': [[599, 355], (x, y) => y >= ANGRY_LID(x)],
  'brow-angry-r': [[599, 355], (x, y) => y < ANGRY_LID(x)],
  'eye-surprised-l': [719, 358], 'brow-surprised-l': [718, 303],
  'eye-surprised-r': [811, 358], 'brow-surprised-r': [812, 308],
  'eye-shut-l': [932, 362], 'eye-shut-r': [1032, 356],
  'eye-happy-l': [1149, 359], 'brow-happy-l': [1144, 319],
  'eye-happy-r': [1249, 358], 'brow-happy-r': [1253, 318],
  'eye-scheming-l': [1367, 372], 'brow-scheming-l': [1364, 315],
  'eye-scheming-r': [1461, 364], 'brow-scheming-r': [1465, 317],
  'brow-cross-l': [347, 558], 'brow-cross-r': [477, 555],
  'brow-raised-l': [729, 535], 'brow-raised-r': [858, 531],
  'brow-worried-l': [1100, 554], 'brow-worried-r': [1255, 542],
  'mouth-talk': [164, 773], 'mouth-talk-wide': [427, 774], 'mouth-laugh': [678, 765],
  'mouth-snarl': [933, 760], 'mouth-oh': [1157, 777], 'mouth-worried': [1363, 771],
};

// The arm sheet's hands: the near ones in its middle row, the far ones in its bottom row (its sleeves
// and forearms belong to the first puppet).
const HANDS = {
  'hand-grip-r': [217, 588], 'hand-open-r': [571, 587], 'hand-point-r': [941, 579], 'hand-fist-big-r': [1310, 584],
  'hand-grip-l': [219, 850], 'hand-open-l': [575, 853], 'hand-point-l': [947, 844], 'hand-fist-big-l': [1305, 840],
};

// The first sheet's smug mouth (its sly face's), without the gold tooth at its end (the simple head
// has its own teeth).
const FIRST = { 'mouth-smug': [[946, 196], (x) => x < 950] };

const before = existsSync(join(OUT, 'rocco.json')) ? JSON.parse(readFileSync(join(OUT, 'rocco.json'), 'utf8')) : null;
const keep = before?.sheet?.endsWith('simple-parts.png') ? before : null; // places from the same sheet
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const main = await readSheet(join(ROOT, SHEETS, 'simple-parts.png'));
const { whole, feet, box } = main.assembled(...ASSEMBLED, FEET_X);
const manifest = {
  sheet: `${SHEETS}/simple-parts.png`, height: box.h,
  // The assembled Rocco's box on the sheet, and where his feet's middle is (px).
  assembled: box,
  parts: {}, matched: {},
};

for (const [name, [[x, y], zone, clip]] of Object.entries(MAIN)) {
  const piece = main.cut(main.take(x, y, name), clip);
  await savePiece(piece, join(OUT, `${name}.png`));
  manifest.parts[name] = { w: piece.w, h: piece.h };
  if (!zone) continue;
  // Kept from the last run (its places from its own feet's middle) unless matched again.
  const old = keep?.matched?.[name], was = keep?.assembled;
  const place = MATCH || !old ? main.match(piece, whole, zone)
    : { x: old.x + was.feetX, y: old.y + was.y0 + was.h, turn: old.turn, size: old.size, err: old.fit };
  manifest.matched[name] = {
    x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
    turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
  };
  console.log(name.padEnd(16), JSON.stringify(manifest.matched[name]));
}
report(main, 'simple-parts.png');
// Saved now too, so a later cut that fails keeps these places (matching takes minutes).
writeFileSync(join(OUT, 'rocco.json'), JSON.stringify(manifest, null, 2));

// The parts cut from the assembled Rocco, and their rest places.
manifest.fromAssembled = {};
for (const [name, c] of Object.entries(FROM_ASSEMBLED)) {
  const [x0, y0, x1, y1] = c.box;
  const piece = cutFromSheet(main, {
    box: { x0: x0 + feet.x, y0: y0 + feet.y, x1: x1 + feet.x, y1: y1 + feet.y },
    seeds: (c.seeds ?? []).map(([x, y]) => [x + feet.x, y + feet.y]),
    all: Boolean(c.all),
    minus: (c.minus ?? []).map(([x, y]) => [x + feet.x, y + feet.y]),
    colour: c.colour ?? null,
    skip: c.skip ? (x, y) => c.skip(x - feet.x, y - feet.y) : undefined,
  });
  await savePiece(piece, join(OUT, `${name}.png`));
  manifest.parts[name] = { w: piece.w, h: piece.h };
  manifest.fromAssembled[name] = { x: Math.round(piece.cx - feet.x), y: Math.round(piece.cy - feet.y) };
  console.log(name.padEnd(16), JSON.stringify(manifest.fromAssembled[name]), piece.w, piece.h);
}

for (const [file, pieces] of [['face-parts.png', FACE], ['arm-parts.png', HANDS], ['cutted-parts.png', FIRST]]) {
  const sheet = await readSheet(join(ROOT, SHEETS, file));
  for (const [name, at] of Object.entries(pieces)) {
    const [[x, y], clip] = Array.isArray(at[0]) ? at : [at, null];
    const piece = sheet.cut(sheet.take(x, y, name, Boolean(clip)), clip);
    await savePiece(piece, join(OUT, `${name}.png`));
    manifest.parts[name] = { w: piece.w, h: piece.h };
  }
}

writeFileSync(join(OUT, 'rocco.json'), JSON.stringify(manifest, null, 2));
console.log(`Rocco: ${Object.keys(manifest.parts).length} parts, ${manifest.height}px tall assembled`);

// Says which pieces of a sheet weren't named (the spares are expected).
function report(sheet, label) {
  const left = sheet.left();
  if (left.length) console.log(`${label}: not named (${left.length}):`, left.map((b) => `${Math.round(b.cx)},${Math.round(b.cy)}`).join(' '));
}
