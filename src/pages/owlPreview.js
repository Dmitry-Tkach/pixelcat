// A page to try the Storm Owl's puppet before it's in a level (owl-preview.html, only in development:
// npm run dev, then /owl-preview.html). It plays its moves (systems/adventure/owlRig.js) on the Autumn
// world's sky, trees and ground, the cat standing beside it at his own size, with its faces, a speed
// and a size slider, a pause and a frame-by-frame step. It can fly across the screen, as it will
// beside the cat in the chase. Its eyes follow the cat; its body lives between its moves.
import { OWL_FACES, OWL_MOVES, owlMotion, owlPose, stepOwlMotion } from '../systems/adventure/owlRig.js';

const OWL = '/assets/adventure/autumn/storm-owl';
const AUTUMN = '/assets/adventure/autumn';
const CAT = { frames: [1, 2, 3, 4, 5, 6].map((i) => `/assets/sprites/paws-cat/idle-${i}.png`), scale: 0.8, fps: 8 }; // as in the game (ADVENTURE_HERO)
const TILE = 64;
const W = 1280, H = 720;
const GROUND_Y = H - 3 * TILE; // the ground's top, three rows of earth under it
const CAT_X = 260;
const HOVER = { x: 760, y: 300 }; // where it flies on the spot
// Flying across: how long one crossing takes (seconds), and how far it rises and falls on its way.
const ACROSS = { seconds: 7, wave: 50, waveS: 2.2 };
const STEP = 1 / 60;

const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(src)); img.src = src; });
const bar = (id) => document.getElementById(id);
const canvas = bar('view'), ctx = canvas.getContext('2d');
const owl = await (await fetch(`${OWL}/owl.json`)).json();
const pictures = Object.fromEntries(await Promise.all(Object.keys(owl.parts).map(async (k) => [k, await load(`${OWL}/${k}.png`)])));
const [sky, middle, groundTop, soil] = await Promise.all(['layer-sky', 'layer-middle', 'ground-top', 'soil'].map((n) => load(`${AUTUMN}/${n}.png`)));
const cat = await Promise.all(CAT.frames.map(load));

// A picture darker (its far wing and talon): made once, then kept.
const tinted = new Map();
const tint = (key, shade) => {
  if (shade === 1) return pictures[key];
  const id = `${key}@${shade}`;
  if (!tinted.has(id)) {
    const img = pictures[key], c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.filter = `brightness(${shade})`;
    g.drawImage(img, 0, 0);
    tinted.set(id, c);
  }
  return tinted.get(id);
};

let move = 'fly', face = null, t = 0, paused = false, acrossT = 0;
// Its body's life: its loose parts on springs, its steady head (systems/adventure/owlRig.js).
const motion = owlMotion();
let lastDt = 0;
for (const name of Object.keys(OWL_MOVES)) bar('moves').insertAdjacentHTML('beforeend', `<button data-move="${name}">${name}</button>`);
bar('faces').insertAdjacentHTML('beforeend', '<button data-face="">its own</button>');
for (const name of Object.keys(OWL_FACES)) bar('faces').insertAdjacentHTML('beforeend', `<button data-face="${name}">${name}</button>`);
document.body.addEventListener('click', (e) => {
  const { move: m, face: f } = e.target.dataset;
  if (m) { move = m; t = 0; }
  if (f !== undefined) face = f || null;
  for (const b of document.querySelectorAll('[data-move]')) b.classList.toggle('on', b.dataset.move === move);
  for (const b of document.querySelectorAll('[data-face]')) b.classList.toggle('on', (b.dataset.face || null) === face);
});
document.querySelector('[data-move="fly"]').classList.add('on');
document.querySelector('[data-face=""]').classList.add('on');
bar('pause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; };
bar('step').onclick = () => { paused = true; bar('pause').textContent = 'Play'; t += STEP; acrossT += STEP; lastDt = STEP; };

// The cat's feet: the lowest solid row of his first frame.
const catFeet = (() => {
  const c = document.createElement('canvas'); c.width = cat[0].width; c.height = cat[0].height;
  const g = c.getContext('2d'); g.drawImage(cat[0], 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  for (let y = c.height - 1; y >= 0; y--) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 128) return y + 1;
  return c.height;
})();

let last = performance.now(), catMs = 0, catFrame = 0;
function draw(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const speed = Number(bar('speed').value), size = Number(bar('size').value);
  lastDt = paused ? 0 : dt * speed;
  if (!paused) { t += dt * speed; acrossT += dt * speed; }
  catMs += dt * 1000; if (catMs >= 1000 / CAT.fps) { catMs = 0; catFrame = (catFrame + 1) % cat.length; }
  bar('speedText').textContent = `${Math.round(speed * 100)}%`;
  bar('sizeText').textContent = `${Math.round(size * 100)}% of its pictures`;
  bar('status').textContent = `${move}: ${(t % OWL_MOVES[move].loop).toFixed(2)} s`;
  // The sky and the far trees, filling the view; the ground's grassy top and its earth.
  ctx.drawImage(sky, 0, 0, W, H);
  ctx.drawImage(middle, 0, H - middle.height * (W / middle.width), W, middle.height * (W / middle.width));
  for (let x = 0; x < W; x += TILE) {
    ctx.drawImage(groundTop, x, GROUND_Y, TILE, TILE);
    for (let y = GROUND_Y + TILE; y < H; y += TILE) ctx.drawImage(soil, x, y, TILE, TILE);
  }
  const c = cat[catFrame];
  ctx.drawImage(c, CAT_X - (c.width * CAT.scale) / 2, GROUND_Y - catFeet * CAT.scale, c.width * CAT.scale, c.height * CAT.scale);
  // The owl: on the spot, or across the screen, rising and falling.
  let ox = HOVER.x, oy = HOVER.y;
  if (bar('across').checked) {
    const k = (acrossT % ACROSS.seconds) / ACROSS.seconds;
    ox = -300 + (W + 600) * k;
    oy = HOVER.y + Math.sin((acrossT / ACROSS.waveS) * Math.PI * 2) * ACROSS.wave;
  }
  const pose = OWL_MOVES[move].pose(t % OWL_MOVES[move].loop);
  if (face) pose.face = face;
  // It looks at the cat (his middle), in its own px.
  const catMid = { x: CAT_X, y: GROUND_Y - (catFeet * CAT.scale) / 2 };
  const lookAt = { x: (catMid.x - ox) / size, y: (catMid.y - oy) / size };
  const life = stepOwlMotion(motion, { bob: pose.bob, x: ox / size, y: oy / size, headAngle: pose.head?.angle ?? 0, lookAt, head: pose.head, burst: pose.burst }, lastDt);
  for (const p of owlPose(owl.parts, pose, undefined, t, lookAt, life)) {
    ctx.save();
    ctx.globalAlpha = p.alpha ?? 1;
    ctx.translate(ox + p.x * size, oy + p.y * size);
    ctx.rotate(p.rotation);
    ctx.scale(size * p.scaleX, size * p.scaleY);
    ctx.drawImage(tint(p.key, p.shade), -p.pivot.x, -p.pivot.y);
    ctx.restore();
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
