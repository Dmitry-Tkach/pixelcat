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
  // Its round eyes (row 4), their pupils painted out (blankEyes), to lay over a head's own eyes.
  'eye-wide-back': [188, 695], 'eye-wide-front': [246, 696],
  // Its beaks (row 4), to put on a head redrawn without its beak (beakless): shut, wide open, open
  // with its tongue out, and a tongue on its own.
  'beak-shut': [698, 700], 'beak-wide': [773, 699], 'beak-tongue': [855, 697], tongue: [942, 675],
};
// The versions: the sheet, the pieces, the folder, how big they're saved (scale, and eyeScale for
// the flat one's eyes, shown bigger than the sheet's other face parts, so saved at their drawn size,
// to stay sharp), and where its wings hang from (wingRoot).
// The flat owl drawn on its sheet is about 1200 px across, its wings spread; the game shows it at
// most about 600 (the fight, close up), so it's saved at half size. The feathery sheet's parts are
// drawn smaller (its heads 250 px), so they're saved at their drawn size.
const VERSIONS = [
  { name: 'storm-owl', sheet: 'owl-parts-facing-right.png', pieces: FLAT, scale: 0.5, eyeScale: 1, wingRoot: 'body-end', pupil: true },
  { name: 'storm-owl-feathery', sheet: 'owl-failed-parts.png', pieces: FEATHERY, scale: 1, wingRoot: 'top-left', pupil: true, lookingHeads: ['head-angry', 'head-shocked'], redrawn: { 'head-angry': 'head-angry-no-pupils.png' }, blankEyes: ['eye-wide-back', 'eye-wide-front'], lid: true, beakless: true },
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
// A feathery head's eye whites: pixels this light in every colour (of 255), in patches of at least
// minPx pixels.
const EYE_WHITE = { min: 218, grey: 28, minPx: 300 };
// A drawn pupil touching its eye's outline: dark pixels at least PUPIL_CORE px deep (the outline is
// thinner), within PUPIL_NEAR px of the white, in a spot no bigger than PUPIL_MAX px across.
// PUPIL_LOW: its middle at least this share down the eye's white (the brow lies over the eye's top).
const PUPIL_CORE = 3, PUPIL_NEAR = 10, PUPIL_MAX = 34, PUPIL_LOW = 0.25;
// The angry lid it draws: px wide and tall (it's scaled to each eye), and its colour.
const LID = { w: 120, h: 40, color: '#24100b' };
// A head's drawn beak: at least BEAK_MIN yellow pixels.
const BEAK_MIN = 400;
const PUPIL_SHARE = 0.38; // a pupil not drawn: this share of its eye's radius
const ROOT_BOX = { w: 0.3, h: 0.35 }; // a hanging wing's root: the solid pixels in this top-left share

for (const version of VERSIONS) await cutVersion(version);

async function cutVersion({ name: folder, sheet, pieces, scale: SCALE, eyeScale = SCALE, wingRoot, pupil, lookingHeads = [], redrawn = {}, blankEyes = [], lid, beakless }) {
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

// A head's eyes: its two biggest white patches (EYE_WHITE), left to right, each with its middle, its
// size, and its pupil's radius (the dark drawn inside the white); and `overlay`, a picture the head's
// size with those eyes painted plain white (their pupils and shine filled with the white's colour),
// to lay over the head.
function whiteEyes(p) {
  const { w, h, px } = p, n = w * h;
  const white = (i) => px[i * 4 + 3] > 200 && Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > EYE_WHITE.min && Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) - Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < EYE_WHITE.grey;
  const label = new Int32Array(n).fill(-1), groups = [];
  for (let s0 = 0; s0 < n; s0++) {
    if (label[s0] >= 0 || !white(s0)) continue;
    const g = [s0], st = [s0]; label[s0] = groups.length;
    while (st.length) { const i = st.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && label[j] < 0 && white(j)) { label[j] = groups.length; st.push(j); g.push(j); } }
    groups.push(g);
  }
  const eyes = groups.filter((g) => g.length >= EYE_WHITE.minPx).sort((a, b) => b.length - a.length).slice(0, 2);
  const overlay = Buffer.alloc(n * 4);
  const out = eyes.map((g) => {
    let x0 = w, y0 = h, x1 = 0, y1 = 0, r = 0, gr = 0, b = 0;
    for (const i of g) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); r += px[i * 4]; gr += px[i * 4 + 1]; b += px[i * 4 + 2]; }
    const colour = [r / g.length, gr / g.length, b / g.length].map(Math.round);
    // Its holes (the drawn pupil and its shine): in its box, what the outside can't reach without
    // crossing the white.
    const bw = x1 - x0 + 3, bh = y1 - y0 + 3, inside = new Uint8Array(bw * bh), outside = new Uint8Array(bw * bh);
    const own = new Set(g);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const sx = x0 - 1 + x, sy = y0 - 1 + y; inside[y * bw + x] = sx >= 0 && sy >= 0 && sx < w && sy < h && own.has(sy * w + sx) ? 1 : 0; }
    const st = [0]; outside[0] = 1;
    while (st.length) { const i = st.pop(), x = i % bw; for (const j of [x > 0 ? i - 1 : -1, x < bw - 1 ? i + 1 : -1, i - bw, i + bw]) if (j >= 0 && j < bw * bh && !outside[j] && !inside[j]) { outside[j] = 1; st.push(j); } }
    // Its drawn pupil, where it touches the eye's outline (not a hole): a thick round dark spot near
    // the white (the outline is a thin line): dark pixels at least PUPIL_CORE px deep, grown back by
    // as much, in clusters no bigger than PUPIL_MAX across.
    const near = { x0: Math.max(0, x0 - PUPIL_NEAR), y0: Math.max(0, y0 - PUPIL_NEAR), x1: Math.min(w - 1, x1 + PUPIL_NEAR), y1: Math.min(h - 1, y1 + PUPIL_NEAR) };
    const dark = (x, y) => x >= near.x0 && x <= near.x1 && y >= near.y0 && y <= near.y1 && px[(y * w + x) * 4 + 3] > 200 && px[(y * w + x) * 4] + px[(y * w + x) * 4 + 1] + px[(y * w + x) * 4 + 2] < 200;
    const deep = (x, y, d) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (!dark(x + dx, y + dy)) return false; return true; };
    // The deep dark pixels, in spots (joined together), each grown back by PUPIL_CORE px.
    const deepPx = new Set();
    for (let y = near.y0; y <= near.y1; y++) for (let x = near.x0; x <= near.x1; x++) if (deep(x, y, PUPIL_CORE)) deepPx.add(y * w + x);
    const spot = new Set();
    let px0 = x0, py0 = y0, px1 = x1, py1 = y1;
    const seenDeep = new Set();
    for (const s0 of deepPx) {
      if (seenDeep.has(s0)) continue;
      const blob = [s0], st2 = [s0]; seenDeep.add(s0);
      while (st2.length) { const i = st2.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (deepPx.has(j) && !seenDeep.has(j)) { seenDeep.add(j); st2.push(j); blob.push(j); } }
      let bx0 = w, by0 = h, bx1 = 0, by1 = 0, cx = 0, cy = 0;
      for (const i of blob) { const x = i % w, y = (i / w) | 0; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); cx += x; cy += y; }
      cx /= blob.length; cy /= blob.length;
      // A pupil: round and small (not the brow, a long bar), its middle in the eye's lower part (the
      // brow lies over its top).
      const size = Math.max(bx1 - bx0, by1 - by0) + PUPIL_CORE * 2;
      if (size > PUPIL_MAX || cx < x0 || cx > x1 || cy < y0 + (y1 - y0) * PUPIL_LOW || cy > y1 + PUPIL_CORE) continue;
      for (const i of blob) { const x = i % w, y = (i / w) | 0; for (let dy = -PUPIL_CORE; dy <= PUPIL_CORE; dy++) for (let dx = -PUPIL_CORE; dx <= PUPIL_CORE; dx++) spot.add((y + dy) * w + x + dx); }
      px0 = Math.min(px0, bx0 - PUPIL_CORE); px1 = Math.max(px1, bx1 + PUPIL_CORE); py0 = Math.min(py0, by0 - PUPIL_CORE); py1 = Math.max(py1, by1 + PUPIL_CORE);
    }
    let holes = 0, sx = 0, sy = 0, cnt = 0;
    const paint = (fx, fy) => { const o = (fy * w + fx) * 4; overlay[o] = colour[0]; overlay[o + 1] = colour[1]; overlay[o + 2] = colour[2]; overlay[o + 3] = 255; };
    for (const i of spot) paint(i % w, (i / w) | 0);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const k = y * bw + x; if (outside[k]) continue;
      const fx = x0 - 1 + x, fy = y0 - 1 + y;
      if (!inside[k]) holes++;
      paint(fx, fy);
      sx += fx; sy += fy; cnt++;
    }
    for (const i of spot) { sx += i % w; sy += (i / w) | 0; cnt++; }
    const pupilArea = holes + spot.size;
    return { x: sx / cnt, y: sy / cnt, w: Math.max(x1, px1) - Math.min(x0, px0) + 1, h: Math.max(y1, py1) - Math.min(y0, py0) + 1, pupil: Math.sqrt(pupilArea / Math.PI) };
  }).sort((a, b) => a.x - b.x);
  out.overlay = overlay;
  return out;
}

