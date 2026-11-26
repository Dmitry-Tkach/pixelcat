// Cuts the Storm Owl's parts into public/assets/adventure/autumn/<version>, for systems/adventure/owlRig.js,
// and measures where each part joins the others (its pivots). Two versions, from the owner's sheets in
// images/levels/autumn/boss-design/owl (VERSIONS):
// - storm-owl: owl-parts-facing-right.png, flat, turned three-quarters to the right;
// - storm-owl-feathery: owl-detailed-parts.png, feathery.
// Both are built from parts: a head with no face, and its eyes, brows and beak put on it, so its eyes
// can follow the cat and its mouth can move.
//
// The sheets' pieces aren't in neat rows, so each is found by where it is on the sheet: a version's
// pieces list each piece's middle (px, on the sheet); the piece nearest to it (within NEAR px) is that
// piece. A redrawn sheet with its pieces moved a little still cuts; one with a piece missing says so.
// Each piece: ChatGPT's faint haze cleared (as tools/sheetPieces.mjs), only its main shape kept (no
// specks), scaled by its version's scale.
// Its pivots (px, in the saved picture):
// - a wing: its shoulder: for wings drawn reaching out sideways, the middle of its end nearest the body
//   (the right end of a wing drawn on the left, the left end of one on the right), SHOULDER of its
//   width in; for wings drawn hanging from their top left (wingRoot), the middle of the solid pixels
//   in that corner (ROOT_BOX);
// - the flat head: its neck (the bottom middle), and its face: the dark mask the eyes sit in
//   (FACE_DARK), its two sockets' middles and sizes (eyeBack, eyeFront: x, y, w, h), and their middle;
// - the tail, talons, feet and legs: their top middle;
// - everything else: its middle.
// A version's plain eyes (blankEyes) are also saved with their drawn pupils painted out (<eye>-blank),
// with their white's middle and size, and its pupil is drawn here (PUPIL), for the game to put on them,
// looking at the cat.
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
// The feathery version's pieces (owl-detailed-parts.png). Its head has no face; its back of the head
// is for turning away. Wings: spread (a pair), big, and small (hanging from their shoulder, top left).
// Legs hanging; grabs: talons reaching. Eyes in pairs (back: the far eye, on the left; front: the
// near): wide (one piece, both eyes), angry, side (glancing), plain, dizzy, sleepy. Brows in pairs,
// 1 the angriest. Beaks: shut, wide open, small with its tongue out, with its tongue out, grimacing
// (teeth), half open; and tongues.
const FEATHERY = {
  head: [150, 140], 'head-back': [441, 138], 'ear-left': [813, 78], 'ear-right': [1009, 87],
  'wing-spread-left': [134, 378], 'wing-spread-right': [386, 386], 'wing-big-1': [626, 393], 'wing-big-2': [878, 397],
  'wing-1': [1051, 413], 'wing-2': [1163, 408],
  body: [165, 588], 'body-back': [465, 579], tail: [701, 579], 'tuft-1': [867, 581], 'tuft-2': [977, 577],
  'leg-1': [104, 748], 'leg-2': [264, 758], 'leg-3': [404, 743], 'leg-4': [547, 747], 'legs-pair': [706, 745],
  'grab-1': [905, 746], 'grab-2': [1080, 741], 'grab-3': [1258, 741], 'grab-4': [1440, 750],
  'eyes-wide': [1284, 49],
  'eye-angry-back': [1251, 126], 'eye-angry-front': [1321, 127], 'eye-side-back': [1248, 197], 'eye-side-front': [1325, 197],
  'eye-plain-back': [1253, 262], 'eye-plain-front': [1319, 262], 'eye-dizzy-back': [1249, 330], 'eye-dizzy-front': [1321, 330],
  'eye-sleepy-back': [1251, 389], 'eye-sleepy-front': [1320, 389],
  'brow-1-back': [1406, 34], 'brow-1-front': [1487, 35], 'brow-2-back': [1410, 90], 'brow-2-front': [1486, 92],
  'brow-3-back': [1410, 147], 'brow-3-front': [1487, 145], 'brow-4-back': [1408, 203], 'brow-4-front': [1485, 203],
  'brow-5-back': [1406, 251], 'brow-5-front': [1485, 252], 'brow-6-back': [1408, 321], 'brow-6-front': [1490, 321],
  'brow-7-back': [1412, 390], 'brow-7-front': [1486, 389],
  'beak-shut': [1255, 464], 'beak-wide': [1339, 469], 'beak-tongue-small': [1413, 464], 'beak-tongue': [1487, 472],
  'beak-grimace': [1373, 558], 'beak-half': [1472, 556], 'tongue-1': [1383, 639], 'tongue-2': [1478, 635],
  // Loose feathers (red and pale), popping off it when it's hurt.
  'feather-1': [1074, 590], 'feather-2': [1158, 583], 'feather-3': [1233, 588], 'feather-4': [1275, 630],
};
// The versions: the sheet, the pieces, the folder, how big they're saved (scale, and eyeScale for
// the flat one's eyes, shown bigger than the sheet's other face parts, so saved at their drawn size,
// to stay sharp), where its wings hang from (wingRoot), its smallest piece (minPixels), its plain
// eyes (blankEyes, cleaned for the game's pupils), and pieces it borrows from another sheet (borrow:
// that sheet, its pieces, at their drawn size, with their white's middle and size).
// The flat owl drawn on its sheet is about 1200 px across, its wings spread; the game shows it at
// most about 600 (the fight, close up), so it's saved at half size. The feathery sheet's parts are
// drawn smaller (its head 290 px), so they're saved at their drawn size.
const VERSIONS = [
  { name: 'storm-owl', sheet: 'owl-parts-facing-right.png', pieces: FLAT, scale: 0.5, eyeScale: 1, wingRoot: 'body-end', minPixels: 800, faceMask: true },
  { name: 'storm-owl-feathery', sheet: 'owl-detailed-parts.png', pieces: FEATHERY, scale: 1, wingRoot: 'top-left', minPixels: 500, blankEyes: ['eye-plain-back', 'eye-plain-front'],
    // The flat owl's happy eyes (^ ^), for its laugh: its own sheet has none (the owner's choice).
    borrow: [{ sheet: 'owl-parts-facing-right.png', pieces: { 'eye-happy-back': FLAT['eye-happy-back'], 'eye-happy-front': FLAT['eye-happy-front'] }, minPixels: 800 }] },
];
const NEAR = 70; // px: how far a piece's middle may be from where its list says
const HAZE = 64, SOLID = 192; // alpha below HAZE is haze, above SOLID solid, between a soft edge
const PAD = 3; // clear px kept round each piece
// The pupil it draws: px across (it's shown smaller), its colour, and its shine's size (a share).
const PUPIL = { size: 40, color: '#1f0f0a', shine: 0.13 };
const SHOULDER = 0.12; // a sideways wing's shoulder: this share of its width in from its body's end
const ROOT_BOX = { w: 0.3, h: 0.35 }; // a hanging wing's root: the solid pixels in this top-left share
const FACE_DARK = 60; // the flat head's face mask: pixels this dark (red + green + blue, of 765)
const MASK_CORE = 4; // px of dark each way that make a pixel the mask's fill, not its outline
// An eye's white: pixels this light in every colour (of 255), their colours this close, in a patch of
// at least minPx pixels.
const EYE_WHITE = { min: 218, grey: 28, minPx: 300 };

