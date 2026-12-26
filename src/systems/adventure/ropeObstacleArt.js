import { ROPE, ROPE_OBSTACLES } from '../../data/adventure/ropes.js';

// The zip lines' obstacles, drawn in code (the owner's zip-line runs, 2026-11-29) until the owner's own
// pictures come: a thorny knot in the rope's own colours, and a low autumn branch, gnarled bark with
// orange leaves and a thorny tip. Each is drawn once onto a canvas, as the rope's braid is, in the same
// cartoon style: a dark outline, flat colours, a light edge.

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
// The branch's colours: its bark (outline, dark, base, light), its leaves, its thorns.
const BARK = { outline: '#2e1a0c', dark: '#5a3418', base: '#7c4a22', light: '#a8703a' };
const LEAVES = ['#c4462a', '#e8742c', '#f0a43a', '#d85a24'];
const THORN = { fill: '#4a2c18', outline: '#1e1008', glint: '#9a6a44' };

// A thorny knot: a lump of coiled rope with thorns sticking out all round. Its middle is the picture's.
export function makeKnot(scene, key) {
  if (scene.textures.exists(key)) return key;
  const S = ROPE_OBSTACLES.knot.size, c = S / 2, r = S * 0.24;
  const tex = scene.textures.createCanvas(key, S, S), ctx = tex.getContext();
  // Its thorns: dark spikes, outlined, between the coils.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2, w = 0.3;
    const tip = { x: c + Math.cos(a) * (S / 2 - 1), y: c + Math.sin(a) * (S / 2 - 1) };
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a - w) * r * 0.9, c + Math.sin(a - w) * r * 0.9);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(c + Math.cos(a + w) * r * 0.9, c + Math.sin(a + w) * r * 0.9);
    ctx.closePath();
    ctx.fillStyle = THORN.fill;
    ctx.strokeStyle = THORN.outline;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    // A glint along each thorn: sharp.
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a - w * 0.3) * r, c + Math.sin(a - w * 0.3) * r);
    ctx.lineTo(c + Math.cos(a) * (S / 2 - 6), c + Math.sin(a) * (S / 2 - 6));
    ctx.strokeStyle = THORN.glint;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // The knot: the rope coiled round on itself, outlined, its coils shaded, lit on top.
  const { outline, shadow, base, light } = ROPE.colours;
  ctx.beginPath(); ctx.arc(c, c, r + 2, 0, Math.PI * 2); ctx.fillStyle = hex(outline); ctx.fill();
  ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.fillStyle = hex(base); ctx.fill();
  ctx.strokeStyle = hex(shadow);
  ctx.lineWidth = 2.5;
  for (const k of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.ellipse(c, c + k * r, r * 0.95, r * 0.32, 0.5, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(c - r * 0.3, c - r * 0.45, r * 0.4, r * 0.18, -0.4, 0, Math.PI * 2); ctx.fillStyle = hex(light); ctx.fill();
  tex.refresh();
  return key;
}

// A low branch hanging over the rope: from the top of its picture (off the top of the view) down to its
// thorny tip at the bottom, gnarled and bending, autumn leaves along it. `tall` px high; its tip is the
// bottom middle of the picture.
export function makeBranch(scene, key, tall = ROPE_OBSTACLES.branch.tall) {
  if (scene.textures.exists(key)) return key;
  const W = 200, H = tall, mid = W / 2;
  const tex = scene.textures.createCanvas(key, W, H), ctx = tex.getContext();
  // Its line: a gentle S from the top down to the tip, tapering.
  const at = (t) => ({ x: mid + Math.sin(t * Math.PI * 1.6) * 16 * (1 - t), y: t * (H - 14) });
  const width = (t) => 42 - 26 * t;
  const side = (s) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, p = at(t), q = at(Math.min(1, t + 0.01));
      const nx = -(q.y - p.y), ny = q.x - p.x, len = Math.hypot(nx, ny) || 1;
      pts.push({ x: p.x + (nx / len) * width(t) * 0.5 * s, y: p.y + (ny / len) * width(t) * 0.5 * s });
    }
    return pts;
  };
  // Twigs off it, each with a few leaves.
  const twig = (t, dir, long) => {
    const p = at(t), end = { x: p.x + dir * long, y: p.y + long * 0.35 };
    ctx.strokeStyle = BARK.outline; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    ctx.strokeStyle = BARK.base; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    return end;
  };
  const leaf = (x, y, a, i) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 8.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = LEAVES[i % LEAVES.length]; ctx.fill();
    ctx.strokeStyle = '#6a2210'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.strokeStyle = 'rgba(90,30,10,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  };
  const twigs = [[0.2, 1, 56], [0.36, -1, 52], [0.52, 1, 46], [0.68, -1, 40], [0.82, 1, 30]].map(([t, dir, long]) => ({ end: twig(t, dir, long), dir }));
  // The bough: its outline, then bark, a dark side and a lit side, each a little narrower.
  const inner = (shrink, fill, shift = 0) => {
    const left = side(1 - shrink), right = side(-(1 - shrink)).reverse();
    ctx.beginPath();
    [...left, ...right].forEach((p, i) => (i ? ctx.lineTo(p.x + shift, p.y) : ctx.moveTo(p.x + shift, p.y)));
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  inner(0, BARK.outline);
  inner(0.18, BARK.dark);
  inner(0.38, BARK.base, -2);
  inner(0.72, BARK.light, -5);
  // Leaves on the twigs and along it.
  let n = 0;
  for (const { end, dir } of twigs) for (let k = 0; k < 5; k++) leaf(end.x + dir * ((k % 3) - 1) * 12, end.y + (k - 2) * 8, dir * 0.6 + (k - 2) * 0.45, n++);
  for (const t of [0.08, 0.28, 0.45, 0.6, 0.74]) { const p = at(t); leaf(p.x + (n % 2 ? 16 : -16), p.y, n % 2 ? 0.8 : -0.8, n++); }
  // Its tip: a cluster of thorns pointing down at the rope.
  const tip = at(1);
  for (const [dx, a] of [[-9, -0.55], [0, 0], [9, 0.55]]) {
    ctx.save(); ctx.translate(tip.x + dx, tip.y - 8); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, 20); ctx.lineTo(6, 0); ctx.closePath();
    ctx.fillStyle = THORN.fill; ctx.strokeStyle = THORN.outline; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  tex.refresh();
  return key;
}
