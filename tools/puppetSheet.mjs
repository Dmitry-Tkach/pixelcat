// Reads a puppet part sheet the owner made in ChatGPT by the puppet rules (prompts/story/puppet): its
// parts drawn apart on a real transparent background, and the whole character assembled from them
// beside them. Used by tools/cut-knight.mjs and tools/cut-rocco-rig.mjs.
//
// - pieces are found by where they are on the sheet (the blob nearest a given middle), so a redrawn
//   sheet with its pieces moved a little still cuts, and one with a piece missing says so;
// - each piece is cut with only its own shape and a soft edge (ChatGPT's faint haze can join bits of
//   neighbouring pieces to it: they showed as stray lines);
// - each part's place in the rest pose is found by matching it to the assembled character (sliding it
//   over him, turned and sized a little, until its colours match best), so it isn't guessed;
// - a piece the sheet didn't draw apart (a nose) can be cut from the assembled character, its edge
//   faded into the part under it.
import sharp from 'sharp';
import { blobs } from './sheetPieces.mjs';

const MIN_PIXELS = 150; // smaller blobs are specks
const NEAR = 50; // px: how far a piece's middle may be from where it's said to be
const PAD = 2; // px kept round each piece
const EDGE = 3; // px of soft edge kept round a piece's solid shape

// The match: the search is first coarse (every COARSE px), then fine round the best coarse place. Turns
// and sizes tried (degrees, shares); a pixel's colour difference counts up to CAP (out of 255 a channel),
// a part pixel over an empty one counts CAP (so parts covered by others on the assembled character cost
// the cap, not more).
const COARSE = 4;
const TURNS = [-20, -15, -10, -5, 0, 5, 10, 15, 20];
const SIZES = [0.92, 1, 1.08];
const FINE = { reach: 6, turns: [-3, -2, -1, 0, 1, 2, 3], sizes: [-0.03, 0, 0.03] };
const CAP = 90;

