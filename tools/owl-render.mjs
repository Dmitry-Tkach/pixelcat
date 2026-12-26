// Draws the Storm Owl's puppet (systems/adventure/owlRig.js) into a picture, with no browser: a move
// at a few moments, side by side, the cat beside it at his own size, to check its poses (and show the
// owner) without running the game.
// Run: node tools/owl-render.mjs out.png [move[@seconds][:face] ...]   (OWL_SIZE=2 draws it twice as big; OWL_LOOK=owlet a little owl)
//   OWL_MODE=level flies it as in a level's chase (the background, its acts); OWL_MODE=fight gives it its weak moments (the chase has none); OWL_CAT=hit lets its attacks hurt
//   the cat (so it laughs), as the preview page does. OWL_MODE=defeat beats it at once (its defeat,
//   owlFlight.js): flight@seconds draws it that long into it.
//   flight@seconds draws its free flight (systems/adventure/owlFlight.js) at that moment: the whole
//   screen, small, the cat on the left, its perch on the right (a dot).
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OWL_MOVES, owlMotion, owlPose, stepOwlMotion } from '../src/systems/adventure/owlRig.js';
import { FLIGHT, OwlFlight, aimGuns, facingParts, rollParts } from '../src/systems/adventure/owlFlight.js';
import { OwlEffects } from '../src/systems/adventure/owlEffects.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'public', 'assets', 'adventure', 'autumn', 'storm-owl');
const CAT = join(ROOT, 'public', 'assets', 'sprites', 'paws-cat', 'idle-1.png');
const SIZE = Number(process.env.OWL_SIZE ?? 1); // the owl drawn at this share of its pictures' size
// OWL_LOOK=owlet draws one of its little owls: its recoloured parts (owlet/, cut-storm-owl.mjs) where it has them.
// (OWLET_COLOUR=green, yellow or blue: its colour; green if not given.)
const OWLET = process.env.OWL_LOOK === 'owlet' ? JSON.parse(readFileSync(join(DIR, 'owlet', 'owlet.json'), 'utf8')).parts : {};
const OWLET_COLOUR = process.env.OWLET_COLOUR ?? 'green';
const partFile = (key) => (OWLET[key] ? join(DIR, 'owlet', OWLET_COLOUR, `${key}.png`) : join(DIR, `${key}.png`));
const MOMENTS = 6;
const CELL = { w: Math.round(560 * SIZE), h: Math.round(480 * SIZE) };
const BACKDROP = [246, 214, 170];
const CAT_SCALE = 0.8;

const [out = 'owl.png', ...asked] = process.argv.slice(2);
const owl = JSON.parse(readFileSync(join(DIR, 'owl.json'), 'utf8'));
const pictures = {};
const load = async (file) => {
  if (!pictures[file]) {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    pictures[file] = { data, w: info.width, h: info.height };
  }
  return pictures[file];
};
const rows = (asked.length ? asked : Object.keys(OWL_MOVES)).map((arg) => arg.split('+').flatMap((a) => {
  const [spec, face = null] = a.split(':'); // a face (move@seconds:face), or the moment's own
  const [move, at] = spec.split('@');
  if (move === 'flight') return [[move, Number(at), face]];
  const m = OWL_MOVES[move];
  if (!m) throw new Error(`No move ${move}`);
  return at !== undefined ? [[move, Number(at), face]] : Array.from({ length: MOMENTS }, (_, i) => [move, (m.loop * i) / MOMENTS, face]);
}));
const cols = Math.max(...rows.map((r) => r.length));
const W = CELL.w * cols, H = CELL.h * rows.length;
const canvas = new Float32Array(W * H * 4);
for (let i = 0; i < W * H; i++) { canvas[i * 4] = BACKDROP[0]; canvas[i * 4 + 1] = BACKDROP[1]; canvas[i * 4 + 2] = BACKDROP[2]; canvas[i * 4 + 3] = 255; }