// Where a head's drawn beak is: its biggest patch of yellow (BEAK_YELLOW) in its lower part: the top
// middle of it, and its size. Or null.
function beakOf(p) {
  const { w, h, px } = p, n = w * h;
  const yellow = (i) => px[i * 4 + 3] > 128 && px[i * 4] > 200 && px[i * 4 + 1] > 130 && px[i * 4 + 2] < 110 && px[i * 4] - px[i * 4 + 2] > 120;
  const seen = new Uint8Array(n);
  let beak = [];
  for (let s0 = Math.floor(n * 0.3); s0 < n; s0++) {
    if (seen[s0] || !yellow(s0)) continue;
    const g = [s0], st = [s0]; seen[s0] = 1;
    while (st.length) { const i = st.pop(), x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && yellow(j)) { seen[j] = 1; st.push(j); g.push(j); } }
    if (g.length > beak.length) beak = g;
  }
  if (beak.length < BEAK_MIN) return null;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (const i of beak) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x: (x0 + x1) / 2, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const middleOf = (p, x0, y0, x1, y1, test = (i) => p.px[i * 4 + 3] >= 128) => {
  let sx = 0, sy = 0, n = 0;
  for (let y = Math.max(0, y0); y <= Math.min(p.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(p.w - 1, x1); x++) if (test(y * p.w + x)) { sx += x; sy += y; n++; }
  return n ? { x: sx / n, y: sy / n } : null;
};
const round = (v) => Object.fromEntries(Object.entries(v).map(([k, n]) => [k, Math.round(n * 10) / 10]));

const manifest = { scale: SCALE, parts: {} };
const extra = {}; // pictures made from a piece (a head's eyes), added to the list after it
for (const [name, box] of Object.entries(boxes)) {
  let drawn = cut(box);
  // A piece the owner redrew on its own (redrawn: a head with plain eyes, no pupils), if it's there:
  // it takes the sheet's piece's place, at the sheet's piece's size.
  const own = redrawn[name] && join(SHEETS, redrawn[name]);
  if (own && existsSync(own)) {
    const { data: d, info: inf } = await sharp(own).ensureAlpha().resize(drawn.w, drawn.h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
    drawn = { px: d, w: inf.width, h: inf.height };
    console.log(`${name}: the owner's redrawn ${redrawn[name]}`);
  }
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
    // Its beak: where the drawn one is, and the head redrawn without it by the owner, if it's there
    // (beakless: head-<face>-no-beak.png), so the game can put its own beaks there and move its mouth.
    if (beakless) {
      pivots.beak = beakOf(p);
      const own = join(SHEETS, `${name}-no-beak.png`);
      if (pivots.beak && existsSync(own)) {
        const { data: d } = await sharp(own).ensureAlpha().resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
        await sharp(d, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(DIR, `${name}-nobeak.png`));
        extra[`${name}-nobeak`] = { w, h, pivots: {} };
        console.log(`${name}: the owner's beakless head`);
      }
    }
    // A head whose eyes can look about (lookingHeads): its two eyes found, and a picture of them with
    // their drawn pupils painted out (head-<face>-eyes), laid over the head, so the game's own
    // pupils can look at the cat.
    if (lookingHeads.includes(name)) {
      const eyes = whiteEyes(p);
      if (eyes.length === 2) {
        // A pupil not drawn (a head redrawn with plain eyes) is PUPIL_SHARE of the eye's size.
        [pivots.eyeBack, pivots.eyeFront] = eyes.map(({ x, y, w: ew, h: eh, pupil: pr }) => ({ x, y, w: ew, h: eh, pupil: pr || (Math.min(ew, eh) / 2) * PUPIL_SHARE }));
        await sharp(eyes.overlay, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(DIR, `${name}-eyes.png`));
        extra[`${name}-eyes`] = { w, h, pivots: {} };
      } else console.log(`${name}: its two eyes not found (${eyes.length})`);
    }
  } else if (name === 'tail' || /^(talons|foot|leg|grab)/.test(name)) {
    pivots.top = { x: middleOf(p, 0, 0, w - 1, Math.round(h * 0.2)).x, y: h * 0.1 };
  }
  pivots.middle = { x: w / 2, y: h / 2 };
  // A round eye to lay over a head's: its drawn pupil painted out; its white's middle and size.
  if (blankEyes.includes(name)) {
    const found = whiteEyes(p), [eye] = found;
    if (eye) {
      const out = Buffer.from(px), over = found.overlay;
      for (let i = 0; i < w * h; i++) if (over[i * 4 + 3]) { out[i * 4] = over[i * 4]; out[i * 4 + 1] = over[i * 4 + 1]; out[i * 4 + 2] = over[i * 4 + 2]; }
      await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(join(DIR, `${name}-blank.png`));
      extra[`${name}-blank`] = { w, h, pivots: { middle: { x: w / 2, y: h / 2 }, white: round({ x: eye.x, y: eye.y, w: eye.w, h: eye.h }) } };
    }
  }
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
// An angry lid, drawn here (SVG through sharp): a dark bar, thicker at its inner end, to lay over the
// top of a plain eye, slanting towards the beak (the owner's angry eyes, whose pupils touch their lids,
// can't be cleaned, so their look is drawn again over clean round eyes). The colour of the sheet's lids.
if (lid) {
  const { w, h, color } = LID;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="M4 ${h * 0.45} Q${w * 0.5} ${h * 0.05} ${w - 4} ${h * 0.08} L${w - 2} ${h * 0.92} Q${w * 0.5} ${h * 0.75} 4 ${h * 0.88} Z" fill="${color}" stroke="${color}" stroke-width="3" stroke-linejoin="round"/></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(join(DIR, 'lid.png'));
  manifest.parts.lid = { w, h, pivots: { middle: { x: w / 2, y: h / 2 } } };
}
Object.assign(manifest.parts, extra);
writeFileSync(join(DIR, 'owl.json'), JSON.stringify(manifest, null, 2));
console.log(`${folder}: ${Object.keys(manifest.parts).length} parts`);
}
