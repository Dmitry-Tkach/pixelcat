// Cuts Rocco the Rat King's puppet parts (docs/adventure-story.md) into
// public/assets/adventure/story/rocco-rig, and measures where each main part sits on the assembled
// Rocco his sheet draws. His second, simpler puppet (the owner's choice, 2026-12-03: the first, with a
// long coat and cape, couldn't be put together well):
// - simple-parts.png: his parts (a short jacket, a round belly with a belt and a money bag, short
//   legs), his near eye with its brow, and Rocco assembled from them (prompts/story/puppet/rocco-07);
// - face-parts.png: his other faces: eyes (each with its brows drawn over it), brows, mouths;
// - arm-parts.png: only his hands (grip, open, point, fist, near and far), for his poses;
// - cutted-parts.png (his first sheet): only his smug mouth, the simple sheet's head having none.
// Pieces from the other sheets were drawn at other sizes: data/adventure/roccoPuppet.js sizes them.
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
import sharp from 'sharp';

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
// Where his tail runs past his belly's fur (px from his feet's middle: left of `right`, below `top`), and
// how near his tail's pink a pixel there is taken as his tail or its outline.
const TAIL_STRIP = { right: -180, top: -290, near: 7 };
const GLOVE_L = [[-235, -478], [-260, -485], [-230, -475], [-205, -470], [-260, -445], [-245, -415], [-250, -370], [-220, -350], [-275, -380]];
const GLOVE_R = [[175, -470], [190, -475], [165, -465], [195, -440], [205, -405], [210, -370], [220, -340], [190, -420]];
// (Only a glove's brown seeds are taken off his upper body: its gold cuff touches his sleeve's gold
// trim, and taking it would take the trim too. The cuffs stay under the gloves, which cover them.)
const BROWN = (seeds) => seeds.filter(([x, y]) => !GOLD_SEEDS.has(`${x},${y}`));
const GOLD_SEEDS = new Set(['-260,-485', '175,-470', '190,-475']);
// Seeds in his neck's fur, inside his collar.
const NECK = [[0, -640], [20, -625], [30, -610], [-10, -650], [40, -645], [10, -600]];
const FROM_ASSEMBLED = {
  // His upper body: jacket, sleeves, collar, strap, chain and medallion, in one piece (its sleeves and
  // jacket are painted as one): everything there but his belly below, his neck and his gloves.
  'upper-body': { box: [-335, -665, 275, -380], all: true, minus: [[-100, -395], [100, -400], [-40, -390], [-170, -395], [-140, -390], ...NECK, ...BROWN(GLOVE_L), ...BROWN(GLOVE_R)],
    // (and any fur left round his neck, between his chain's links; and, right of it, his fur's tips and
    // his collar's dark inside: only the collar's gold and its outline are kept there, a drawn head's
    // own neck shows behind)
    skip: (x, y, r, g, b) => (x > -90 && x < 120 && y > -670 && y < -560 && r > 140 && g > 95 && r - b < 80)
      || (x > 20 && x < 120 && y > -670 && y < -590 && !isGoldAt(r, g, b) && !nearSheetGold(x, y, 3)) },
  // His neck's fur inside his collar: its own piece, shown only with his puppet head (a drawn head
  // brings its own neck; the owner, 2026-12-03: this fur's straight top edge showed over it).
  // (Its top, cut straight, fades out: over his puppet head's neck, no edge shows.)
  neck: { box: [-80, -665, 110, -560], seeds: NECK, fadeTop: 22 },
  // (And the same behind a drawn head, reaching higher, up under its jaw: its top rows mirrored up
  // above it, so its fur goes on with no straight edge, their top faded.)
  'neck-solid': { box: [-80, -665, 110, -560], seeds: NECK, mirrorTop: 34, fadeTop: 12 },
  'glove-l': { box: [-310, -500, -150, -300], seeds: GLOVE_L },
  'glove-r': { box: [140, -490, 260, -300], seeds: GLOVE_R },
  // His belly with its belt and money bag: everything below his jacket, down to his boots, but his gloves
  // and tail (the tops of his legs too: his thighs, drawn over it, cover them).
  // (Nor the strip of his tail that runs past his fur at its lower left, nor its outline: left in, it
  // stayed still as his tail moved, a second tail beside it; the owner, 2026-12-04: "the tail a bit
  // doubles during animation".)
  'belly-drawn': {
    box: [-300, -460, 250, -150], all: true, minus: [...BROWN(GLOVE_L), ...BROWN(GLOVE_R), [-280, -200], [-250, -250], [-200, -270]],
    skip: (x, y) => x < TAIL_STRIP.right && y > TAIL_STRIP.top && nearSheetTail(x, y, TAIL_STRIP.near),
  },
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
  let piece = cutFromSheet(main, {
    box: { x0: x0 + feet.x, y0: y0 + feet.y, x1: x1 + feet.x, y1: y1 + feet.y },
    seeds: (c.seeds ?? []).map(([x, y]) => [x + feet.x, y + feet.y]),
    all: Boolean(c.all),
    minus: (c.minus ?? []).map(([x, y]) => [x + feet.x, y + feet.y]),
    colour: c.colour ?? null,
    skip: c.skip ? (x, y, ...rgb) => c.skip(x - feet.x, y - feet.y, ...rgb) : undefined,
  });
  if (c.mirrorTop) piece = mirrorTop(piece, c.mirrorTop);
  if (c.fadeTop) for (let y = 0; y < Math.min(c.fadeTop, piece.h); y++) for (let x = 0; x < piece.w; x++) {
    const k = y / c.fadeTop, i = (y * piece.w + x) * 4;
    piece.px[i + 3] = Math.round(piece.px[i + 3] * k * k * (3 - 2 * k));
  }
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

// His gold tooth. Every mouth on the face sheet has its own, so the head's is taken off it (its own
// picture, shown with his smirk, which has none) and each mouth is fitted to it: its tooth under the
// head's, its top on his jaw line (the owner, 2026-12-03: two teeth, and the mouths too near his nose).
{
  const { px, w, h } = await readPiece(join(OUT, 'head.png'));
  // (In the head's lower right, under his nose: his earring is gold too.)
  const tooth = goldBox({ px, w, h }, (x, y) => x > w / 2 && y > h / 2);
  // The tooth: its gold, and the outline round it; the jaw line above it stays on the head.
  const OUTLINE = 7;
  const toothPx = Buffer.alloc(px.length);
  for (let y = Math.max(0, tooth.y0 - OUTLINE); y <= Math.min(h - 1, tooth.y1 + OUTLINE); y++) {
    for (let x = Math.max(0, tooth.x0 - OUTLINE); x <= Math.min(w - 1, tooth.x1 + OUTLINE); x++) {
      const i = (y * w + x) * 4;
      // (Its gold in every shade, from its pale shine to its orange shadow; and the dark round it.)
      const gold = px[i] - px[i + 2] > 85 && px[i + 1] > 90;
      if (px[i + 3] < 30 || !(gold || (isDark(px, i) && nearGold(px, w, h, x, y, OUTLINE)))) continue;
      px.copy(toothPx, i, i, i + 4);
      if (gold || y > tooth.y0 + 2) px.fill(0, i, i + 4);
    }
  }
  // Where it was, his lower jaw shows: the hole is filled with the jaw's fur (its colour beside the
  // tooth). Every mouth covers it; the sly face's tooth too.
  fillHole({ px, w, h }, tooth);
  await savePiece({ px, w, h }, join(OUT, 'head.png'));
  await savePiece({ px: toothPx, w, h }, join(OUT, 'tooth.png'));
  manifest.parts.tooth = { w, h };
  // The tooth's middle from the head picture's middle, and its width (px, as drawn).
  manifest.headTooth = { x: Number((tooth.cx - w / 2).toFixed(1)), y: Number((tooth.cy - h / 2).toFixed(1)), w: tooth.w, h: tooth.h };
  // Each mouth's tooth: its middle from the picture's middle, and its width; and the picture's height
  // (px, as drawn).
  manifest.mouthTeeth = {};
  for (const name of Object.keys(manifest.parts).filter((n) => n.startsWith('mouth-'))) {
    const m = await readPiece(join(OUT, `${name}.png`));
    const g = goldBox(m);
    if (g) manifest.mouthTeeth[name] = { x: Number((g.cx - m.w / 2).toFixed(1)), y: Number((g.cy - m.h / 2).toFixed(1)), w: g.w, h: m.h };
  }
  console.log('tooth', JSON.stringify(manifest.headTooth), JSON.stringify(manifest.mouthTeeth));
}

writeFileSync(join(OUT, 'rocco.json'), JSON.stringify(manifest, null, 2));
console.log(`Rocco: ${Object.keys(manifest.parts).length} parts, ${manifest.height}px tall assembled`);

// Fills the holes the tooth left in the head (see transparent there that the outside can't reach),
// with the fur just left of it, and the tooth's specks left round them.
function fillHole({ px, w, h }, box) {
  const outside = new Uint8Array(w * h), todo = [];
  for (let x = 0; x < w; x++) todo.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) todo.push(y * w, y * w + w - 1);
  while (todo.length) {
    const k = todo.pop();
    if (outside[k] || px[k * 4 + 3] >= 30) continue;
    outside[k] = 1;
    const x = k % w, y = (k - x) / w;
    if (x > 0) todo.push(k - 1); if (x < w - 1) todo.push(k + 1);
    if (y > 0) todo.push(k - w); if (y < h - 1) todo.push(k + w);
  }
  const fur = [0, 0, 0];
  let n = 0;
  for (let y = box.y0; y <= box.y1; y++) for (let x = Math.max(0, box.x0 - 24); x < box.x0 - 10; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] < 200 || isDark(px, i)) continue;
    fur[0] += px[i]; fur[1] += px[i + 1]; fur[2] += px[i + 2]; n++;
  }
  if (!n) throw new Error('no fur beside the tooth');
  let filled = 0;
  for (let y = Math.max(0, box.y0 - 7); y <= Math.min(h - 1, box.y1 + 7); y++) {
    for (let x = Math.max(0, box.x0 - 7); x <= Math.min(w - 1, box.x1 + 7); x++) {
      const k = y * w + x, i = k * 4;
      const hole = px[i + 3] < 30 && !outside[k];
      // (Inside the tooth's own box, under the jaw line, all of it: the tooth's specks of shine and shadow.)
      const inBox = x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1 && !isDark(px, i);
      const speck = px[i + 3] >= 30 && (inBox || (px[i] - px[i + 2] > 85 && px[i + 1] > 90));
      if (!hole && !speck) continue;
      px[i] = fur[0] / n; px[i + 1] = fur[1] / n; px[i + 2] = fur[2] / n; px[i + 3] = 255; filled++;
    }
  }
  console.log('head: tooth hole filled,', filled, 'px');
}

