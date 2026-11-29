// Cuts the Storm Owl's parts (the owner's sheet images/levels/autumn/boss-design/owl/owl-detailed-parts.png,
// feathery, turned three-quarters to the right) into public/assets/adventure/autumn/storm-owl, for
// systems/adventure/owlRig.js, and measures where each part joins the others (its pivots). It's built
// from parts: a head with no face, and its eyes, brows and beak put on it, so its eyes can follow the
// cat and its mouth can move.
//
// The sheet's pieces aren't in neat rows, so each is found by where it is on the sheet: PIECES lists
// each piece's middle (px, on the sheet); the piece nearest to it (within NEAR px) is that piece. A
// redrawn sheet with its pieces moved a little still cuts; one with a piece missing says so.
// Each piece: ChatGPT's faint haze cleared (as tools/sheetPieces.mjs), only its main shape kept (no
// specks), at its drawn size.
// Its pivots (px, in the saved picture):
// - a wing (drawn hanging from its top left): its shoulder, the middle of the solid pixels in that
//   corner (ROOT_BOX);
// - the legs and grabs: their top middle;
// - everything else: its middle.
// Its plain eyes (BLANK_EYES) are also saved with their drawn pupils painted out (<eye>-blank), with
// their white's middle and size, and its pupil is drawn here (PUPIL), for the game to put on them,
// looking at the cat. Its happy eyes (^ ^) are borrowed from the owner's other owl sheet (BORROW): this
// sheet has none.
// Its effects (FX: the owner's effect art from their owl sheets: wind, air swooshes, dust, puffs,
// leaves, an impact flash, cracks, the dizzy halo and stars, rocks) are cut the same way into its fx
// folder, for systems/adventure/owlEffects.js, with two drawn here: a soft shadow and a glint (a
// four-pointed sparkle, for its shining feathers), a rocket's engine flame, and its burning feathers'
// fire (flickering frames, behind and over a feather) and embers.
// Writes owl.json: each piece's size and pivots; fx/fx.json: each effect's size.
// Run: node tools/cut-storm-owl.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blobs } from './sheetPieces.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEETS = join(ROOT, 'images/levels/autumn/boss-design/owl');
const OUT = join(ROOT, 'public', 'assets', 'adventure', 'autumn');
// Its pieces (owl-detailed-parts.png). Its head has no face; its back of the head
// is for turning away. Wings: spread (a pair), big, and small (hanging from their shoulder, top left).
// Legs hanging; grabs: talons reaching. Eyes in pairs (back: the far eye, on the left; front: the
// near): wide (one piece, both eyes), angry, side (glancing), plain, dizzy, sleepy. Brows in pairs,
// 1 the angriest. Beaks: shut, wide open, small with its tongue out, with its tongue out, grimacing
// (teeth), half open; and tongues.
const PIECES = {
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
const SHEET = 'owl-detailed-parts.png';
// Its effects: from which sheet, each piece's middle (px, on that sheet).
// - owl-detailed-parts.png, its bottom row: blue wind arcs (big, big, small); dust trails (big, small);
//   puffs (small, middling, big, tiny); the impact flash; cracks; the dizzy halo and three stars; rocks
//   (big, middling, small) and a pebble;
// - deep-attack.png: air swooshes (an arc, a small one, a long streak), each pointing right (the way
//   it's going: its thick end in front, its thin tail behind);
// - wind-attak.png: dust clouds (two), wind curls (four, pointing right like the swooshes), the big
//   gust, two loose red feathers and a red leaf.
const FX = {
  'owl-detailed-parts.png': {
    'wind-1': [168, 903], 'wind-2': [101, 932], 'wind-3': [60, 960], 'dust-trail-1': [545, 885], 'dust-trail-2': [457, 924],
    'puff-1': [702, 872], 'puff-2': [839, 852], 'puff-3': [993, 866], 'puff-4': [769, 869],
    impact: [786, 940], cracks: [1068, 972], halo: [1189, 860], 'star-1': [1336, 845], 'star-2': [1403, 851], 'star-3': [1474, 846],
    'rock-1': [1466, 947], 'rock-2': [1353, 941], 'rock-3': [1255, 972], pebble: [1204, 926],
  },
  'deep-attack.png': { 'swoosh-1': [1238, 856], 'swoosh-2': [1213, 936], 'swoosh-3': [1368, 954] },
  'wind-attak.png': {
    'cloud-1': [173, 929], 'cloud-2': [540, 920], 'curl-1': [739, 835], 'curl-2': [858, 824], 'curl-3': [827, 929], 'curl-4': [898, 981],
    gust: [1191, 830], 'red-feather-1': [1092, 650], 'red-feather-2': [1100, 735], leaf: [1273, 734],
  },
};
const FX_MIN_PIXELS = 300; // effects are smaller: smaller blobs than this are specks
// Drawn effects: the shadow (px across and high, how dark at its middle), the glint (px across, its
// colours: its middle and its glow).
const SHADOW = { w: 220, h: 50, dark: 0.55 };
const GLINT = { size: 160, core: '#ffffff', glow: '#fff3b0' }; // drawn big: it's only ever shown smaller
// The rocket feathers' engine flame (the owner's wish: yellow, like a rocket's fire): a teardrop,
// its round base at the top (where it leaves the rocket), its point at the bottom; px across and long;
// its colours from the middle out: white-hot, yellow, orange, its edge red and fading.
const FLAME = { w: 70, h: 170, colours: ['#fffbe0', '#ffe14a', '#ffa21f', '#ff5a1a'] };
// Its burning feathers' fire (the owner's wish, 2026-11-29: every feather wrapped in fire), in the
// rocket flame's colours and soft edge, so they're one style. Drawn as a feather flies, tip down: the
// feather's middle at `middle` (px from the top), its body `body` px long and `wide` px across; flames
// lick up off it, behind it, the way the wind blows them. `frames` pictures, each a little different,
// shown in turn to flicker. back: the big fire behind the feather (a glow round its body and tongues
// rising off its sides and quill: `tongues` of them, `long` px long at most); front: small licks over
// its edges (`licks`, `lick` px long at most), its middle left clear so the feather shows. ember: a
// glowing spark (px across), drifting off it.
// Its ground fires (its last fight): px across and high, its glow along the ground (px: half across,
// half high), how many flames and how tall the tallest.
const GROUND_FIRE_ART = { w: 130, h: 130, glow: { rx: 46, ry: 12 }, tongues: 7, tall: 108 };
const FIRE = { w: 140, h: 270, middle: 170, body: 150, wide: 70, frames: 4, tongues: 12, long: 150, licks: 8, lick: 60, ember: 24 };
const DIR = join(OUT, 'storm-owl');
// Its little owls' colours (the owner's choice, 2026-11-29: green, yellow and blue, one at random each):
// which hues count as its feathers' (degrees either side of red; its pale peaches further round, as far
// as pale.from, when lighter than pale.light: its feet's orange shading is as orange, but darker), what's
// too grey to be (saturation), and each colour: its hue (its darker shades turned towards darkHue, if
// it has one), and how its feathers' saturation and lightness change; the parts kept as they are.
const OWLET_COLOUR = {
  from: 22, pale: { from: 42, light: 0.68 }, grey: 0.12, keep: /^(beak|tongue|eye|pupil|feather)/,
  colours: {
    green: { hue: 112, saturation: 0.55, light: 1.02 },
    yellow: { hue: 50, darkHue: 32, saturation: 1.35, light: 1.14 }, // its shadows warmer, golden, not olive
    blue: { hue: 212, saturation: 0.62, light: 1.04 },
  },
};
const MIN_PIXELS = 500; // smaller blobs are specks
const BLANK_EYES = ['eye-plain-back', 'eye-plain-front']; // its plain eyes, cleaned for the game's pupils
// Pieces borrowed from another sheet (at their drawn size, with their white's middle and size): the
// owner's flat owl's happy eyes, for its laugh (the owner's choice).
const BORROW = { sheet: 'owl-parts-facing-right.png', minPixels: 800, pieces: { 'eye-happy-back': [1227, 280], 'eye-happy-front': [1308, 280] } };
const NEAR = 70; // px: how far a piece's middle may be from where its list says
const HAZE = 64, SOLID = 192; // alpha below HAZE is haze, above SOLID solid, between a soft edge
const PAD = 3; // clear px kept round each piece
// The pupil it draws: px across (it's shown smaller), its colour, and its shine's size (a share).
const PUPIL = { size: 40, color: '#1f0f0a', shine: 0.13 };
const ROOT_BOX = { w: 0.3, h: 0.35 }; // a hanging wing's root: the solid pixels in this top-left share
// An eye's white: pixels this light in every colour (of 255), their colours this close, in a patch of
// at least minPx pixels.
const EYE_WHITE = { min: 218, grey: 28, minPx: 300 };

await cut();

async function cut() {
  const sheet = SHEET, pieces = PIECES, minPixels = MIN_PIXELS, blankEyes = BLANK_EYES, borrow = [BORROW];
  const file = join(SHEETS, sheet);
  if (!existsSync(file)) { console.log(`No ${sheet} yet`); return; }
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });

  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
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

  // A piece cut from the sheet (cleanCut).
  const cutBox = (box) => cleanCut(data, W, H, box);
  await cutFx();

  const manifest = { parts: {} };
  for (const [name, box] of Object.entries(boxes)) {
    const p = cutBox(box), { px, w, h } = p;
    const pivots = {};
    if (name.startsWith('wing-')) {
      // A hanging wing's shoulder: its top-left corner, where it's joined on.
      pivots.shoulder = middleOf(p, 0, 0, Math.round(w * ROOT_BOX.w), Math.round(h * ROOT_BOX.h));
    } else if (name === 'tail' || /^(leg|grab)/.test(name)) {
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
  // Its pupil, drawn here (SVG through sharp): the sheet's eyes have their pupils drawn in, so they
  // can't look about. The game puts this on its plain white eyes, where the cat is. The colour of the
  // sheet's pupils and outline, with a small shine, as on the owner's eyes.
  const { size, color, shine } = PUPIL;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 1}" fill="${color}"/><circle cx="${size * 0.36}" cy="${size * 0.34}" r="${size * shine}" fill="#ffffff"/></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(join(DIR, 'pupil.png'));
  manifest.parts.pupil = { w: size, h: size, pivots: { middle: { x: size / 2, y: size / 2 } } };
  writeFileSync(join(DIR, 'owl.json'), JSON.stringify(manifest, null, 2));
  console.log(`Storm Owl: ${Object.keys(manifest.parts).length} parts`);
  await recolourOwlets(Object.keys(manifest.parts));
}

