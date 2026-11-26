// A page to try the Walking Oak's drawn moves before they're in a level (oak-preview.html, only in
// development: npm run dev, then /oak-preview.html). Each move shows here as soon as it's drawn and cut
// (tools/cut-walking-oak.mjs). It plays at the game's size, on the Autumn world's sky, trees and
// ground, the cat standing beside it at his own size, with a speed slider, a pause, a frame-by-frame
// step, every frame side by side under it (to spot a frame that changes too much), and the other way
// to play a quiet move: one drawing, breathing moved by the game.
const OAK = '/assets/adventure/autumn/walking-oak/v2';
const AUTUMN = '/assets/adventure/autumn';
const CAT = { frames: [1, 2, 3, 4, 5, 6].map((i) => `/assets/sprites/paws-cat/idle-${i}.png`), scale: 0.8, fps: 8 }; // as in the game (ADVENTURE_HERO)
const TILE = 64;
const W = 1280, H = 720;
const GROUND_Y = H - 3 * TILE; // the ground's top, three rows of earth under it
const OAK_X = 800, CAT_X = 340; // where they stand
const HOLD_MS = 700; // a move played once is held on its last frame this long, then played again
const STRIP_H = 150; // px tall the frames are drawn side by side under it
// The other way to play a quiet move: ONE drawing (the frame showing), breathing moved by the game:
// a little taller and narrower from its feet, and a slow sway. How much (a share of its size, degrees)
// and how long one breath and one sway take (ms). The page's sliders change them, to find the right
// amount; the owner found the first values (1.2%, half a degree) too much.
const BREATHE = { stretch: 0.005, sway: 0.15, breathMs: 4000, swayMs: 6000 };
// Its sliders: [key, label, min, max, step, shown as].
const BREATHE_SLIDERS = [
  ['stretch', 'Breathing', 0, 0.015, 0.001, (v) => `${(v * 100).toFixed(1)}%`],
  ['sway', 'Sway', 0, 1, 0.05, (v) => `${v} degrees`],
  ['breathMs', 'One breath', 2000, 7000, 250, (v) => `${(v / 1000).toFixed(1)} s`],
];

const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(src)); img.src = src; });
const bar = (id) => document.getElementById(id);
const canvas = bar('view'), ctx = canvas.getContext('2d');
const strip = bar('strip'), sctx = strip.getContext('2d');

let manifest;
try { manifest = await (await fetch(`${OAK}/walking-oak.json`)).json(); } catch { manifest = null; }
if (!manifest) {
  bar('status').textContent = 'No moves cut yet: draw one, then run node tools/cut-walking-oak.mjs';
  throw new Error('no moves yet');
}
const frames = {};
for (const [name, { frames: n }] of Object.entries(manifest.anims)) frames[name] = await Promise.all(Array.from({ length: n }, (_, i) => load(`${OAK}/${name}-${i}.png`)));
const [sky, middle, groundTop, soil] = await Promise.all(['layer-sky', 'layer-middle', 'ground-top', 'soil'].map((n) => load(`${AUTUMN}/${n}.png`)));
const cat = await Promise.all(CAT.frames.map(load));

// The cat's feet: the lowest solid row of his first frame.
const catFeet = (() => {
  const c = document.createElement('canvas'); c.width = cat[0].width; c.height = cat[0].height;
  const g = c.getContext('2d'); g.drawImage(cat[0], 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  for (let y = c.height - 1; y >= 0; y--) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 128) return y + 1;
  return c.height;
})();