// A piece with its top `n` rows mirrored above it (it grows by n px at the top; its middle moves up by
// n/2, as its place is its middle).
function mirrorTop(piece, n) {
  const { px, w, h } = piece, out = Buffer.alloc(w * (h + n) * 4);
  px.copy(out, n * w * 4);
  for (let y = 0; y < n; y++) px.copy(out, (n - 1 - y) * w * 4, y * w * 4, (y + 1) * w * 4);
  return { ...piece, px: out, h: h + n, cy: piece.cy - n / 2 };
}

// Gold, on the simple sheet: a colour, and whether any is within n px of (x, y) (px from his feet).
function isGoldAt(r, g, b) { return r > 180 && g > 110 && r - b > 90; }
// Whether his tail's pink (redder than his fur) is within n px of (x, y), on the assembled Rocco.
function nearSheetTail(x, y, n) {
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    const i = ((y + dy + feet.y) * main.W + x + dx + feet.x) * 4;
    if (main.data[i + 3] >= 128 && main.data[i] > 180 && main.data[i] - main.data[i + 1] > 80) return true;
  }
  return false;
}
function nearSheetGold(x, y, n) {
  for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) {
    const i = ((y + dy + feet.y) * main.W + x + dx + feet.x) * 4;
    if (main.data[i + 3] >= 128 && isGoldAt(main.data[i], main.data[i + 1], main.data[i + 2])) return true;
  }
  return false;
}

