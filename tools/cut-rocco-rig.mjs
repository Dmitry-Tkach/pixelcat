// Cuts Rocco the Rat King's puppet parts (docs/adventure-story.md) from the owner's three sheets, drawn
// by the puppet rules (prompts/story/puppet), into public/assets/adventure/story/rocco-rig, and
// measures where each main part sits on the assembled Rocco the main sheet draws.
// - cutted-parts.png: his main parts, and Rocco assembled from them (2026-12-02);
// - face-parts.png: his faces: eyes (each with its brows drawn over it), brows, mouths (2026-12-03);
// - arm-parts.png: his arms in two pieces (sleeve; forearm with its cuff), and his hands: grip, open,
//   point, fist, for his near and far side (2026-12-03).
// The extra sheets were drawn bigger than the main one (as the knight's face was): their pieces are
// cut at their drawn size, and data/adventure/rocco.js sizes them (never bigger than drawn).
//
// Writes rocco.json: each part's size; for the main sheet's parts, their place on the assembled Rocco
// (their middle, px from the middle between his feet on the ground, up negative; turn, size, and how
// well they matched: 0 perfect, 1 nothing alike). The main sheet's old arms (a sleeve and forearm in
// one piece, a cuff, a glove) aren't used, only matched, to show where his arms hang.
// The owner's files are only read. Run: node tools/cut-rocco-rig.mjs (ROCCO_MATCH=0: keep the places
// the last run found, as matching takes minutes).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clearPatch, fadeBottom, readSheet, savePiece } from './puppetSheet.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = 'images/sprites/rocco';
const OUT = join(ROOT, 'public/assets/adventure/story/rocco-rig');
const MATCH = process.env.ROCCO_MATCH !== '0';

// He faces right, three-quarters. "-l" and "-r" are his parts on our left and our right as we look at
// him: on our left his far side, on our right his near side.

// The main sheet's pieces by their middles (px), and where each may be looked for on the assembled
// Rocco (shares of his box: left, top, right, bottom).
const MAIN = {
  head: [[701, 151], [0.15, 0, 1, 0.35]],
  'ear-far': [[452, 96], [0, 0, 0.7, 0.3]],
  hat: [[235, 107], [0, 0, 1, 0.25]],
  'eye-sly-l': [[882, 113], null],
  'eye-sly-r': [[967, 114], null],
  'brow-sly-l': [[869, 62], null],
  'brow-sly-r': [[969, 62], null],
  'mouth-smug': [[946, 196], null],
  chest: [[559, 388], [0, 0.15, 1, 0.65]],
  medallion: [[760, 386], [0.3, 0.2, 1, 0.45]],
  hips: [[534, 651], [0, 0.4, 1, 0.8]],
  'coat-front': [[835, 745], [0, 0.3, 1, 0.9]],
  'coat-back': [[201, 740], [0, 0.3, 1, 0.9]],
  'thigh-l': [[426, 724], [0, 0.5, 0.6, 0.95]],
  'thigh-r': [[634, 723], [0.3, 0.5, 1, 0.95]],
  'shin-l': [[433, 845], [0, 0.6, 0.6, 1]],
  'shin-r': [[622, 846], [0.3, 0.6, 1, 1]],
  'boot-l': [[457, 950], [0, 0.75, 0.6, 1]],
  'boot-r': [[649, 950], [0.3, 0.75, 1, 1]],
  'tail-1': [[95, 955], [0, 0.6, 0.6, 1]],
  'tail-2': [[233, 946], [0, 0.6, 0.6, 1]],
  'tail-3': [[337, 951], [0, 0.6, 0.6, 1]],
  cane: [[66, 433], null],
  chain: [[165, 403], null],
  // His old arms, only matched, not used: sleeve and forearm, cuff, glove.
  'old-arm-l': [[364, 293], [0, 0.25, 0.5, 0.65]],
  'old-cuff-l': [[302, 434], [0, 0.35, 0.5, 0.8]],
  'old-hand-l': [[274, 541], [0, 0.4, 0.5, 0.85]],
  'old-arm-r': [[880, 297], [0.5, 0.25, 1, 0.65]],
  'old-cuff-r': [[935, 437], [0.5, 0.35, 1, 0.8]],
  'old-hand-r': [[957, 546], [0.5, 0.4, 1, 0.85]],
};
const ASSEMBLED = [1268, 529];
// Main pieces made to blend into what they lie on:
// - his chest is cut flat across under his shoulder cape, over his coat and belly: its bottom edge
//   fades out over CHEST_FADE px, so it shows no line;
// - his coat's front has its lining painted in its opening, between its flaps: that's made see-through
//   (from COAT_OPENING, px in the piece), so his belly and near leg show through it from behind, as
//   on the assembled Rocco;
// - his belly (hips) is a round ball of fur with an outline, which showed over his thighs' tops: it's
//   cut as a soft oval inside its outline (middle, radii and fade, px on the sheet).
// - his collar is a tube with its dark inside painted in: that's made see-through too (from
//   COLLAR_INSIDE, px in the chest piece), so his neck shows inside it, the collar's front over it.
const CHEST_FADE = 12;
const COLLAR_INSIDE = [165, 30];
const COAT_OPENING = [167, 150];
const BELLY_OVAL = { x: 534, y: 651, rx: 78, ry: 82, fade: 22 };
// His feet's middle on the main sheet (px): halfway between his boots (his tail lies on the ground
// beside them).
const FEET_X = 1275;
// The assembled Rocco's arms are drawn smaller than the sheet's pieces: they're matched trying smaller
// sizes too. (His face's small pieces aren't matched: the match can't see them, as on the knight; they're
// placed by eye.)
const SMALLER = { sizes: [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1] };
const MATCH_SMALLER = new Set(['old-arm-l', 'old-cuff-l', 'old-hand-l', 'old-arm-r', 'old-cuff-r', 'old-hand-r']);
const NOT_USED = new Set(['old-arm-l', 'old-cuff-l', 'old-hand-l', 'old-arm-r', 'old-cuff-r', 'old-hand-r']);

