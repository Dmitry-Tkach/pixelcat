// A page to hear the tower's tune two ways (tower-music-preview.html, only in development): the
// owner's recording, and the game's synth playing what tools/adventure-music-transcribe.mjs heard in
// it (data/adventure/towerTrapSynth.js). Each part of the synth's copy can be turned off, to hear
// what it found for each.
import { compileTrack } from '../audio/notes.js';
import { MusicSequencer } from '../audio/MusicSequencer.js';
import { ADVENTURE_RECORDINGS } from '../data/adventure/recordings.js';
import { TRANSCRIBED } from '../data/adventure/towerTrapSynth.js';

const VOLUME = 0.55; // as the game's music
const el = (id) => document.getElementById(id);
const track = compileTrack(TRANSCRIBED);
const stepsPerBar = 16;
const duration = track.parts[0].steps.length * stepsPerBar * TRANSCRIBED.stepSeconds;

let ctx = null, gain = null, sequencer = null;
const audio = new Audio(ADVENTURE_RECORDINGS['tower-trap'].file);
let playing = null, startedAt = 0, from = 0; // what's playing, and from where (s)

for (let s = 0; s < duration; s += 15) {
  const option = document.createElement('option');
  option.value = s;
  option.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  el('from').append(option);
}
el('from').onchange = () => { from = +el('from').value; if (playing) play(playing); };

// The synth's parts, each on or off.
const muted = new Set();
for (const part of track.parts) {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = true;
  box.onchange = () => { if (box.checked) muted.delete(part.instrument); else muted.add(part.instrument); if (playing === 'synth') play('synth'); };
  label.append(box, ` ${part.instrument}`);
  el('parts').append(label);
}

function where() {
  if (!playing) return from;
  return playing === 'yours' ? audio.currentTime : from + (ctx.currentTime - startedAt);
}

function stop() {
  from = where();
  audio.pause();
  sequencer?.halt();
  playing = null;
  for (const id of ['yours', 'synth']) el(id).classList.remove('on');
}

function play(which) {
  const at = playing ? where() : from;
  stop();
  from = at;
  ctx ??= new AudioContext();
  ctx.resume();
  if (which === 'yours') {
    audio.currentTime = from;
    audio.play();
  } else {
    gain ??= (() => { const g = ctx.createGain(); g.gain.value = VOLUME; g.connect(ctx.destination); return g; })();
    sequencer = new MusicSequencer(ctx, { music: gain });
    const parts = track.parts.filter((p) => !muted.has(p.instrument));
    sequencer.load({ ...track, parts }, 15 / TRANSCRIBED.stepSeconds); // one step a tick
    const step = Math.max(0, Math.round((from - TRANSCRIBED.start) / TRANSCRIBED.stepSeconds));
    sequencer.bar = Math.floor(step / stepsPerBar);
    sequencer.step = step % stepsPerBar;
    sequencer.run();
    startedAt = ctx.currentTime;
  }
  playing = which;
  el(which).classList.add('on');
}

el('yours').onclick = () => play('yours');
el('synth').onclick = () => play('synth');
el('stop').onclick = stop;
setInterval(() => {
  const t = where();
  el('time').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
}, 250);
