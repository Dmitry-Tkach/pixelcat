// Cuts the Storm Owl's parts into public/assets/adventure/autumn/<version>, for systems/adventure/owlRig.js,
// and measures where each part joins the others (its pivots). Two versions, from the owner's sheets in
// images/levels/autumn/boss-design/owl (VERSIONS):
// - storm-owl: owl-parts-facing-right.png, flat, turned three-quarters to the right; its face built
//   from eyes, brows and a beak put on its head;
// - storm-owl-feathery: owl-failed-parts.png, feathery; six whole heads, each its own face (angry,
//   shocked, dizzy, tired, hurt, asleep), its wings hanging from their shoulder (top left), fluffy
//   legs with talons.
// The owl is round and has no limbs that bend: its wings turn at the shoulder, its head sits on its
// body, its talons hang under it, and its face (eyes, brows, beak) is put on its head. So it's built
// from these parts, moved by the game, without any join showing (unlike the Walking Oak's long limbs).
//
// The sheet's pieces aren't in neat rows, so each is found by where it is on the sheet: PIECES lists
// each piece's middle (px, on the sheet); the piece nearest to it (within NEAR px) is that piece. A
// redrawn sheet with its pieces moved a little still cuts; one with a piece missing says so.
// Each piece: ChatGPT's faint haze cleared (as tools/sheetPieces.mjs), only its main shape kept (no
// specks), scaled by SCALE.
// Its pivots (px, in the saved picture):
// - a wing: its shoulder, the middle of its end nearest the body (the right end of a wing drawn on the
//   left, the left end of one on the right), SHOULDER of its width in; or, for a version whose wings
//   hang from their top left (wingRoot), the middle of the solid pixels in that corner (ROOT);
// - the head: its neck (the bottom middle), and its face: the dark mask the eyes sit in (FACE_DARK),
//   its two sockets' middles and sizes (eyeBack, eyeFront: x, y, w, h), and their middle (face);
// - a whole head (a version's heads: head-<face>): its bottom middle;
// - the body: its middle; the tail: its top middle; the talons, feet, legs and grabs: their top middle;
// - the eyes, brows and beaks, feathers and slashes: their middles.
// The flat version also has its pupil drawn here (PUPIL), to look about with on its plain white eyes.
// Writes owl.json: each piece's size and pivots.
// Run: node tools/cut-storm-owl.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blobs } from './sheetPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = join(ROOT, 'images/levels/autumn/boss-design/owl');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'autumn');
// The flat version's pieces (owl-parts-facing-right.png), each piece's middle on the sheet (px).
// Wings: -left (drawn on the left: the far wing, behind the body) and -right (the near wing), each
// big (spread), mid and small (folded).
const FLAT = {
  head: [727, 234], crest: [706, 58], body: [699, 621], tail: [688, 876],
  'wing-big-left': [259, 788], 'wing-mid-left': [268, 607], 'wing-small-left': [264, 433],
  'wing-big-right': [1136, 794], 'wing-mid-right': [1122, 626], 'wing-small-right': [1223, 516],
  'brow-1': [1067, 58], 'brow-2': [1277, 57], 'brow-3': [1454, 57], 'brow-4': [1068, 129], 'brow-5': [1275, 123], 'brow-6': [1454, 121],
  'eye-angry-back': [1024, 192], 'eye-angry-front': [1108, 192], 'eye-squint-back': [1229, 191], 'eye-squint-front': [1310, 192],
  'eye-sleepy-back': [1417, 196], 'eye-sleepy-front': [1491, 196],
  'eye-wide-back': [1023, 280], 'eye-wide-front': [1107, 280], 'eye-happy-back': [1227, 280], 'eye-happy-front': [1308, 280],
  'eye-blank-back': [1419, 278], 'eye-blank-front': [1492, 278],
  'beak-shut': [1031, 382], 'beak-open': [1158, 385], 'beak-wide': [1290, 394], 'beak-talk': [1417, 385],
  'feather-1': [114, 963], 'feather-2': [212, 978], 'feather-3': [1160, 971], 'feather-4': [1270, 955],
  'foot-1': [374, 979], 'foot-2': [549, 978],
  'talons-1': [773, 977], 'talons-2': [882, 972], 'talons-3': [1010, 975],
  'slash-1': [1382, 916], 'slash-2': [1426, 844], 'slash-3': [1473, 827],
};
// The feathery version's pieces (owl-failed-parts.png). Wings: wing-1 the widest to wing-4 the
// smallest (and wing-pair, two together); grab: talons reaching; leg: a fluffy leg with its talons.
const FEATHERY = {
  'head-angry': [141, 126], 'head-shocked': [410, 126], 'head-dizzy': [675, 131], 'head-tired': [933, 125], 'head-hurt': [1184, 125], 'head-asleep': [1428, 126],
  body: [173, 382], 'wing-1': [486, 379], 'wing-pair': [778, 377], 'wing-2': [1057, 374], 'wing-3': [1263, 370], 'wing-4': [1442, 361],
  'grab-1': [92, 577], 'grab-2': [311, 576], 'leg-1': [467, 580], 'leg-2': [588, 575], tail: [751, 570],
  'tuft-1': [916, 555], 'tuft-2': [1037, 557],
  'feather-1': [1162, 547], 'feather-2': [1282, 544], 'feather-3': [1390, 530], 'feather-4': [1478, 526],
  'star-1': [1305, 626], 'star-2': [1381, 605], 'star-3': [1465, 643],
};
// The versions: the sheet, the pieces, the folder, how big they're saved (scale, and eyeScale for
// the flat one's eyes, shown bigger than the sheet's other face parts, so saved at their drawn size,
// to stay sharp), and where its wings hang from (wingRoot).
// The flat owl drawn on its sheet is about 1200 px across, its wings spread; the game shows it at
// most about 600 (the fight, close up), so it's saved at half size. The feathery sheet's parts are
// drawn smaller (its heads 250 px), so they're saved at their drawn size.
const VERSIONS = [
  { name: 'storm-owl', sheet: 'owl-parts-facing-right.png', pieces: FLAT, scale: 0.5, eyeScale: 1, wingRoot: 'body-end', pupil: true },
  { name: 'storm-owl-feathery', sheet: 'owl-failed-parts.png', pieces: FEATHERY, scale: 1, wingRoot: 'top-left' },
];
const NEAR = 70; // px: how far a piece's middle may be from where PIECES says
const MIN_PIXELS = 800; // smaller blobs are specks
const HAZE = 64, SOLID = 192; // alpha below HAZE is haze, above SOLID solid, between a soft edge
const PAD = 3; // clear px kept round each piece
// The pupil it draws: px across (it's shown smaller), its colour, and its shine's size (a share).
const PUPIL = { size: 40, color: '#1f0f0a', shine: 0.13 };
const SHOULDER = 0.12; // a wing's shoulder: this share of its width in from its body's end
const FACE_DARK = 60; // the head's face mask: pixels this dark (red + green + blue, of 765)
const MASK_CORE = 4; // px of dark each way that make a pixel the mask's fill, not its outline
const ROOT_BOX = { w: 0.3, h: 0.35 }; // a hanging wing's root: the solid pixels in this top-left share

