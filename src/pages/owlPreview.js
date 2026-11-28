// A page to try the Storm Owl's puppet before it's in a level (owl-preview.html, only in development:
// npm run dev, then /owl-preview.html). It plays its moves (systems/adventure/owlRig.js) on the Autumn
// world's sky, trees and ground, the cat standing beside it at his own size, with its faces, a speed
// and a size slider, a pause and a frame-by-frame step. It can fly across the screen, as it will
// beside the cat in the chase, or freely through its flying behaviours and attacks (owlFlight.js),
// with its effects (owlEffects.js). Its eyes follow the cat; its body lives between its moves.
import { OWL_FACES, OWL_MOVES, owlMotion, owlPose, stepOwlMotion } from '../systems/adventure/owlRig.js';
import { FLIGHT, OwlFlight, aimGuns, facingParts, rollParts } from '../systems/adventure/owlFlight.js';
import { OwlEffects } from '../systems/adventure/owlEffects.js';
import { OwlSounds } from '../systems/adventure/owlSounds.js';
import { AdventureVoices } from '../systems/adventure/AdventureVoices.js';
import { SOUNDS } from '../data/sounds.js';
import { playLayers } from '../audio/synth.js';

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
// Free flight (systems/adventure/owlFlight.js): its perch (where its body's middle sits on it, px on
// the screen), and the branch drawn under its feet.
const PERCH = { x: 1050, y: 300 };
// A tree behind the cat, for its rams to crash into: where its trunk stands (px) and its picture.
const TREE = { x: 90, picture: `${AUTUMN}/tree-2.png`, height: 330 };
const BRANCH = { picture: '/assets/adventure/autumn/giant/branch.png', width: 300 };