// A sheet: its pixels, and what can be cut from it.
export async function readSheet(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const alpha = Uint8Array.from({ length: W * H }, (_, i) => data[i * 4 + 3]);
  const found = blobs(alpha, W, H).filter((b) => b.n >= MIN_PIXELS).map((b) => ({ ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 }));
  const taken = new Set();

  // The piece whose middle is nearest (x, y), not taken yet; it's taken. `again`: one already taken
  // may be taken again (two pieces drawn joined, cut apart by two clips).
  function take(x, y, name = `${x},${y}`, again = false) {
    let best = null, bestD = NEAR;
    for (const b of found) {
      const d = Math.hypot(b.cx - x, b.cy - y);
      if (d < bestD && (again || !taken.has(b))) { best = b; bestD = d; }
    }
    if (!best) throw new Error(`no piece near ${name} (${x}, ${y})`);
    taken.add(best);
    return best;
  }

  // The assembled character near (x, y): his box, and the middle of his feet on the ground (the bottom
  // row of his box, halfway between its outer solid pixels; or `feetX`, px on the sheet, when something
  // else lies on the ground beside his feet, as Rocco's tail does).
  function assembled(x, y, feetX = null) {
    const whole = take(x, y, 'the assembled character');
    const xs = [];
    for (let yy = whole.y1; yy > whole.y1 - 6; yy--) for (let xx = whole.x0; xx <= whole.x1; xx++) if (alpha[yy * W + xx] >= 128) xs.push(xx);
    const feet = { x: feetX ?? (Math.min(...xs) + Math.max(...xs)) / 2, y: whole.y1 + 1 };
    return { whole, feet, box: { x0: whole.x0, y0: whole.y0, w: whole.x1 - whole.x0 + 1, h: whole.y1 - whole.y0 + 1, feetX: feet.x } };
  }

  // A piece cut from the sheet: its box with PAD round it, only its biggest solid shape and EDGE px of
  // soft edge round that. `clip` (optional: a test (x, y) => true for the pixels to keep, px on the
  // sheet) keeps only part of the blob, to split two pieces drawn touching.
  function cut(box, clip = null) {
    const x0 = Math.max(0, box.x0 - PAD), y0 = Math.max(0, box.y0 - PAD);
    const w = Math.min(W, box.x1 + PAD + 1) - x0, h = Math.min(H, box.y1 + PAD + 1) - y0;
    const px = Buffer.alloc(w * h * 4);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const from = ((y0 + yy) * W + x0 + xx) * 4, to = (yy * w + xx) * 4;
      data.copy(px, to, from, from + 4);
      if (clip && !clip(x0 + xx, y0 + yy)) px[to + 3] = 0;
    }
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = px[i * 4 + 3] >= 128 ? 1 : 0;
    const seen = new Uint8Array(w * h);
    let main = [];
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !solid[s]) continue;
      const region = [s]; seen[s] = 1; const q = [s];
      while (q.length) {
        const i = q.pop(), xx = i % w;
        for (const j of [xx > 0 ? i - 1 : -1, xx < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && solid[j]) { seen[j] = 1; q.push(j); region.push(j); }
      }
      if (region.length > main.length) main = region;
    }
    const own = new Int16Array(w * h).fill(-1);
    let ring = main;
    for (const i of main) own[i] = 0;
    for (let step = 1; step <= EDGE; step++) {
      const next = [];
      for (const i of ring) {
        const xx = i % w, yy = (i / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x2 = xx + dx, y2 = yy + dy;
          if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue;
          const j = y2 * w + x2;
          if (own[j] < 0 && !solid[j] && px[j * 4 + 3] > 0) { own[j] = step; next.push(j); }
        }
      }
      ring = next;
    }
    for (let i = 0; i < w * h; i++) if (own[i] < 0) px[i * 4 + 3] = 0;
    // Split from a touching piece, it's trimmed to what's left, so its middle is its drawing's.
    return clip ? trim({ px, w, h }) : { px, w, h };
  }

  // A piece cut from the sheet as an oval round (cx, cy) (px on the sheet), solid inside, fading out
  // over its last `fade` px.
  function oval(cx, cy, rx, ry, fade) {
    const x0 = Math.round(cx - rx), y0 = Math.round(cy - ry), w = 2 * rx + 1, h = 2 * ry + 1;
    const px = Buffer.alloc(w * h * 4);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const from = ((y0 + yy) * W + x0 + xx) * 4, to = (yy * w + xx) * 4;
      data.copy(px, to, from, from + 4);
      const d = (1 - Math.hypot((x0 + xx - cx) / rx, (y0 + yy - cy) / ry)) * Math.min(rx, ry);
      const k = Math.max(0, Math.min(1, d / fade));
      px[to + 3] = Math.round(data[from + 3] * k * k * (3 - 2 * k));
    }
    return { px, w, h };
  }

  // Where a piece best matches the assembled character `whole`, looked for inside `zone` (shares of
  // his box: [left, top, right, bottom]): { x, y } (its middle, px on the sheet), turn, size, err (the
  // mean colour difference, as a share of CAP).
  // `turns` and `sizes` (optional) are the ones tried, for pieces drawn turned or at another size.
  function match(piece, whole, zone = [0, 0, 1, 1], { turns = TURNS, sizes = SIZES } = {}) {
    const zx0 = whole.x0 + zone[0] * (whole.x1 - whole.x0), zx1 = whole.x0 + zone[2] * (whole.x1 - whole.x0);
    const zy0 = whole.y0 + zone[1] * (whole.y1 - whole.y0), zy1 = whole.y0 + zone[3] * (whole.y1 - whole.y0);
    const pts = [];
    for (let yy = 0; yy < piece.h; yy++) for (let xx = 0; xx < piece.w; xx++) {
      const i = (yy * piece.w + xx) * 4;
      if (piece.px[i + 3] >= 200) pts.push([xx - piece.w / 2, yy - piece.h / 2, piece.px[i], piece.px[i + 1], piece.px[i + 2]]);
    }
    const score = (cx, cy, turn, size, step) => {
      const c = Math.cos((turn * Math.PI) / 180) * size, s = Math.sin((turn * Math.PI) / 180) * size;
      let sum = 0, n = 0;
      for (let k = 0; k < pts.length; k += step) {
        const [dx, dy, r, g, b] = pts[k];
        const x = Math.round(cx + dx * c - dy * s), y = Math.round(cy + dx * s + dy * c);
        n++;
        if (x < whole.x0 || x > whole.x1 || y < whole.y0 || y > whole.y1) { sum += CAP; continue; }
        const i = (y * W + x) * 4;
        if (data[i + 3] < 128) { sum += CAP; continue; }
        sum += Math.min(CAP, (Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b)) / 3);
      }
      return sum / n / CAP;
    };
    const step = Math.max(1, Math.floor(pts.length / 600));
    let best = { err: Infinity };
    for (const turn of turns) for (const size of sizes) {
      for (let cy = zy0; cy <= zy1; cy += COARSE) for (let cx = zx0; cx <= zx1; cx += COARSE) {
        const err = score(cx, cy, turn, size, step);
        if (err < best.err) best = { x: cx, y: cy, turn, size, err };
      }
    }
    const coarse = best;
    best = { err: Infinity };
    for (const dt of FINE.turns) for (const ds of FINE.sizes) {
      for (let dy = -FINE.reach; dy <= FINE.reach; dy++) for (let dx = -FINE.reach; dx <= FINE.reach; dx++) {
        const turn = coarse.turn + dt, size = coarse.size + ds;
        const err = score(coarse.x + dx, coarse.y + dy, turn, size, 1);
        if (err < best.err) best = { x: coarse.x + dx, y: coarse.y + dy, turn, size, err };
      }
    }
    return best;
  }

  // The pieces not taken yet (to say what a cut tool didn't name).
  const left = () => found.filter((b) => !taken.has(b));

  return { W, H, data, alpha, found, take, assembled, cut, oval, match, left };
}