for (const version of VERSIONS) await cutVersion(version);

async function cutVersion({ name: folder, sheet, pieces, scale: SCALE, eyeScale = SCALE, wingRoot, pupil }) {
const SHEET = join(SHEETS, sheet), DIR = join(OUT, folder);
if (!existsSync(SHEET)) { console.log(`No ${sheet} yet`); return; }
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const { data, info } = await sharp(SHEET).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const alpha = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) alpha[i] = data[i * 4 + 3];
const found = blobs(alpha, W, H).filter((b) => b.n >= MIN_PIXELS).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));

// The piece nearest each listed middle.
const taken = new Set();
const boxes = {};
for (const [name, [x, y]] of Object.entries(pieces)) {
  let best = null, bestD = NEAR;
  for (const b of found) {
    const d = Math.hypot(b.cx - x, b.cy - y);
    if (d < bestD && !taken.has(b)) { best = b; bestD = d; }
  }
  if (!best) throw new Error(`${sheet}: no piece near ${name} (${x}, ${y})`);
  taken.add(best);
  boxes[name] = best;
}

// A piece cut from the sheet: its box, its haze cleared, only its biggest joined group of pixels
// kept, so a neighbour's edge or a speck in its box goes.
function cut(box) {
  const x0 = Math.max(0, box.x0 - PAD), y0 = Math.max(0, box.y0 - PAD);
  const w = Math.min(W, box.x1 + PAD + 1) - x0, h = Math.min(H, box.y1 + PAD + 1) - y0;
  const px = Buffer.alloc(w * h * 4), a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = ((y0 + y) * W + x0 + x) * 4, to = (y * w + x) * 4;
    data.copy(px, to, from, from + 4);
    a[y * w + x] = Math.max(0, Math.min(255, Math.round(((data[from + 3] - HAZE) * 255) / (SOLID - HAZE))));
  }
  // Its pixels joined together (by any pixel not clear); the biggest group is the piece.
  const regions = [];
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || a[s] === 0) continue;
    const region = [s], st = [s]; seen[s] = 1;
    while (st.length) {
      const i = st.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && a[j] > 0) { seen[j] = 1; st.push(j); region.push(j); }
    }
    regions.push(region);
  }
  const main = regions.reduce((m, r) => (r.length > m.length ? r : m), []);
  const inMain = new Uint8Array(w * h);
  for (const i of main) inMain[i] = 1;
  for (let i = 0; i < w * h; i++) px[i * 4 + 3] = inMain[i] ? a[i] : 0;
  return { px, w, h };
}

const middleOf = (p, x0, y0, x1, y1, test = (i) => p.px[i * 4 + 3] >= 128) => {
  let sx = 0, sy = 0, n = 0;
  for (let y = Math.max(0, y0); y <= Math.min(p.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(p.w - 1, x1); x++) if (test(y * p.w + x)) { sx += x; sy += y; n++; }
  return n ? { x: sx / n, y: sy / n } : null;
};
const round = (v) => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, Math.round(n * 10) / 10]));

