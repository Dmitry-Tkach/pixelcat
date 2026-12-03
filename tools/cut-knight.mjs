// Cuts the practice knight's puppet parts (the owner's sheet images/sprites/rocco/knights-parts.png,
// 2026-12-02: a practice puppet, to learn the puppet rules before Rocco) into
// public/assets/adventure/practice/knight, and measures where each part sits on the assembled knight
// drawn on the sheet's right.
//
// The sheet follows the puppet rules (prompts/story/puppet/README.md): every part drawn once, apart,
// at one scale, and the whole knight assembled from them beside them. So each part's place in his rest
// pose isn't guessed: it's found by sliding the part over the assembled knight, turned and sized a
// little, until its colours match best. The assembled knight was drawn again, not pasted from the
// parts, and parts cover each other there, so the match counts each pixel's difference only up to a
// cap (a covered pixel costs the cap, not more).
//
// Writes knight.json: each part's size, and its place on the assembled knight: its middle (px, from the
// middle between his feet on the ground, up negative), its turn (degrees, clockwise) and size, and how
// well it matched (0 perfect, 1 nothing alike).
// The owner's file is only read. Run: node tools/cut-knight.mjs
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSheet, savePiece } from './puppetSheet.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = join(ROOT, 'images/sprites/rocco/knights-parts.png');
const OUT = join(ROOT, 'public/assets/adventure/practice/knight');

// The sheet's pieces by their middles (px). "-l" and "-r" are the pieces on the left and the right as
// we see him (he faces us three-quarters, turned to our left). His legs are two pieces each: the thigh,
// and the shin with its knee guard and boot. His face: brows, eyes, a mouth, his moustache and beard.
// cape-top is his cape with its hood, as seen from behind; cape-back his cape hanging open behind him.
const PIECES = {
  head: [162, 140], hair: [392, 107],
  'brow-l': [547, 67], 'brow-r': [627, 64],
  'eye-l': [552, 109], 'eye-r': [626, 106],
  mouth: [595, 154], beard: [595, 212],
  shield: [843, 165], chest: [354, 415], hips: [348, 658],
  'cape-top': [826, 497], 'cape-back': [778, 835],
  'arm-l': [95, 358], 'forearm-l': [85, 510], 'hand-l': [104, 644],
  'arm-r': [609, 358], 'forearm-r': [609, 508], 'hand-r': [581, 645],
  'thigh-l': [211, 750], 'shin-l': [183, 909],
  'thigh-r': [473, 750], 'shin-r': [494, 910],
};
const ASSEMBLED = [1267, 511]; // the assembled knight's middle (px)

// Pieces the sheet didn't draw apart, cut from the assembled knight instead, with a faded edge so they
// blend into the part under them (the same style, size and place, as the sheet draws them). Each: its
// middle (px from his feet's middle, as the parts' places), how far it reaches round that (rx, ry, px),
// and how wide its faded edge is (px).
// - nose: the head piece has none (its face is blank, as the rules ask, but the nose wasn't drawn as
//   a piece); the assembled face's nose, on skin the same colour as the head piece's.
const FROM_ASSEMBLED = { nose: { x: -59, y: -636, rx: 24, ry: 20, fade: 8 } };
// KNIGHT_MATCH=0: don't match the parts again (it takes minutes); keep the places the last run found.
const MATCH = process.env.KNIGHT_MATCH !== '0';

// Where each part may be looked for on the assembled knight: a box (px from the assembled knight's
// box's top left, as shares of its width and height), so a hand isn't matched to a boot.
const ZONES = {
  head: [0.1, 0, 0.75, 0.35], hair: [0.1, 0, 0.75, 0.25],
  'brow-l': [0.2, 0.05, 0.7, 0.3], 'brow-r': [0.2, 0.05, 0.7, 0.3],
  'eye-l': [0.2, 0.05, 0.7, 0.3], 'eye-r': [0.2, 0.05, 0.7, 0.3],
  mouth: [0.2, 0.1, 0.7, 0.35], beard: [0.2, 0.1, 0.7, 0.4],
  shield: [0.3, 0, 1, 0.6], chest: [0, 0.15, 1, 0.75], hips: [0, 0.45, 1, 0.8],
  'cape-top': [0, 0.15, 1, 1], 'cape-back': [0, 0.35, 1, 1],
  'arm-l': [0, 0.2, 0.5, 0.65], 'forearm-l': [0, 0.35, 0.5, 0.8], 'hand-l': [0, 0.45, 0.5, 0.95],
  'arm-r': [0.5, 0.2, 1, 0.65], 'forearm-r': [0.5, 0.35, 1, 0.8], 'hand-r': [0.5, 0.45, 1, 0.95],
  'thigh-l': [0, 0.55, 0.55, 1], 'shin-l': [0, 0.6, 0.55, 1],
  'thigh-r': [0.45, 0.55, 1, 1], 'shin-r': [0.45, 0.6, 1, 1],
};

const sheet = await readSheet(SHEET);
const { whole, feet, box: assembledBox } = sheet.assembled(...ASSEMBLED);

const before = existsSync(join(OUT, 'knight.json')) ? JSON.parse(readFileSync(join(OUT, 'knight.json'), 'utf8')) : null;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const manifest = {
  sheet: 'images/sprites/rocco/knights-parts.png', height: whole.y1 - whole.y0 + 1,
  // The assembled knight's box on the sheet, and where his feet's middle is (px), for tools/knight-render.mjs.
  assembled: assembledBox,
  parts: {},
};
for (const [name, [x, y]] of Object.entries(PIECES)) {
  const piece = sheet.cut(sheet.take(x, y, name));
  await savePiece(piece, join(OUT, `${name}.png`));
  const old = before?.parts?.[name];
  const place = MATCH || !old ? sheet.match(piece, whole, ZONES[name])
    : { x: old.x + feet.x, y: old.y + feet.y, turn: old.turn, size: old.size, err: old.fit };
  manifest.parts[name] = {
    w: piece.w, h: piece.h,
    x: Math.round(place.x - feet.x), y: Math.round(place.y - feet.y),
    turn: place.turn, size: Number(place.size.toFixed(3)), fit: Number(place.err.toFixed(3)),
  };
  console.log(name.padEnd(14), JSON.stringify(manifest.parts[name]));
}
const left = sheet.left();
if (left.length) console.log(`Not named (${left.length}):`, left.map((b) => `${Math.round(b.cx)},${Math.round(b.cy)}`).join(' '));
for (const [name, { x, y, rx, ry, fade }] of Object.entries(FROM_ASSEMBLED)) {
  const piece = sheet.oval(feet.x + x, feet.y + y, rx, ry, fade);
  await savePiece(piece, join(OUT, `${name}.png`));
  manifest.parts[name] = { w: piece.w, h: piece.h, x, y, turn: 0, size: 1, fit: 0 };
  console.log(name.padEnd(14), 'from the assembled knight', JSON.stringify(manifest.parts[name]));
}
writeFileSync(join(OUT, 'knight.json'), JSON.stringify(manifest, null, 2));
console.log(`Knight: ${Object.keys(manifest.parts).length} parts, ${manifest.height}px tall assembled`);