// A piece without the empty rows and columns round it (beyond PAD), so its middle is its drawing's.
function trim(piece) {
  const { px, w, h } = piece;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 0) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return piece;
  x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(w - 1, x1 + PAD); y1 = Math.min(h - 1, y1 + PAD);
  if (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1) return piece;
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, out = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < nh; y++) px.copy(out, y * nw * 4, ((y0 + y) * w + x0) * 4, ((y0 + y) * w + x1 + 1) * 4);
  return { px: out, w: nw, h: nh };
}

// Saves a piece as a PNG, made smaller by `scale` if under 1 (pieces drawn too big for the character;
// never bigger). Returns its saved size.
export async function savePiece(piece, file, scale = 1) {
  let img = sharp(piece.px, { raw: { width: piece.w, height: piece.h, channels: 4 } });
  let w = piece.w, h = piece.h;
  if (scale < 1) {
    w = Math.max(1, Math.round(piece.w * scale)); h = Math.max(1, Math.round(piece.h * scale));
    img = sharp(await img.png().toBuffer()).resize(w, h, { fit: 'fill', kernel: 'lanczos3' });
  }
  await img.png().toFile(file);
  return { w, h };
}

// A piece's bottom edge faded out over its last `n` px (each column from its own lowest solid pixel),
// for a piece cut flat across that lies over another of the same colours (Rocco's chest over his coat
// and belly): its cut edge melts into what's under it instead of showing as a line.
export function fadeBottom(piece, n) {
  const { px, w, h } = piece;
  for (let x = 0; x < w; x++) {
    let bottom = -1;
    for (let y = h - 1; y >= 0; y--) if (px[(y * w + x) * 4 + 3] >= 128) { bottom = y; break; }
    for (let y = Math.max(0, bottom - n + 1); y <= bottom + 3 && y < h; y++) {
      const k = Math.max(0, (bottom - y) / n), i = (y * w + x) * 4 + 3;
      px[i] = Math.round(px[i] * k * k * (3 - 2 * k));
    }
  }
  return piece;
}

// Makes see-through the patch of a piece around (x, y) (px in the piece) that is near that pixel's
// colour (within `near`, summed over red, green and blue), stopping at outlines and other colours:
// for a painted opening that should show what's behind it (Rocco's coat's lining, between its flaps,
// where his belly and leg show). Its edge is softened by a pixel so it shows no jagged line.
export function clearPatch(piece, x, y, near = 90) {
  const { px, w, h } = piece;
  const at = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  const seed = at(y * w + x);
  const inside = new Uint8Array(w * h);
  const stack = [y * w + x];
  inside[y * w + x] = 1;
  while (stack.length) {
    const i = stack.pop();
    const cx = i % w, cy = (i - cx) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (inside[j] || px[j * 4 + 3] < 128) continue;
      const c = at(j);
      if (Math.abs(c[0] - seed[0]) + Math.abs(c[1] - seed[1]) + Math.abs(c[2] - seed[2]) > near) continue;
      inside[j] = 1;
      stack.push(j);
    }
  }
  for (let i = 0; i < w * h; i++) if (inside[i]) px[i * 4 + 3] = 0;
  // The patch's own outline left floating (a hem's line, once the lining under it is gone): pixels
  // with see-through within THIN px both above and below them, or both left and right of them.
  const THIN = 7, clear = (x, y) => x < 0 || y < 0 || x >= w || y >= h || px[(y * w + x) * 4 + 3] < 64;
  const floating = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (clear(x, y)) continue;
    let up = false, down = false, left = false, right = false;
    for (let k = 1; k <= THIN; k++) {
      up ||= clear(x, y - k); down ||= clear(x, y + k); left ||= clear(x - k, y); right ||= clear(x + k, y);
    }
    if ((up && down) || (left && right)) floating.push(y * w + x);
  }
  for (const i of floating) { px[i * 4 + 3] = 0; inside[i] = 1; }
  // Then every loose bit left (not joined to the piece's biggest part) goes too.
  const group = new Int32Array(w * h).fill(-1), sizes = [];
  for (let i = 0; i < w * h; i++) {
    if (group[i] >= 0 || px[i * 4 + 3] === 0) continue;
    const g = sizes.length, todo = [i];
    group[i] = g; sizes.push(0);
    while (todo.length) {
      const k = todo.pop(); sizes[g]++;
      const kx = k % w;
      for (const j of [k - 1, k + 1, k - w, k + w]) {
        if (j < 0 || j >= w * h || (j === k - 1 && kx === 0) || (j === k + 1 && kx === w - 1)) continue;
        if (group[j] < 0 && px[j * 4 + 3] > 0) { group[j] = g; todo.push(j); }
      }
    }
  }
  const biggest = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < w * h; i++) if (group[i] >= 0 && group[i] !== biggest) { px[i * 4 + 3] = 0; inside[i] = 1; }
  for (let i = 0; i < w * h; i++) {
    if (inside[i]) continue;
    // Beside the patch: half see-through.
    const cx = i % w, cy = (i - cx) / w;
    if ((cx > 0 && inside[i - 1]) || (cx < w - 1 && inside[i + 1]) || (cy > 0 && inside[i - w]) || (cy < h - 1 && inside[i + w])) px[i * 4 + 3] >>= 1;
  }
  return piece;
}
