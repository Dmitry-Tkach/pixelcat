// A page to watch the Adventure Paws cat's moves before they're in a level (cat-preview.html, only in
// development: npm run dev, then /cat-preview.html). Each move from his looks (data/adventure/heroes.js),
// played as the game plays it (its frames, frame list and speed), on the Autumn world's sky, trees and
// ground, his feet on it. A move played once in the game repeats here after a short pause.
import { BATTLE_CATS, PAWS_FRAME } from '../data/adventure/heroes.js';

const AUTUMN = '/assets/adventure/autumn';
const TILE = 64;
const W = 1280, H = 720;
const GROUND_Y = H - 3 * TILE; // the ground's top, three rows of earth under it
const AGAIN_S = 0.8; // a move played once: the pause before it plays again
const NEW = ['dance', 'showOff']; // the newest moves, marked
const STEP = 1 / 60;

const load = (src) => new Promise((done) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => done(null); img.src = src; });
const bar = (id) => document.getElementById(id);
const ctx = bar('view').getContext('2d');
const [sky, middle, groundTop, soil] = await Promise.all(['layer-sky', 'layer-middle', 'ground-top', 'soil'].map((n) => load(`${AUTUMN}/${n}.png`)));

// Each look's moves, their frames loaded (a move whose frames are missing is left out).
const looks = {};
for (const key of ['pawsCat', 'pawsCatArmed']) {
  const look = BATTLE_CATS[key], moves = {};
  for (const [name, anim] of Object.entries(look.anims)) {
    const frames = await Promise.all(Array.from({ length: anim.frames }, (_, i) => load(`/assets/sprites/${look.folder}/${anim.file}-${i + 1}.png`)));
    if (frames.every(Boolean)) moves[name] = { ...anim, images: frames, order: anim.frameList ?? frames.map((_, i) => i + 1) };
  }
  looks[key] = moves;
}

let lookKey = 'pawsCat', move = 'dance', t = 0, paused = false;
const buttons = () => {
  bar('moves').innerHTML = '';
  for (const name of Object.keys(looks[lookKey])) {
    const b = document.createElement('button');
    b.textContent = name;
    b.className = `${name === move ? 'on' : ''} ${NEW.includes(name) ? 'new' : ''}`;
    b.onclick = () => { move = name; t = 0; buttons(); };
    bar('moves').append(b);
  }
};
bar('look').onchange = (e) => { lookKey = e.target.value; if (!looks[lookKey][move]) move = 'idle'; t = 0; buttons(); };
bar('pause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; };
bar('step').onclick = () => { paused = true; bar('pause').textContent = 'Play'; t += STEP * 4; };
buttons();

// The frame to show at `seconds` into a move: looping, or once and then a pause before again.
function frameAt(m, seconds) {
  const length = m.order.length / m.fps;
  const s = m.repeat === -1 ? seconds % length : seconds % (length + AGAIN_S);
  const i = Math.min(m.order.length - 1, Math.floor(s * m.fps));
  return { image: m.images[m.order[i] - 1], i };
}

let last = performance.now();
function draw(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const speed = Number(bar('speed').value), size = Number(bar('size').value);
  if (!paused) t += dt * speed;
  bar('speedText').textContent = `${Math.round(speed * 100)}%`;
  bar('sizeText').textContent = `${Math.round(size * 100)}% of his frames`;
  ctx.drawImage(sky, 0, 0, W, H);
  ctx.drawImage(middle, 0, H - middle.height * (W / middle.width), W, middle.height * (W / middle.width));
  for (let x = 0; x < W; x += TILE) {
    ctx.drawImage(groundTop, x, GROUND_Y, TILE, TILE);
    for (let y = GROUND_Y + TILE; y < H; y += TILE) ctx.drawImage(soil, x, y, TILE, TILE);
  }
  const m = looks[lookKey][move];
  const { image, i } = frameAt(m, t);
  const w = PAWS_FRAME.w * size, h = PAWS_FRAME.h * size;
  ctx.drawImage(image, W / 2 - (PAWS_FRAME.middle * size), GROUND_Y - PAWS_FRAME.feet * size, w, h);
  bar('status').textContent = `${move}: frame ${m.order[i]} of ${m.frames}, ${m.fps} a second${m.repeat === -1 ? ', looping' : ', once'}`;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