// The face sheet's pieces. Each look's eyes are drawn with their own brows over them: both are cut,
// the brows as that look's (brow-<look>-l/r). The near angry eye's brow touches its lid: the two are
// cut apart along the line between them. The reference head (top left) isn't cut.
// The line between the near angry eye's brow and its lid (px on the face sheet: its height at x).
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

// The arm sheet's pieces: the sleeves and forearms (with their cuffs), his far side (our left, drawn
// darker) and near side; his hands, the near ones in the middle row, the far ones in the bottom row.
const ARMS = {
  'sleeve-r': [263, 224], 'forearm-r': [584, 261], 'sleeve-l': [999, 225], 'forearm-l': [1290, 262],
  'hand-grip-r': [217, 588], 'hand-open-r': [571, 587], 'hand-point-r': [941, 579], 'hand-fist-r': [1310, 584],
  'hand-grip-l': [219, 850], 'hand-open-l': [575, 853], 'hand-point-l': [947, 844], 'hand-fist-l': [1305, 840],
};

const before = existsSync(join(OUT, 'rocco.json')) ? JSON.parse(readFileSync(join(OUT, 'rocco.json'), 'utf8')) : null;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const main = await readSheet(join(ROOT, SHEETS, 'cutted-parts.png'));
const { whole, feet, box } = main.assembled(...ASSEMBLED, FEET_X);
const manifest = {
  sheet: `${SHEETS}/cutted-parts.png`, height: box.h,
  // The assembled Rocco's box on the main sheet, and where his feet's middle is (px).
  assembled: box,
  parts: {}, matched: {},
};

for (const [name, [[x, y], zone]] of Object.entries(MAIN)) {
  const taken = main.cut(main.take(x, y, name));
  const piece = name === 'chest' ? clearPatch(fadeBottom({ ...taken, px: Buffer.from(taken.px) }, CHEST_FADE), ...COLLAR_INSIDE)
    : name === 'coat-front' ? clearPatch({ ...taken, px: Buffer.from(taken.px) }, ...COAT_OPENING)
    : name === 'hips' ? main.oval(BELLY_OVAL.x, BELLY_OVAL.y, BELLY_OVAL.rx, BELLY_OVAL.ry, BELLY_OVAL.fade) : taken;
  if (!NOT_USED.has(name)) {
    await savePiece(piece, join(OUT, `${name}.png`));
    manifest.parts[name] = { w: piece.w, h: piece.h };
  }
  if (!zone) continue;
  // Kept from the last run (its places from its own feet's middle) unless matched again.
  const old = before?.matched?.[name], was = before?.assembled;
  const place = MATCH || !old ? main.match(taken, whole, zone, MATCH_SMALLER.has(name) ? SMALLER : undefined)
    : { x: old.x + was.feetX, y: old.y + was.y0 + was.h, turn: old.turn, size: old.size, err: old.fit };
  manifest.matched[name] = {
    x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
    turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
  };
  console.log(name.padEnd(16), JSON.stringify(manifest.matched[name]));
}
report(main, 'main');

for (const [file, pieces] of [['face-parts.png', FACE], ['arm-parts.png', ARMS]]) {
  const sheet = await readSheet(join(ROOT, SHEETS, file));
  for (const [name, at] of Object.entries(pieces)) {
    const [[x, y], clip] = Array.isArray(at[0]) ? at : [at, null];
    const piece = sheet.cut(sheet.take(x, y, name, Boolean(clip)), clip);
    await savePiece(piece, join(OUT, `${name}.png`));
    manifest.parts[name] = { w: piece.w, h: piece.h };
  }
  report(sheet, file);
}

writeFileSync(join(OUT, 'rocco.json'), JSON.stringify(manifest, null, 2));
console.log(`Rocco: ${Object.keys(manifest.parts).length} parts, ${manifest.height}px tall assembled`);

// Says which pieces of a sheet weren't named (the face sheet's reference head is expected).
function report(sheet, label) {
  const left = sheet.left();
  if (left.length) console.log(`${label}: not named (${left.length}):`, left.map((b) => `${Math.round(b.cx)},${Math.round(b.cy)}`).join(' '));
}