for (const version of VERSIONS) await cutVersion(version);

async function cutVersion({ name: folder, sheet, pieces, scale: SCALE, eyeScale = SCALE, wingRoot, minPixels, faceMask, blankEyes = [], borrow = [] }) {
  const SHEET = join(SHEETS, sheet), DIR = join(OUT, folder);
  if (!existsSync(SHEET)) { console.log(`No ${sheet} yet`); return; }
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });

  const { data, info } = await sharp(SHEET).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const alpha = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) alpha[i] = data[i * 4 + 3];
  const found = blobs(alpha, W, H).filter((b) => b.n >= minPixels).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));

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
  const cut = (box) => {
    const x0 = Math.max(0, box.x0 - PAD), y0 = Math.max(0, box.y0 - PAD);
    const w = Math.min(W, box.x1 + PAD + 1) - x0, h = Math.min(H, box.y1 + PAD + 1) - y0;
    const px = Buffer.alloc(w * h * 4), a = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const from = ((y0 + y) * W + x0 + x) * 4, to = (y * w + x) * 4;
      data.copy(px, to, from, from + 4);
      a[y * w + x] = Math.max(0, Math.min(255, Math.round(((data[from + 3] - HAZE) * 255) / (SOLID - HAZE))));
    }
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
  };

  const manifest = { scale: SCALE, parts: {} };
  for (const [name, box] of Object.entries(boxes)) {
    const drawn = cut(box);
    const scale = name.startsWith('eye') ? eyeScale : SCALE;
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
      pivots.shoulder = { x: left ? w - 1 - band : band, y: middleOf(p, x0, 0, x1, h - 1).y };
    } else if (name === 'head' && faceMask) {
      pivots.neck = { x: middleOf(p, 0, Math.round(h * 0.85), w - 1, h - 1).x, y: h * 0.92 };
      Object.assign(pivots, faceSockets(p));
    } else if (name === 'tail' || /^(talons|foot|leg|grab)/.test(name)) {
      pivots.top = { x: middleOf(p, 0, 0, w - 1, Math.round(h * 0.2)).x, y: h * 0.1 };
    }
    pivots.middle = { x: w / 2, y: h / 2 };
    await save(px, w, h, join(DIR, `${name}.png`));
    manifest.parts[name] = { w, h, pivots: rounded(pivots) };
    // A plain eye: its drawn pupil painted out, for the game's own pupils.
    if (blankEyes.includes(name)) {
      const eye = whiteEye(p);
      if (!eye) throw new Error(`${sheet}: no white in ${name}`);
      await save(eye.px, w, h, join(DIR, `${name}-blank.png`));
      manifest.parts[`${name}-blank`] = { w, h, pivots: rounded({ middle: { x: w / 2, y: h / 2 }, white: eye.white }) };
    }
  }
  // Pieces borrowed from another sheet, at their drawn size: an eye with its white's middle and size.
  for (const { sheet: other, pieces: wanted, minPixels: min } of borrow) {
    const { data: d, info: inf } = await sharp(join(SHEETS, other)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const a = new Uint8Array(inf.width * inf.height);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    const there = blobs(a, inf.width, inf.height).filter((b) => b.n >= min).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));
    for (const [name, [x, y]] of Object.entries(wanted)) {
      const box = there.reduce((best, b) => (Math.hypot(b.cx - x, b.cy - y) < Math.hypot(best.cx - x, best.cy - y) ? b : best));
      if (Math.hypot(box.cx - x, box.cy - y) > NEAR) throw new Error(`${other}: no piece near ${name}`);
      const w = box.x1 - box.x0 + 1 + PAD * 2, h = box.y1 - box.y0 + 1 + PAD * 2, px = Buffer.alloc(w * h * 4);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
        const sx = box.x0 - PAD + xx, sy = box.y0 - PAD + yy;
        if (sx < 0 || sy < 0 || sx >= inf.width || sy >= inf.height) continue;
        const from = (sy * inf.width + sx) * 4, to = (yy * w + xx) * 4;
        d.copy(px, to, from, from + 4);
        px[to + 3] = Math.max(0, Math.min(255, Math.round(((d[from + 3] - HAZE) * 255) / (SOLID - HAZE))));
      }
      await save(px, w, h, join(DIR, `${name}.png`));
      const eye = whiteEye({ px, w, h });
      manifest.parts[name] = { w, h, pivots: rounded({ middle: { x: w / 2, y: h / 2 }, ...(eye && { white: eye.white }) }) };
    }
  }
  // Its pupil, drawn here (SVG through sharp): the sheets' eyes have their pupils drawn in, so they
  // can't look about. The game puts this on its plain white eyes, where the cat is. The colour of the
  // sheet's pupils and outline, with a small shine, as on the owner's eyes.
  const { size, color, shine } = PUPIL;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="${color}"/><circle cx="${size * 0.36}" cy="${size * 0.34}" r="${size * shine}" fill="#ffffff"/></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(join(DIR, 'pupil.png'));
  manifest.parts.pupil = { w: size, h: size, pivots: { middle: { x: size / 2, y: size / 2 } } };
  writeFileSync(join(DIR, 'owl.json'), JSON.stringify(manifest, null, 2));
  console.log(`${folder}: ${Object.keys(manifest.parts).length} parts`);
}