const manifest = { scale: SCALE, parts: {} };
for (const [name, box] of Object.entries(boxes)) {
  const drawn = cut(box);
  const scale = name.startsWith('eye-') ? eyeScale : SCALE;
  const w = Math.max(1, Math.round(drawn.w * scale)), h = Math.max(1, Math.round(drawn.h * scale));
  const { data: px } = await sharp(drawn.px, { raw: { width: drawn.w, height: drawn.h, channels: 4 } }).resize(w, h, { kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
  const p = { px, w, h };
  const pivots = {};
  if (name.startsWith('wing-') && wingRoot === 'top-left') {
    // A hanging wing's shoulder: its top-left corner, where it's joined on.
    pivots.shoulder = middleOf(p, 0, 0, Math.round(w * ROOT_BOX.w), Math.round(h * ROOT_BOX.h));
  } else if (name.startsWith('wing-')) {
    // Its shoulder: the end nearest the body.
    const left = name.endsWith('-left');
    const band = Math.round(w * SHOULDER);
    const x0 = left ? w - 1 - band * 2 : 0, x1 = left ? w - 1 : band * 2;
    const end = middleOf(p, x0, 0, x1, h - 1);
    pivots.shoulder = { x: left ? w - 1 - band : band, y: end.y };
  } else if (name === 'head') {
    pivots.neck = { x: middleOf(p, 0, Math.round(h * 0.85), w - 1, h - 1).x, y: h * 0.92 };
    // Its face: the dark mask the eyes sit in, a goggle of two sockets. Each socket's middle and size:
    // the mask split where it's narrowest (fewest dark pixels in a column) near its middle.
    // Dark, with dark all round it (MASK_CORE px each way): the mask's fill, not the thin outline.
    const darkAt = (i) => px[i * 4 + 3] > 200 && px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] < FACE_DARK * 3;
    const dark = (i) => { const x = i % w, y = (i / w) | 0; return [[0, 0], [MASK_CORE, 0], [-MASK_CORE, 0], [0, MASK_CORE], [0, -MASK_CORE]].every(([dx, dy]) => x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && darkAt((y + dy) * w + x + dx)); };
    const area = { x0: Math.round(w * 0.15), y0: Math.round(h * 0.3), x1: Math.round(w * 0.97), y1: Math.round(h * 0.85) };
    const column = (x) => { let n = 0; for (let y = area.y0; y <= area.y1; y++) if (dark(y * w + x)) n++; return n; };
    let left = area.x1, right = area.x0;
    for (let x = area.x0; x <= area.x1; x++) if (column(x)) { left = Math.min(left, x); right = Math.max(right, x); }
    let split = Math.round((left + right) / 2);
    for (let x = Math.round(left + (right - left) * 0.35); x <= left + (right - left) * 0.65; x++) if (column(x) < column(split)) split = x;
    const socket = (x0, x1) => {
      const mid = middleOf(p, x0, area.y0, x1, area.y1, dark);
      let top = area.y1, bottom = area.y0;
      for (let y = area.y0; y <= area.y1; y++) for (let x = x0; x <= x1; x++) if (dark(y * w + x)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
      return { x: mid.x, y: mid.y, w: x1 - x0, h: bottom - top };
    };
    pivots.eyeBack = socket(left, split);
    pivots.eyeFront = socket(split, right);
    pivots.face = { x: (left + right) / 2, y: (pivots.eyeBack.y + pivots.eyeFront.y) / 2 };
  } else if (name.startsWith('head-')) {
    // A whole head: its bottom middle, so heads of a little different sizes swap with no jump.
    pivots.bottom = { x: middleOf(p, 0, Math.round(h * 0.8), w - 1, h - 1).x, y: h * 0.97 };
  } else if (name === 'tail' || /^(talons|foot|leg|grab)/.test(name)) {
    pivots.top = { x: middleOf(p, 0, 0, w - 1, Math.round(h * 0.2)).x, y: h * 0.1 };
  }
  pivots.middle = { x: w / 2, y: h / 2 };
  await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(DIR, `${name}.png`));
  manifest.parts[name] = { w, h, pivots: Object.fromEntries(Object.entries(pivots).map(([k, v]) => [k, round(v)])) };
}
// Its pupil, drawn here (SVG through sharp): the sheet's eyes have their pupils drawn in, so they
// can't look about. The game puts this on its plain white eyes (eye-blank), where the cat is. The
// colour of the sheet's pupils and outline, with a small shine, as on the owner's eyes.
if (pupil) {
  const { size, color, shine } = PUPIL;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="${color}"/><circle cx="${size * 0.36}" cy="${size * 0.34}" r="${size * shine}" fill="#ffffff"/></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(join(DIR, 'pupil.png'));
  manifest.parts.pupil = { w: size, h: size, pivots: { middle: { x: size / 2, y: size / 2 } } };
}
writeFileSync(join(DIR, 'owl.json'), JSON.stringify(manifest, null, 2));
console.log(`${folder}: ${Object.keys(manifest.parts).length} parts`);
}