// Its little owls (the owner's wish, 2026-11-29: the boss's own design, small, in other colours): its
// feathered parts recoloured into owlet/<colour>/ for each of OWLET_COLOUR.colours (owlet/owlet.json
// lists the parts and the colours; the game uses the boss's own for the rest). Only its feathers'
// colours change, pixel by pixel: the reds, browns and peaches turn the colour's `hue`, their
// saturation times its `saturation`, lightness times its `light`; yellows (its feet), whites and blacks
// stay. Its beaks, tongues, eyes and thrown feathers aren't its feathers, and stay as they are.
async function recolourOwlets(names) {
  const C = OWLET_COLOUR, dir = join(DIR, 'owlet'), parts = {};
  for (const [colour, look] of Object.entries(C.colours)) {
    mkdirSync(join(dir, colour), { recursive: true });
    for (const name of names.filter((n) => !C.keep.test(n))) {
      const { data, info } = await sharp(join(DIR, `${name}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let i = 0; i < data.length; i += 4) {
        const [h, s, l] = toHsl(data[i], data[i + 1], data[i + 2]);
        const fromRed = Math.min(Math.abs(h), Math.abs(360 - h));
        const feather = fromRed <= C.from || (fromRed <= C.pale.from && l >= C.pale.light);
        if (!feather || s < C.grey) continue;
        const hue = look.darkHue == null ? look.hue : look.darkHue + (look.hue - look.darkHue) * Math.min(1, l * look.light);
        const [r, g, b] = fromHsl(hue, Math.min(1, s * look.saturation), Math.min(1, l * look.light));
        data[i] = r; data[i + 1] = g; data[i + 2] = b;
      }
      await sharp(data, { raw: info }).png().toFile(join(dir, colour, `${name}.png`));
      parts[name] = { w: info.width, h: info.height };
    }
  }
  writeFileSync(join(dir, 'owlet.json'), JSON.stringify({ parts, colours: Object.keys(C.colours) }, null, 2));
  console.log(`Owlets: ${Object.keys(parts).length} parts recoloured, ${Object.keys(C.colours).length} colours`);
}

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

// A piece cut from a sheet's pixels (data, W x H): its box, its haze cleared, only its biggest joined
// group of pixels kept, so a neighbour's edge or a speck in its box goes.
function cleanCut(data, W, H, box) {
  const x0 = Math.max(0, box.x0 - PAD), y0 = Math.max(0, box.y0 - PAD);
  const w = Math.min(W, box.x1 + PAD + 1) - x0, h = Math.min(H, box.y1 + PAD + 1) - y0;
  const px = Buffer.alloc(w * h * 4), a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = ((y0 + y) * W + x0 + x) * 4, to = (y * w + x) * 4;
    data.copy(px, to, from, from + 4);
    a[y * w + x] = Math.max(0, Math.min(255, Math.round(((data[from + 3] - HAZE) * 255) / (SOLID - HAZE))));
  }
  const seen = new Uint8Array(w * h);
  let main = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || a[s] === 0) continue;
    const region = [s], st = [s]; seen[s] = 1;
    while (st.length) {
      const i = st.pop(), x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && a[j] > 0) { seen[j] = 1; st.push(j); region.push(j); }
    }
    if (region.length > main.length) main = region;
  }
  const inMain = new Uint8Array(w * h);
  for (const i of main) inMain[i] = 1;
  for (let i = 0; i < w * h; i++) px[i * 4 + 3] = inMain[i] ? a[i] : 0;
  return { px, w, h };
}

// Its effects: each sheet's listed pieces cut into fx/, and the shadow and glint drawn; fx/fx.json.
async function cutFx() {
  const dir = join(DIR, 'fx');
  mkdirSync(dir, { recursive: true });
  const manifest = { parts: {} };
  for (const [sheet, pieces] of Object.entries(FX)) {
    const { data, info } = await sharp(join(SHEETS, sheet)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const a = new Uint8Array(info.width * info.height);
    for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3];
    const found = blobs(a, info.width, info.height).filter((b) => b.n >= FX_MIN_PIXELS).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));
    for (const [name, [x, y]] of Object.entries(pieces)) {
      const box = found.reduce((best, b) => (Math.hypot(b.cx - x, b.cy - y) < Math.hypot(best.cx - x, best.cy - y) ? b : best));
      if (Math.hypot(box.cx - x, box.cy - y) > NEAR) throw new Error(`${sheet}: no effect near ${name} (${x}, ${y})`);
      const { px, w, h } = cleanCut(data, info.width, info.height, box);
      await save(px, w, h, join(dir, `${name}.png`));
      manifest.parts[name] = { w, h };
    }
  }
  // The shadow: a soft dark oval, darkest in its middle.
  const sh = SHADOW;
  const shadow = `<svg xmlns="http://www.w3.org/2000/svg" width="${sh.w}" height="${sh.h}"><defs><radialGradient id="g"><stop offset="0" stop-color="#2a1608" stop-opacity="${sh.dark}"/><stop offset="0.6" stop-color="#2a1608" stop-opacity="${sh.dark * 0.6}"/><stop offset="1" stop-color="#2a1608" stop-opacity="0"/></radialGradient></defs><ellipse cx="${sh.w / 2}" cy="${sh.h / 2}" rx="${sh.w / 2}" ry="${sh.h / 2}" fill="url(#g)"/></svg>`;
  await sharp(Buffer.from(shadow)).png().toFile(join(dir, 'shadow.png'));
  manifest.parts.shadow = { w: sh.w, h: sh.h };
  // The glint: a four-pointed sparkle (long thin points), white in the middle, in a warm glow.
  const g = GLINT, c = g.size / 2, star = (r, t) => `M${c} ${c - r} Q${c + t} ${c - t} ${c + r} ${c} Q${c + t} ${c + t} ${c} ${c + r} Q${c - t} ${c + t} ${c - r} ${c} Q${c - t} ${c - t} ${c} ${c - r}Z`;
  const glint = `<svg xmlns="http://www.w3.org/2000/svg" width="${g.size}" height="${g.size}"><defs><radialGradient id="h"><stop offset="0" stop-color="${g.glow}" stop-opacity="0.9"/><stop offset="1" stop-color="${g.glow}" stop-opacity="0"/></radialGradient></defs><circle cx="${c}" cy="${c}" r="${c * 0.55}" fill="url(#h)"/><path d="${star(c - 1, c * 0.12)}" fill="${g.glow}"/><path d="${star(c * 0.7, c * 0.07)}" fill="${g.core}"/></svg>`;
  await sharp(Buffer.from(glint)).png().toFile(join(dir, 'glint.png'));
  manifest.parts.glint = { w: g.size, h: g.size };
  // The engine flame: an outer teardrop of each colour, each inside the last, smaller and nearer its base.
  const fl = FLAME, drop = (k) => {
    const w = (fl.w / 2) * k, top = fl.w / 2, len = (fl.h - fl.w / 2) * k, cx = fl.w / 2;
    return `M${cx - w} ${top} A${w} ${w} 0 0 1 ${cx + w} ${top} Q${cx + w * 0.6} ${top + len * 0.6} ${cx} ${top + len} Q${cx - w * 0.6} ${top + len * 0.6} ${cx - w} ${top} Z`;
  };
  const layers = [...fl.colours].reverse().map((c, i, all) => `<path d="${drop(1 - (i / all.length) * 0.75)}" fill="${c}" opacity="${i === 0 ? 0.85 : 1}"/>`).join('');
  const flame = `<svg xmlns="http://www.w3.org/2000/svg" width="${fl.w}" height="${fl.h}"><defs><filter id="b"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#b)">${layers}</g></svg>`;
  await sharp(Buffer.from(flame)).png().toFile(join(dir, 'flame.png'));
  manifest.parts.flame = { w: fl.w, h: fl.h };
  await drawFire(dir, manifest);
  writeFileSync(join(dir, 'fx.json'), JSON.stringify(manifest, null, 2));
  console.log(`Storm Owl effects: ${Object.keys(manifest.parts).length}`);
}

// The burning feathers' fire (FIRE): fire-back-N and fire-front-N for each frame, and an ember.
async function drawFire(dir, manifest) {
  const F = FIRE, colours = FLAME.colours, cx = F.w / 2, top = F.middle - F.body / 2, bottom = F.middle + F.body / 2;
  // The same picture every run: a fixed sequence of "random" numbers for each frame.
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // A flame tongue: a teardrop with its round base at (x, y), `w` px wide, `len` long, rising, its point
  // leaning `lean` px sideways; drawn in each colour, each inside the last (as the rocket flame).
  // It bends like a real flame: out one way, its point flicking back (`lean` px at its widest bend).
  const tongue = (x, y, w, len, lean) => [...colours].reverse().map((c, i, all) => {
    const k = 1 - (i / all.length) * 0.75, r = w * k, l = len * k, b = lean * k;
    return `<path d="M${x - r} ${y} A${r} ${r} 0 0 0 ${x + r} ${y} C${x + r * 1.1 + b} ${y - l * 0.35} ${x + r * 0.3 + b * 1.2} ${y - l * 0.7} ${x - b * 0.3} ${y - l} C${x - r * 0.4 + b * 0.9} ${y - l * 0.7} ${x - r * 1.1 + b} ${y - l * 0.35} ${x - r} ${y} Z" fill="${c}" opacity="${i === 0 ? 0.85 : 1}"/>`;
  }).join('');
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${F.w}" height="${F.h}"><defs><filter id="b"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#b)">${inner}</g></svg>`;
  for (let n = 1; n <= F.frames; n++) {
    const r = seeded(n * 7919);
    // Behind: a glow round its body, tongues off its sides (longer towards its quill, where the wind
    // pulls them) and the longest off its quill end.
    const glow = [...colours].reverse().map((c, i, all) => {
      const k = 1 - (i / all.length) * 0.7;
      return `<ellipse cx="${cx}" cy="${F.middle - 8}" rx="${(F.wide / 2 + 4) * k}" ry="${(F.body / 2) * k}" fill="${c}" opacity="${i === 0 ? 0.7 : 0.9}"/>`;
    }).join('');
    let back = '';
    for (let i = 0; i < F.tongues; i++) {
      const along = i / (F.tongues - 1), side = i % 2 ? 1 : -1;
      // Their round bases tucked inside the glow, so only their points show past it; small at its tip,
      // bigger towards its quill.
      const y = bottom - 20 - along * F.body * 0.8, x = cx + side * (F.wide / 2) * (0.15 + 0.3 * r());
      const len = F.long * (0.4 + 0.6 * along) * (0.75 + 0.25 * r());
      back += tongue(x, y, (10 + 10 * along) * (0.8 + 0.4 * r()), Math.min(len, y - 6), side * (10 + 14 * r()));
    }
    back += tongue(cx + (r() - 0.5) * 8, top + 14, 16, Math.min(F.long * 0.75, top + 10), (r() - 0.5) * 20);
    await sharp(Buffer.from(svg(back + glow))).png().toFile(join(dir, `fire-back-${n}.png`));
    manifest.parts[`fire-back-${n}`] = { w: F.w, h: F.h };
    // Over it: small licks along its edges, its middle clear.
    let front = '';
    for (let i = 0; i < F.licks; i++) {
      const side = i % 2 ? 1 : -1, along = i / (F.licks - 1), y = bottom - 25 - along * F.body * 0.75;
      front += tongue(cx + side * (F.wide / 2 - 12), y, 5 + 3 * r(), F.lick * (0.4 + 0.6 * along) * (0.6 + 0.4 * r()), side * (6 + 8 * r()));
    }
    await sharp(Buffer.from(svg(front))).png().toFile(join(dir, `fire-front-${n}.png`));
    manifest.parts[`fire-front-${n}`] = { w: F.w, h: F.h };
  }
  // A fire burning on the ground (its last fight's, where a burning feather or rocket lands: the owner's
  // choice, 2026-11-29), `frames` of it to flicker: a low glow along the ground, and flames of all
  // heights licking up from it, the tallest in its middle. Its base is the picture's bottom.
  const G = GROUND_FIRE_ART;
  for (let n = 1; n <= F.frames; n++) {
    const r = seeded(n * 104729), base = G.h - G.glow.ry;
    const glow = [...colours].reverse().map((c, i, all) => {
      const k = 1 - (i / all.length) * 0.7;
      return `<ellipse cx="${G.w / 2}" cy="${base}" rx="${G.glow.rx * k}" ry="${G.glow.ry * k}" fill="${c}" opacity="${i === 0 ? 0.7 : 0.95}"/>`;
    }).join('');
    let flames = '';
    for (let i = 0; i < G.tongues; i++) {
      const along = i / (G.tongues - 1) - 0.5, x = G.w / 2 + along * G.glow.rx * 1.5 + (r() - 0.5) * 8;
      const len = G.tall * (1 - Math.abs(along) * 1.2) * (0.6 + 0.4 * r());
      flames += tongue(x, base, 9 + 7 * r() * (1 - Math.abs(along)), Math.max(14, len), (r() - 0.5) * 16 + along * 14);
    }
    const svgG = `<svg xmlns="http://www.w3.org/2000/svg" width="${G.w}" height="${G.h}"><defs><filter id="b"><feGaussianBlur stdDeviation="2.2"/></filter></defs><g filter="url(#b)">${flames}${glow}</g></svg>`;
    await sharp(Buffer.from(svgG)).png().toFile(join(dir, `ground-fire-${n}.png`));
    manifest.parts[`ground-fire-${n}`] = { w: G.w, h: G.h };
  }
  // An ember: a hot spark, white in its middle, glowing orange.
  const e = F.ember / 2;
  const ember = `<svg xmlns="http://www.w3.org/2000/svg" width="${F.ember}" height="${F.ember}"><defs><radialGradient id="g"><stop offset="0" stop-color="${colours[0]}"/><stop offset="0.35" stop-color="${colours[1]}"/><stop offset="0.7" stop-color="${colours[2]}" stop-opacity="0.7"/><stop offset="1" stop-color="${colours[3]}" stop-opacity="0"/></radialGradient></defs><circle cx="${e}" cy="${e}" r="${e}" fill="url(#g)"/></svg>`;
  await sharp(Buffer.from(ember)).png().toFile(join(dir, 'ember.png'));
  manifest.parts.ember = { w: F.ember, h: F.ember };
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