function save(px, w, h, file) {
  return sharp(px, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(file);
}

function middleOf(p, x0, y0, x1, y1, test = (i) => p.px[i * 4 + 3] >= 128) {
  let sx = 0, sy = 0, n = 0;
  for (let y = Math.max(0, y0); y <= Math.min(p.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(p.w - 1, x1); x++) if (test(y * p.w + x)) { sx += x; sy += y; n++; }
  return n ? { x: sx / n, y: sy / n } : null;
}

function rounded(pivots) {
  return Object.fromEntries(Object.entries(pivots).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([kk, n]) => [kk, Math.round(n * 10) / 10]))]));
}

// The flat head's face: the dark mask the eyes sit in, a goggle of two sockets. Each socket's middle
// and size: the mask split where it's narrowest (fewest dark pixels in a column) near its middle.
function faceSockets(p) {
  const { w, h, px } = p;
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
  const eyeBack = socket(left, split), eyeFront = socket(split, right);
  return { eyeBack, eyeFront, face: { x: (left + right) / 2, y: (eyeBack.y + eyeFront.y) / 2 } };
}

// A plain eye with its drawn pupil painted out: its white (its biggest patch of EYE_WHITE), and what
// lies inside the white (the pupil and its shine: what can't reach the white's box's edge without
// crossing the white) painted the white's own colour. Returns { px, white: its middle and size }.
function whiteEye(p) {
  const { w, h } = p, n = w * h, px = Buffer.from(p.px);
  const white = (i) => px[i * 4 + 3] > 200 && Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > EYE_WHITE.min && Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < EYE_WHITE.grey;
  const label = new Uint8Array(n);
  let patch = [];
  for (let s0 = 0; s0 < n; s0++) {
    if (label[s0] || !white(s0)) continue;
    const g = [s0], st = [s0]; label[s0] = 1;
    while (st.length) { const i = st.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !label[j] && white(j)) { label[j] = 1; st.push(j); g.push(j); } }
    if (g.length > patch.length) patch = g;
  }
  if (patch.length < EYE_WHITE.minPx) return null;
  const own = new Uint8Array(n);
  let x0 = w, y0 = h, x1 = 0, y1 = 0, r = 0, gr = 0, b = 0;
  for (const i of patch) { own[i] = 1; const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); r += px[i * 4]; gr += px[i * 4 + 1]; b += px[i * 4 + 2]; }
  const colour = [r, gr, b].map((c) => Math.round(c / patch.length));
  // From the box's edge, everything not white: outside. What's left (not white, not outside): inside.
  const outside = new Uint8Array(n), st = [];
  for (let x = x0; x <= x1; x++) for (const y of [y0, y1]) if (!own[y * w + x] && !outside[y * w + x]) { outside[y * w + x] = 1; st.push(y * w + x); }
  for (let y = y0; y <= y1; y++) for (const x of [x0, x1]) if (!own[y * w + x] && !outside[y * w + x]) { outside[y * w + x] = 1; st.push(y * w + x); }
  while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; for (const [j, jx, jy] of [[i - 1, x - 1, y], [i + 1, x + 1, y], [i - w, x, y - 1], [i + w, x, y + 1]]) if (jx >= x0 && jx <= x1 && jy >= y0 && jy <= y1 && !own[j] && !outside[j]) { outside[j] = 1; st.push(j); } }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    if (own[i] || outside[i]) continue;
    px[i * 4] = colour[0]; px[i * 4 + 1] = colour[1]; px[i * 4 + 2] = colour[2];
  }
  return { px, white: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}
