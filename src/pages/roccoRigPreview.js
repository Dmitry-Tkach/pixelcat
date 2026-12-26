// A page to see Rocco the Rat King's puppet move (rocco-rig-preview.html, only in development: npm run
// dev, then /rocco-rig-preview.html). His idle (systems/adventure/roccoRig.js), played or paused,
// slower or faster, at a size; his faces (data/adventure/roccoPuppet.js ROCCO_FACES), changed by a button;
// his joints shown if wished; the sheet's assembled Rocco beside him, or under him to compare every
// part's place. His feelings (data/adventure/roccoHeads.js ROCCO_EMOTES): his drawn heads, played
// from the start when their button is pressed; "Quiet" goes back to his puppet head.
import { ROCCO_FACES, ROCCO_PATH } from '../data/adventure/roccoPuppet.js';
import { ROCCO_EMOTES, ROCCO_HEADS_PATH } from '../data/adventure/roccoHeads.js';
import { IDLE, roccoPose } from '../systems/adventure/roccoRig.js';

const W = 1280, H = 720, GROUND_Y = H - 50;
const ROCCO_X = 420, SHEET_X = 900;

const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(src)); img.src = src; });
const el = (id) => document.getElementById(id);
const canvas = el('view'), ctx = canvas.getContext('2d');
const manifest = await (await fetch(`/${ROCCO_PATH}/rocco.json`)).json();
const pictures = Object.fromEntries(await Promise.all(Object.keys(manifest.parts).map(async (k) => [k, await load(`/${ROCCO_PATH}/${k}.png`)])));
const heads = await (await fetch(`/${ROCCO_HEADS_PATH}/rocco-heads.json`)).json();
for (const k of Object.keys(heads.heads)) pictures[k] = await load(`/${ROCCO_HEADS_PATH}/${k}.png`);
const sheet = await load(`/${manifest.sheet}`);

// His face: his drawn idle head (IDLE), or a look in ROCCO_FACES on his puppet head, chosen by its button.
let look = IDLE;
for (const name of [IDLE, ...Object.keys(ROCCO_FACES)]) {
  const b = document.createElement('button');
  b.textContent = name[0].toUpperCase() + name.slice(1);
  b.onclick = () => { look = name; };
  el('faces').append(b);
}

// His feeling: a name in ROCCO_EMOTES and when it began (null: quiet, his face as chosen above).
let emote = null;
const feeling = (name, label) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { emote = name ? { name, start: time } : null; };
  el('emotes').append(b);
};
feeling(null, 'Quiet');
for (const name of Object.keys(ROCCO_EMOTES)) feeling(name, name[0].toUpperCase() + name.slice(1));

let playing = true, time = 0, last = performance.now();
el('play').onclick = () => { playing = !playing; el('play').textContent = playing ? 'Pause' : 'Play'; };

// Rocco at time t, his feet's middle at (x, GROUND_Y), at `size`.
function drawRocco(t, x, size, alpha = 1) {
  const { parts, joints } = roccoPose(t, 'stand', look, emote && { name: emote.name, t: t - emote.start });
  ctx.globalAlpha = alpha;
  for (const p of parts) {
    const img = pictures[p.picture];
    const [a, b, c, d] = p.m;
    ctx.setTransform(a * size, b * size, c * size, d * size, x + p.x * size, GROUND_Y + p.y * size);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (el('joints').checked) {
    for (const j of joints) {
      ctx.beginPath();
      ctx.arc(x + j.x * size, GROUND_Y + j.y * size, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff3b3b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.fill(); ctx.stroke();
    }
  }
}

// The sheet's assembled Rocco, his feet's middle at (x, GROUND_Y), at `size`.
function drawSheet(x, size, alpha = 1) {
  const { x0, y0, w, h, feetX } = manifest.assembled;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sheet, x0, y0, w, h, x - (feetX - x0) * size, GROUND_Y - h * size, w * size, h * size);
  ctx.globalAlpha = 1;
}

function frame(now) {
  const speed = Number(el('speed').value), size = Number(el('size').value);
  el('speedText').textContent = `${speed.toFixed(2)}x`;
  el('sizeText').textContent = `${Math.round(size * 100)}%`;
  const dt = ((now - last) / 1000) * speed;
  if (playing) time += dt;
  last = now;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#6f6a62';
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  if (el('overlay').checked) {
    drawSheet(ROCCO_X, size);
    drawRocco(time, ROCCO_X, size, 0.55);
  } else drawRocco(time, ROCCO_X, size);
  if (el('sheet').checked) drawSheet(SHEET_X, size);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