const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(src)); img.src = src; });
const bar = (id) => document.getElementById(id);
const canvas = bar('view'), ctx = canvas.getContext('2d');
const owl = await (await fetch(`${OWL}/owl.json`)).json();
const pictures = Object.fromEntries(await Promise.all(Object.keys(owl.parts).map(async (k) => [k, await load(`${OWL}/${k}.png`)])));
const [sky, middle, groundTop, soil] = await Promise.all(['layer-sky', 'layer-middle', 'ground-top', 'soil'].map((n) => load(`${AUTUMN}/${n}.png`)));
const cat = await Promise.all(CAT.frames.map(load));
const branch = await load(BRANCH.picture);
const tree = await load(TREE.picture);
const fxList = await (await fetch(`${OWL}/fx/fx.json`)).json();
const fxPictures = Object.fromEntries(await Promise.all(Object.keys(fxList.parts).map(async (k) => [k, await load(`${OWL}/fx/${k}.png`)])));
// Its effects of one layer ('back': behind it, 'front': in front), each about its middle.
const drawEffects = (list, layer) => {
  for (const e of list) {
    if (e.layer !== layer) continue;
    const img = fxPictures[e.key];
    ctx.save();
    ctx.globalAlpha = e.alpha;
    if (e.add) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(e.x, e.y); ctx.rotate(e.rotation); ctx.scale(e.scaleX, e.scaleY);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
};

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
// Its flight: in the chase (no mistakes) or its fight (its weak moments); made again on a change.
// level: as in a level's chase (mostly in the background, its acts, attacking now and then).
const newFlight = (fight, level = false) => new OwlFlight({ view: { w: W, h: H }, branch: level ? null : PERCH, ground: GROUND_Y, trees: [TREE.x], mistakes: fight, chase: level, start: level ? { x: -200, y: 170 } : null });
let flight = newFlight(false), flown = 'chase';
let effects = new OwlEffects();
// The cat getting hit: his box (px from his feet's middle: half his width, his height), how big the
// owl's body is that hurts (px across its middle, at its pictures' size), and how long he blinks
// after a hit (seconds: he can't be hit again meanwhile).
const CAT_BOX = { half: 32, high: 80 }, OWL_BODY = 190, BLINK_S = 1.2;
let blink = 0, catHits = 0;
// Its sounds (as in the game: effects built by the game's synth, its voice recorded), once Sound is
// ticked (the browser allows sound only after a click).
let audio = null;
const sounds = new OwlSounds();
const voices = new AdventureVoices(() => audio);
bar('sound').onchange = (e) => {
  if (e.target.checked && !audio) {
    const ctx = new AudioContext(), bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    audio = { ctx, bus };
    voices.load('owl');
  }
};
const playCues = (cues) => {
  if (!audio || !bar('sound').checked) return;
  for (const cue of cues) {
    if (cue.voice) voices.play('owl', cue.voice, { volume: cue.volume });
    else playLayers(audio.ctx, audio.bus, audio.ctx.currentTime, SOUNDS[cue.sfx].map((layer) => ({ ...layer, gain: layer.gain * cue.volume })));
  }
};
let fx = [];
// How far under its body's middle its feet are, perched (its own px): where the branch goes.
const feetBelow = Math.max(...owlPose(owl.parts, OWL_MOVES.perch.pose(0)).filter((p) => /^(leg|grab)/.test(p.key))
  .map((p) => p.y + (owl.parts[p.key].h - p.pivot.y) * p.scaleY * 0.85));
let lastDt = 0;
// Hitting it: counts only while it's open (stuck or dizzy).
bar('hit').onclick = () => { bar('hit').textContent = flight.hit() ? `Hit! (${flight.hits})` : 'Hit it (missed: it isn\'t weak now)'; };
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
  let mode = bar('mode').value;
  if (['chase', 'fight', 'level'].includes(mode) && mode !== flown) { flight = newFlight(mode === 'fight', mode === 'level'); effects = new OwlEffects(); flown = mode; }
  if (mode === 'fight' || mode === 'level') mode = 'free';
  if (mode === 'chase') mode = 'free';
  blink = Math.max(0, blink - lastDt);
  // The sky and the far trees, filling the view; the ground's grassy top and its earth.
  // The screen shakes with its crashes.
  ctx.save();
  ctx.translate(effects.offset.x, effects.offset.y);
  ctx.drawImage(sky, 0, 0, W, H);
  ctx.drawImage(middle, 0, H - middle.height * (W / middle.width), W, middle.height * (W / middle.width));
  for (let x = 0; x < W; x += TILE) {
    ctx.drawImage(groundTop, x, GROUND_Y, TILE, TILE);
    for (let y = GROUND_Y + TILE; y < H; y += TILE) ctx.drawImage(soil, x, y, TILE, TILE);
  }
  const c = cat[catFrame];
  ctx.globalAlpha = blink > 0 && Math.floor(blink * 12) % 2 ? 0.35 : 1; // blinking after a hit
  ctx.drawImage(c, CAT_X - (c.width * CAT.scale) / 2, GROUND_Y - catFeet * CAT.scale, c.width * CAT.scale, c.height * CAT.scale);
  ctx.globalAlpha = 1;
  // The owl: free (flying through its behaviours by itself), across the screen, or on the spot.
  let ox = HOVER.x, oy = HOVER.y, drawSize = size, facing = 1, shown = 1, wide = 1, tall = 1, bodyBlend = 0, burst = false, roll = 0, pose;
  if (mode === 'free') {
    // The tree behind the cat, its trunk at TREE.x.
    const th = TREE.height, tw = tree.width * (th / tree.height);
    ctx.drawImage(tree, TREE.x - tw / 2, GROUND_Y - th + 6, tw, th);
    // Its branch, its feet on it when it perches.
    const bw = BRANCH.width, bh = branch.height * (bw / branch.width);
    ctx.drawImage(branch, PERCH.x - bw * 0.45, PERCH.y + feetBelow * size - bh * 0.3, bw, bh);
    const f = flight.update(lastDt, { catX: CAT_X, catY: GROUND_Y - (catFeet * CAT.scale) / 2 });
    // Does it hurt the cat? Its body while it's harmful, or a flying feather, in his box (unless he
    // dodges everything, or is still blinking from a hit).
    if (bar('cat').value === 'hit' && blink === 0) {
      const inCat = (x, y, pad = 0) => Math.abs(x - CAT_X) < CAT_BOX.half + pad && y > GROUND_Y - CAT_BOX.high - pad && y < GROUND_Y + pad;
      const shot = f.shots.findIndex((s) => s.harmful && inCat(s.x, s.y, 10));
      const body = f.harmful && inCat(f.x, f.y, (OWL_BODY / 2) * size * f.size);
      if (shot >= 0 || body) {
        if (shot >= 0) flight.takeShot(shot);
        flight.scored();
        blink = BLINK_S;
        catHits++;
      }
    }
    effects.update(lastDt, f, { ground: GROUND_Y, scale: size });
    playCues(sounds.update(lastDt, f));
    fx = effects.list();
    drawEffects(fx, 'back');
    // Its feathers in flight, point first (fading once stuck in the ground).
    for (const shot of f.shots) {
      const pic = owl.parts[shot.key], img = tint(shot.key, 1);
      ctx.save(); ctx.globalAlpha = shot.alpha; ctx.translate(shot.x, shot.y); ctx.rotate(shot.rotation); ctx.scale(size * shot.scale, size * shot.scale);
      ctx.drawImage(img, -pic.w / 2, -pic.h / 2); ctx.restore();
    }
    ({ x: ox, y: oy, facing, shown, wide, tall, bodyBlend, burst, roll } = f);
    drawSize = size * f.size;
    const m = OWL_MOVES[f.move];
    pose = { ...aimGuns(m.pose(f.moveS % m.loop), f), faceTurn: f.faceTurn };
    bar('status').textContent = `${f.state}: ${f.move}${f.harmful ? ' (harmful)' : ''}${f.open ? ' (weak: hit it!)' : ''} · it hit the cat ${catHits} times`;
  } else {
    if (mode === 'across') {
      const k = (acrossT % ACROSS.seconds) / ACROSS.seconds;
      ox = -300 + (W + 600) * k;
      oy = HOVER.y + Math.sin((acrossT / ACROSS.waveS) * Math.PI * 2) * ACROSS.wave;
    }
    pose = OWL_MOVES[move].pose(t % OWL_MOVES[move].loop);
    bar('status').textContent = `${move}: ${(t % OWL_MOVES[move].loop).toFixed(2)} s`;
    fx = [];
  }
  if (face) pose.face = face;
  // It looks at the cat (his middle), in its own px (mirrored when it faces left).
  const way = shown < 0 ? -1 : 1;
  const catMid = { x: CAT_X, y: GROUND_Y - (catFeet * CAT.scale) / 2 };
  const lookAt = { x: ((catMid.x - ox) / drawSize) * way, y: (catMid.y - oy) / drawSize };
  const life = stepOwlMotion(motion, { bob: pose.bob, x: (ox / drawSize) * way, y: oy / drawSize, headAngle: pose.head?.angle ?? 0, lookAt, head: pose.head, burst: pose.burst || burst, way }, lastDt);
  // Far away (small), it's a little misty: paler and see-through.
  // Solid however far away it is (the owner's wish: never see-through or washed out).
  for (const p of rollParts(facingParts(owlPose(owl.parts, pose, undefined, t, lookAt, life), facing, wide, tall, bodyBlend), roll)) {
    ctx.save();
    ctx.globalAlpha = p.alpha ?? 1;
    ctx.translate(ox + p.x * drawSize, oy + p.y * drawSize);
    ctx.rotate(p.rotation);
    ctx.scale(drawSize * p.scaleX, drawSize * p.scaleY);
    ctx.drawImage(tint(p.key, p.shade), -p.pivot.x, -p.pivot.y);
    ctx.restore();
  }
  ctx.filter = 'none';
  drawEffects(fx, 'front');
  ctx.restore();
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
