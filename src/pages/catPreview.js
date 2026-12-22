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
// A part of a move to play on its own: its showing off's sunglasses part (he puts them on at frame 8).
const SUNGLASSES = { move: 'showOff', from: 8, to: 12 };
// His win, as the game plays it (scenes/AdventureScene.js, CELEBRATE): his victory hop for victoryMs,
// then the shades move, held holdMs; then again after a pause.
const WIN = { name: 'win', victoryMs: 1200, holdMs: 700 };
const STEP = 1 / 60;

const load = (src) => new Promise((done) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => done(null); img.src = src; });
const bar = (id) => document.getElementById(id);
const ctx = bar('view').getContext('2d');
const [sky, middle, groundTop, soil] = await Promise.all(['layer-sky', 'layer-middle', 'ground-top', 'soil'].map((n) => load(`${AUTUMN}/${n}.png`)));

// Each look's moves, listed at once, their frames loading in the background (the move on show first):
// images fills in as they come; missing, if any frame couldn't be found.
const looks = {};
for (const key of ['pawsCat', 'pawsCatArmed']) {
  const look = BATTLE_CATS[key];
  looks[key] = Object.fromEntries(Object.entries(look.anims).map(([name, anim]) => [name, {
    ...anim, name, folder: look.folder, images: null, missing: false, order: anim.frameList ?? Array.from({ length: anim.frames }, (_, i) => i + 1),
  }]));
}
const loadMove = (m) => {
  if (m.loading) return m.loading;
  m.loading = Promise.all(Array.from({ length: m.frames }, (_, i) => load(`/assets/sprites/${m.folder}/${m.file}-${i + 1}.png`)))
    .then((images) => { if (images.every(Boolean)) m.images = images; else m.missing = true; });
  return m.loading;
};

let lookKey = 'pawsCat', move = 'dance', t = 0, paused = false;
const buttons = () => {
  bar('moves').innerHTML = '';
  for (const name of Object.keys(looks[lookKey])) {
    const b = document.createElement('button');
    b.textContent = name;
    b.className = `${name === move ? 'on' : ''} ${NEW.includes(name) ? 'new' : ''}`;
    b.onclick = () => { move = name; t = 0; buttons(); whole(); };
    bar('moves').append(b);
  }
  winButton();
};
// The win button: a move of its own, made of two.
const winButton = () => {
  const b = document.createElement('button');
  b.textContent = 'win (victory, then sunglasses)';
  b.className = `new ${move === WIN.name ? 'on' : ''}`;
  b.onclick = () => { move = WIN.name; t = 0; buttons(); };
  bar('moves').append(b);
};
bar('look').onchange = (e) => { lookKey = e.target.value; if (!looks[lookKey][move]) move = 'idle'; t = 0; buttons(); whole(); };
// Which of the move's frames play (by their place in the move, 1 to its length): all of them, or a part.
const whole = () => { if (move === WIN.name) return; const n = looks[lookKey][move].order.length; bar('from').max = bar('to').max = n; bar('from').value = 1; bar('to').value = n; t = 0; };
bar('all').onclick = whole;
bar('glasses').onclick = () => { move = SUNGLASSES.move; buttons(); bar('from').value = SUNGLASSES.from; bar('to').value = SUNGLASSES.to; t = 0; };
for (const id of ['from', 'to']) bar(id).oninput = () => { t = 0; };
bar('pause').onclick = (e) => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; };
bar('step').onclick = () => { paused = true; bar('pause').textContent = 'Play'; t += STEP * 4; };
buttons();
whole();

// The frame to show at `seconds` into a move (only its frames `from` to `to`): looping, or once and
// then a pause before again.
function frameAt(m, seconds) {
  const n = m.order.length;
  const from = Math.max(1, Math.min(n, Number(bar('from').value) || 1)), to = Math.max(from, Math.min(n, Number(bar('to').value) || n));
  const part = m.order.slice(from - 1, to);
  const length = part.length / m.fps;
  const s = m.repeat === -1 ? seconds % length : seconds % (length + AGAIN_S);
  const i = Math.min(part.length - 1, Math.floor(s * m.fps));
  return { image: m.images[part[i] - 1], frame: part[i], from, to };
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
  if (move === WIN.name) { drawWin(size); requestAnimationFrame(draw); return; }
  const m = looks[lookKey][move];
  loadMove(m);
  if (!m.images) {
    // Not there yet (or not found): say so on the screen, not just nothing.
    ctx.fillStyle = '#fff'; ctx.font = '28px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(m.missing ? `The frames of "${move}" weren't found (/assets/sprites/${m.folder}/${m.file}-1.png...)` : `Loading "${move}"...`, W / 2, GROUND_Y - 120);
    bar('status').textContent = m.missing ? 'frames missing' : 'loading';
    requestAnimationFrame(draw);
    return;
  }
  const { image, frame, from, to } = frameAt(m, t);
  const w = PAWS_FRAME.w * size, h = PAWS_FRAME.h * size;
  ctx.drawImage(image, W / 2 - (PAWS_FRAME.middle * size), GROUND_Y - PAWS_FRAME.feet * size, w, h);
  bar('status').textContent = `${move}: frame ${frame} of ${m.frames}${from > 1 || to < m.order.length ? ` (playing ${from} to ${to})` : ''}, ${m.fps} a second${m.repeat === -1 ? ', looping' : ', once'}`;
  requestAnimationFrame(draw);
}
// His win: his victory hop, then his sunglasses on, held; then again.
function drawWin(size) {
  const victory = looks[lookKey].victory, shades = looks[lookKey].shades;
  loadMove(victory); loadMove(shades);
  if (!victory.images || !shades.images) { bar('status').textContent = 'loading'; return; }
  const shadesS = shades.order.length / shades.fps, cycle = WIN.victoryMs / 1000 + shadesS + WIN.holdMs / 1000 + AGAIN_S;
  const s = t % cycle;
  let image, what;
  if (s < WIN.victoryMs / 1000) {
    image = victory.images[victory.order[Math.floor(s * victory.fps) % victory.order.length] - 1]; what = 'victory';
  } else {
    const i = Math.min(shades.order.length - 1, Math.floor((s - WIN.victoryMs / 1000) * shades.fps));
    image = shades.images[shades.order[i] - 1]; what = `sunglasses (showOff frame ${shades.order[i]})`;
  }
  ctx.drawImage(image, W / 2 - PAWS_FRAME.middle * size, GROUND_Y - PAWS_FRAME.feet * size, PAWS_FRAME.w * size, PAWS_FRAME.h * size);
  bar('status').textContent = `win: ${what}`;
}
requestAnimationFrame(draw);
// Then every other move, quietly, so switching is quick.
for (const moves of Object.values(looks)) for (const m of Object.values(moves)) await loadMove(m);