// A saved piece, read back (RGBA).
async function readPiece(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: Buffer.from(data), w: info.width, h: info.height };
}
function isGold(px, i) { return px[i + 3] >= 128 && px[i] > 185 && px[i + 1] > 115 && px[i] - px[i + 2] > 100; }
function isDark(px, i) { return px[i] + px[i + 1] + px[i + 2] <= 190; }
function nearGold(px, w, h, x, y, n) {
  for (let yy = Math.max(0, y - n); yy <= Math.min(h - 1, y + n); yy++) {
    for (let xx = Math.max(0, x - n); xx <= Math.min(w - 1, x + n); xx++) if (isGold(px, (yy * w + xx) * 4)) return true;
  }
  return false;
}
// The box of a piece's gold tooth: its biggest joined gold area (starting `where`), and any gold beside it (the tooth's
// two halves), or null if it has none.
function goldBox({ px, w, h }, where = () => true) {
  const seen = new Uint8Array(w * h);
  let best = null;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !isGold(px, i * 4) || !where(i % w, Math.floor(i / w))) continue;
    const todo = [i], area = { n: 0, x0: w, y0: h, x1: 0, y1: 0 };
    seen[i] = 1;
    while (todo.length) {
      const k = todo.pop(), x = k % w, y = (k - x) / w;
      area.n++; area.x0 = Math.min(area.x0, x); area.x1 = Math.max(area.x1, x);
      area.y0 = Math.min(area.y0, y); area.y1 = Math.max(area.y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || !isGold(px, j * 4)) continue;
        seen[j] = 1; todo.push(j);
      }
    }
    if (area.n >= 20) (best ??= []).push(area);
  }
  if (!best) return null;
  best.sort((a, b) => b.n - a.n);
  // The tooth's halves: the biggest gold area and those within a few px of it.
  const box = { ...best[0] };
  for (const a of best.slice(1)) {
    if (a.x0 > box.x1 + 8 || a.x1 < box.x0 - 8 || a.y0 > box.y1 + 8 || a.y1 < box.y0 - 8) continue;
    box.x0 = Math.min(box.x0, a.x0); box.x1 = Math.max(box.x1, a.x1); box.y0 = Math.min(box.y0, a.y0); box.y1 = Math.max(box.y1, a.y1);
  }
  return { ...box, w: box.x1 - box.x0 + 1, h: box.y1 - box.y0 + 1, cx: (box.x0 + box.x1 + 1) / 2, cy: (box.y0 + box.y1 + 1) / 2 };
}

// Says which pieces of a sheet weren't named (the spares are expected).
function report(sheet, label) {
  const left = sheet.left();
  if (left.length) console.log(`${label}: not named (${left.length}):`, left.map((b) => `${Math.round(b.cx)},${Math.round(b.cy)}`).join(' '));
}