// What plays: a move, its frame, and its speed.
let move = Object.keys(frames)[0], frame = 0, ms = 0, held = 0, paused = false;
const play = (name) => {
  move = name; frame = 0; ms = 0; held = 0;
  bar('fps').value = manifest.anims[name].fps;
  for (const b of document.querySelectorAll('#moves button')) b.classList.toggle('on', b.dataset.play === name);
  drawStrip();
};
for (const name of Object.keys(frames)) bar('moves').insertAdjacentHTML('beforeend', `<button data-play="${name}">${name}${manifest.anims[name].loop ? '' : ' (once)'}</button>`);
bar('moves').addEventListener('click', (e) => { if (e.target.dataset.play) play(e.target.dataset.play); });
for (const [key, label, min, max, step, show] of BREATHE_SLIDERS) {
  bar('breathe').insertAdjacentHTML('beforeend', `<label>${label} <input data-key="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${BREATHE[key]}"> <span data-show="${key}">${show(BREATHE[key])}</span></label>`);
}
bar('breathe').addEventListener('input', (e) => {
  const k = e.target.dataset.key;
  if (!k) return;
  BREATHE[k] = Number(e.target.value);
  bar('breathe').querySelector(`[data-show="${k}"]`).textContent = BREATHE_SLIDERS.find((s) => s[0] === k)[5](BREATHE[k]);
});
bar('pause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; };
bar('step').onclick = () => { paused = true; bar('pause').textContent = 'Play'; frame = (frame + 1) % frames[move].length; drawStrip(); };

// On to the next frame: a loop goes round; a move played once holds its last frame, then starts again.
const advance = (dt) => {
  const list = frames[move], last = list.length - 1;
  if (!manifest.anims[move].loop && frame === last) {
    held += dt;
    if (held >= HOLD_MS) { held = 0; frame = 0; drawStrip(); }
    return;
  }
  ms += dt;
  const each = 1000 / Number(bar('fps').value);
  while (ms >= each) { ms -= each; frame = manifest.anims[move].loop ? (frame + 1) % list.length : Math.min(last, frame + 1); drawStrip(); }
};

// Every frame of the move side by side, the one showing marked.
function drawStrip() {
  const list = frames[move];
  const s = STRIP_H / manifest.frameH, fw = manifest.frameW * s;
  strip.width = Math.max(1, Math.round(fw * list.length)); strip.height = STRIP_H;
  sctx.fillStyle = '#2a1c14'; sctx.fillRect(0, 0, strip.width, strip.height);
  list.forEach((img, i) => {
    if (i === frame) { sctx.fillStyle = '#6b3f1d'; sctx.fillRect(i * fw, 0, fw, STRIP_H); }
    sctx.drawImage(img, i * fw, 0, fw, STRIP_H);
  });
}

let last = performance.now(), catMs = 0, catFrame = 0;
function draw(now) {
  const dt = Math.min(100, now - last); last = now;
  const still = bar('still').checked;
  if (!paused && !still) advance(dt);
  catMs += dt; if (catMs >= 1000 / CAT.fps) { catMs = 0; catFrame = (catFrame + 1) % cat.length; }
  bar('fpsText').textContent = `${bar('fps').value} frames a second`;
  bar('status').textContent = `${move}: frame ${frame + 1} of ${frames[move].length}${still ? ', one drawing, breathing by the game' : ''}`;
  // The sky and the far trees, filling the view; the ground's grassy top and its earth.
  ctx.drawImage(sky, 0, 0, W, H);
  ctx.drawImage(middle, 0, H - middle.height * (W / middle.width), W, middle.height * (W / middle.width));
  for (let x = 0; x < W; x += TILE) {
    ctx.drawImage(groundTop, x, GROUND_Y, TILE, TILE);
    for (let y = GROUND_Y + TILE; y < H; y += TILE) ctx.drawImage(soil, x, y, TILE, TILE);
  }
  // The cat, and the oak, their feet on the ground.
  const c = cat[catFrame];
  ctx.drawImage(c, CAT_X - (c.width * CAT.scale) / 2, GROUND_Y - catFeet * CAT.scale, c.width * CAT.scale, c.height * CAT.scale);
  const ox = OAK_X - manifest.frameW / 2, oy = GROUND_Y - manifest.footY;
  if (still) {
    // One drawing, breathing and swaying from its feet.
    const breath = Math.sin((now / BREATHE.breathMs) * Math.PI * 2), sway = Math.sin((now / BREATHE.swayMs) * Math.PI * 2);
    ctx.save();
    ctx.translate(OAK_X, GROUND_Y);
    ctx.rotate((sway * BREATHE.sway * Math.PI) / 180);
    ctx.scale(1 - breath * BREATHE.stretch * 0.5, 1 + breath * BREATHE.stretch);
    ctx.drawImage(frames[move][frame], -manifest.frameW / 2, -manifest.footY);
    ctx.restore();
  } else ctx.drawImage(frames[move][frame], ox, oy);
  if (bar('box').checked) { ctx.strokeStyle = '#6cf'; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, manifest.frameW, manifest.frameH); }
  requestAnimationFrame(draw);
}
play(move);
requestAnimationFrame(draw);