// Draws a picture turned by `rotation` about its pivot, scaled, its pivot at (x, y): each canvas
// pixel in its reach sampled from the picture (bilinear), times `shade`.
function draw(pic, { x, y, rotation, scaleX, scaleY, pivot, shade = 1, alpha: seen = 1 }) {
  const c = Math.cos(rotation), s = Math.sin(rotation);
  const corners = [[0, 0], [pic.w, 0], [0, pic.h], [pic.w, pic.h]].map(([u, v]) => {
    const lx = (u - pivot.x) * scaleX, ly = (v - pivot.y) * scaleY;
    return [x + lx * c - ly * s, y + lx * s + ly * c];
  });
  const x0 = Math.max(0, Math.floor(Math.min(...corners.map((p) => p[0])))), x1 = Math.min(W - 1, Math.ceil(Math.max(...corners.map((p) => p[0]))));
  const y0 = Math.max(0, Math.floor(Math.min(...corners.map((p) => p[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...corners.map((p) => p[1]))));
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const dx = px + 0.5 - x, dy = py + 0.5 - y;
    const u = (dx * c + dy * s) / scaleX + pivot.x - 0.5, v = (-dx * s + dy * c) / scaleY + pivot.y - 0.5;
    const ux = Math.floor(u), vy = Math.floor(v), fx = u - ux, fy = v - vy;
    let r = 0, g = 0, b = 0, a = 0;
    for (const [ox, oy, wt] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
      const sx = ux + ox, sy = vy + oy;
      if (sx < 0 || sy < 0 || sx >= pic.w || sy >= pic.h) continue;
      const i = (sy * pic.w + sx) * 4, pa = (pic.data[i + 3] / 255) * wt;
      r += pic.data[i] * pa; g += pic.data[i + 1] * pa; b += pic.data[i + 2] * pa; a += pa;
    }
    if (a <= 0) continue;
    const k = a * seen;
    const o = (py * W + px) * 4;
    canvas[o] = canvas[o] * (1 - k) + (r / a) * shade * k;
    canvas[o + 1] = canvas[o + 1] * (1 - k) + (g / a) * shade * k;
    canvas[o + 2] = canvas[o + 2] * (1 - k) + (b / a) * shade * k;
  }
}

const cat = await load(CAT);
// Its free flight: the screen (1280 x 720) drawn into the cell, as the preview page shows it.
const SCREEN = { w: 1280, h: 720, ground: 528, cat: 260, perch: { x: 1050, y: 300 }, tree: 90 };
async function drawFlight(cx, cy, t) {
  const k = CELL.w / SCREEN.w;
  for (let y = Math.round(cy + SCREEN.ground * k); y < cy + CELL.h; y++) for (let x = cx; x < cx + CELL.w; x++) { const o = (y * W + x) * 4; canvas[o] = 120; canvas[o + 1] = 86; canvas[o + 2] = 54; }
  const tree = await load(join(ROOT, 'public/assets/adventure/autumn/tree-2.png'));
  draw(tree, { x: cx + SCREEN.tree * k, y: cy + (SCREEN.ground + 6) * k, rotation: 0, scaleX: k, scaleY: k, pivot: { x: tree.w / 2, y: tree.h } });
  draw(cat, { x: cx + SCREEN.cat * k, y: cy + SCREEN.ground * k, rotation: 0, scaleX: CAT_SCALE * k, scaleY: CAT_SCALE * k, pivot: { x: cat.w / 2, y: cat.h } });
  let flightSeed = Number(process.env.OWL_SEED ?? 11); // a repeatable random for a level's chase, so its acts vary (OWL_SEED picks another)
  const flightRandom = process.env.OWL_MODE === 'level' ? () => ((flightSeed = (flightSeed * 16807) % 2147483647) / 2147483647) : () => 0.5;
  const flight = new OwlFlight({ view: { w: SCREEN.w, h: SCREEN.h }, branch: SCREEN.perch, random: flightRandom, ground: SCREEN.ground, trees: [SCREEN.tree], mistakes: process.env.OWL_MODE === 'fight', chase: process.env.OWL_MODE === 'level', ...(process.env.OWL_MODE === 'level' && { branch: null, start: { x: -200, y: 170 } }) });
  let blink = 0;
  let seed = 7;
  const effects = new OwlEffects({ random: () => ((seed = (seed * 16807) % 2147483647) / 2147483647) });
  const motion = owlMotion(() => 0.5);
  let f, now, pose;
  if (process.env.OWL_MODE === 'defeat') flight.defeat();
  for (let s = 0; s <= t; s += 1 / 60) {
    f = flight.update(1 / 60, { catX: SCREEN.cat, catY: SCREEN.ground - 40 });
    blink = Math.max(0, blink - 1 / 60);
    if (process.env.OWL_CAT === 'hit' && blink === 0) {
      const inCat = (x, y, pad = 0) => Math.abs(x - SCREEN.cat) < 32 + pad && y > SCREEN.ground - 80 - pad && y < SCREEN.ground + pad;
      const shot = f.shots.findIndex((sh) => sh.harmful && inCat(sh.x, sh.y, 10));
      if (shot >= 0 || (f.harmful && inCat(f.x, f.y, 95 * 0.6 * f.size))) { if (shot >= 0) flight.takeShot(shot); flight.scored(); blink = 1.2; }
    }
    effects.update(1 / 60, f, { ground: SCREEN.ground, scale: 0.6 });
    const m = OWL_MOVES[f.move];
    pose = aimGuns(m.pose(f.moveS % m.loop), f);
    const way = f.shown < 0 ? -1 : 1;
    now = stepOwlMotion(motion, { bob: pose.bob, x: (f.x / f.size) * way, y: f.y / f.size, head: pose.head, burst: pose.burst || f.burst, way, lookAt: { x: (SCREEN.cat - f.x) * way, y: SCREEN.ground - 40 - f.y } }, 1 / 60);
  }
  const size = 0.6 * f.size * k;
  // Its effects (the glowing ones drawn plainly), behind it, then in front.
  const fx = effects.list();
  const drawFx = async (layer) => { for (const e of fx.filter((e) => e.layer === layer)) {
    const pic = await load(join(DIR, 'fx', `${e.key}.png`));
    draw(pic, { x: cx + e.x * k, y: cy + e.y * k, rotation: e.rotation, scaleX: e.scaleX * k, scaleY: e.scaleY * k, pivot: { x: pic.w / 2, y: pic.h / 2 }, alpha: e.alpha });
  } };
  await drawFx('back');
  for (const shot of f.shots) {
    const pic = await load(join(DIR, `${shot.key}.png`));
    draw(pic, { alpha: shot.alpha, x: cx + shot.x * k, y: cy + shot.y * k, rotation: shot.rotation, scaleX: shot.scale * 0.6 * k, scaleY: shot.scale * 0.6 * k, pivot: { x: pic.w / 2, y: pic.h / 2 } });
  }
  for (const p of rollParts(facingParts(owlPose(owl.parts, pose, undefined, t, { x: (SCREEN.cat - f.x) * (f.shown < 0 ? -1 : 1), y: SCREEN.ground - 40 - f.y }, now), f.facing, f.wide, f.tall), f.roll)) {
    const pic = await load(partFile(p.key));
    draw(pic, { ...p, x: cx + f.x * k + p.x * size, y: cy + f.y * k + p.y * size, scaleX: p.scaleX * size, scaleY: p.scaleY * size });
  }
  await drawFx('front');
  console.log(`flight@${t}: ${f.state} (${f.move}), at ${Math.round(f.x)},${Math.round(f.y)}, size ${f.size.toFixed(2)}, facing ${f.facing.toFixed(2)}`);
}

for (const [r, row] of rows.entries()) for (const [c, [move, t, face]] of row.entries()) {
  if (move === 'flight') { await drawFlight(CELL.w * c, CELL.h * r, t); continue; }
  const mid = { x: CELL.w * c + CELL.w * 0.58, y: CELL.h * r + CELL.h * 0.58 };
  draw(cat, { x: CELL.w * c + 60 * SIZE, y: CELL.h * (r + 1) - 10, rotation: 0, scaleX: CAT_SCALE * SIZE, scaleY: CAT_SCALE * SIZE, pivot: { x: cat.w / 2, y: cat.h } });
  const pose = OWL_MOVES[move].pose(t);
  if (face) pose.face = face;
  // It looks at the cat (his middle), in its own px.
  const catAt = { x: CELL.w * c + 60 * SIZE, y: CELL.h * (r + 1) - 10 - (cat.h * CAT_SCALE * SIZE) / 2 };
  const lookAt = { x: (catAt.x - mid.x) / SIZE, y: (catAt.y - mid.y) / SIZE };
  // Its body's life, played from the move's start to this moment (it hovers on the spot).
  const motion = owlMotion(() => 0.5);
  let now = stepOwlMotion(motion, { lookAt }, 0);
  for (let s = 0; s <= t; s += 1 / 60) { const p = OWL_MOVES[move].pose(s); now = stepOwlMotion(motion, { bob: p.bob, headAngle: p.head?.angle ?? 0, lookAt, head: p.head, burst: p.burst }, 1 / 60); }
  const list = owlPose(owl.parts, pose, undefined, t, lookAt, now);
  for (const p of list) {
    const pic = await load(partFile(p.key));
    draw(pic, { ...p, x: mid.x + p.x * SIZE, y: mid.y + p.y * SIZE, scaleX: p.scaleX * SIZE, scaleY: p.scaleY * SIZE });
  }
}
const bytes = Buffer.alloc(W * H * 4);
for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round(canvas[i]);
await sharp(bytes, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out);
console.log(`${out}: ${rows.length} moves`);
