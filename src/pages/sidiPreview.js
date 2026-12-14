// sidi-preview.html: plays Sidi's moves (data/adventure/sidi.js) from public/assets/sprites/sidi,
// on sky blue with her ground line, beside Pix for size, to check them before they go into the
// game. A plain canvas page, no Phaser. `jobs` play a whole job: she flies in, lands, does it, and
// takes off again.
import { SIDI_FRAME, SIDI_MOVES, sidiFrames, sidiTiming } from '../data/adventure/sidi.js';

// Whole jobs, one move after another.
const JOBS = {
  'Job: read a rune': ['Fly', 'Land', 'ReadRune', 'Stand', 'TakeOff', 'Fly'],
  'Job: turn a lever': ['Fly', 'Land', 'TurnLever', 'TakeOff', 'Fly'],
  'Job: press a button': ['Fly', 'Land', 'PressButton', 'TakeOff', 'Fly'],
  'Job: drop a ladder': ['Fly', 'Land', 'DropLadder', 'TakeOff', 'Fly'],
  'Job: throw from above': ['Fly', 'Carry', 'Throw', 'Cheer'],
  'Job: drop from above': ['Fly', 'Carry', 'Drop', 'Fly'],
};
// How many times a looping move plays in a job before the next.
const JOB_LOOPS = 2;
// Pix's standing frame and his frame's feet row (data/adventure/heroes.js PAWS_FRAME), for size.
const PIX = { src: 'assets/sprites/paws-cat/idle-1.png', feet: 224, middle: 117 };

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const info = document.getElementById('info');
const $ = (id) => document.getElementById(id);
const GROUND = 330;

const images = new Map();
const image = (src) => {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return images.get(src);
};
const frameSrc = ({ move, frame }) => `assets/sprites/sidi/${move.toLowerCase()}-${frame}.png`;

let queue = [];
let current = null;

/** Plays a list of moves, one after another (a looping move plays JOB_LOOPS times, or forever alone). */
function play(moves, label) {
  queue = moves.map((name) => ({ name, frames: sidiFrames(name), ...sidiTiming(name) }));
  for (const step of queue) step.frames.forEach((f) => image(frameSrc(f)));
  current = { step: 0, start: performance.now(), alone: moves.length === 1 };
  for (const b of document.querySelectorAll('#moves button')) b.classList.toggle('on', b.textContent === label);
}

function frameNow(now) {
  const speed = Number($('speed').value);
  let step = queue[current.step];
  let elapsed = ((now - current.start) / 1000) * speed;
  let index = Math.floor(elapsed * step.fps);
  const plays = step.loop ? (current.alone ? Infinity : JOB_LOOPS) : 1;
  if (index >= step.frames.length * plays) {
    if (current.alone) {
      // A move played alone, once: hold its last frame a moment, then again.
      if (index < step.frames.length + step.fps) return { step, frame: step.frames.at(-1) };
      current.start = now;
      return { step, frame: step.frames[0] };
    }
    current.step = (current.step + 1) % queue.length;
    current.start = now;
    step = queue[current.step];
    elapsed = 0;
    index = 0;
  }
  return { step, frame: step.frames[index % step.frames.length] };
}

function draw(now) {
  requestAnimationFrame(draw);
  if (!current) return;
  const zoom = Number($('zoom').value);
  const flip = $('flip').checked;
  const { step, frame } = frameNow(now);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#7cba5a';
  ctx.fillRect(0, GROUND, canvas.width, canvas.height - GROUND);
  const sidiX = canvas.width / 2 + 40;
  if ($('pix').checked) {
    const pix = image(PIX.src);
    if (pix.complete) ctx.drawImage(pix, sidiX - 190 - PIX.middle * zoom, GROUND - PIX.feet * zoom, pix.width * zoom, pix.height * zoom);
  }
  const img = image(frameSrc(frame));
  if (img.complete && img.naturalWidth) {
    ctx.save();
    ctx.translate(sidiX, GROUND);
    ctx.scale(flip ? -zoom : zoom, zoom);
    ctx.drawImage(img, -SIDI_FRAME.middle, -SIDI_FRAME.feet);
    if ($('lines').checked) {
      ctx.strokeStyle = 'rgba(200,40,40,0.7)';
      ctx.strokeRect(-SIDI_FRAME.middle, -SIDI_FRAME.feet, SIDI_FRAME.w, SIDI_FRAME.h);
    }
    ctx.restore();
  }
  info.textContent = `${step.name}, frame ${frame.frame} of ${SIDI_MOVES[frame.move].frames}`
    + `${step.name !== frame.move ? ` (${frame.move} backwards)` : ''}, ${step.fps} a second${step.loop ? ', looping' : ''}`;
}

const list = $('moves');
const group = (title) => {
  const h = document.createElement('h3');
  h.textContent = title;
  list.append(h);
};
const button = (label, moves) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => play(moves, label);
  list.append(b);
};
group('Flying');
for (const [name, move] of Object.entries(SIDI_MOVES)) if (move.air) button(name, [name]);
group('Landing');
button('Land', ['Land']);
button('TakeOff', ['TakeOff']);
group('On the ground');
for (const [name, move] of Object.entries(SIDI_MOVES)) if (!move.air && !move.reverse && name !== 'Land') button(name, [name]);
group('Whole jobs');
for (const [label, moves] of Object.entries(JOBS)) button(label, moves);

play(['Fly'], 'Fly');
requestAnimationFrame(draw);
