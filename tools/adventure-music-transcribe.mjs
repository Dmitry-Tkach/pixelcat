// Writes one of the owner's recorded tunes down as the game's own music (audio/notes.js notation,
// played by audio/synth.js), by listening to it: an experiment (the owner's wish, 2026-12-24), to
// hear how close the game's synth can come. It finds the tune's pulse (its ticks, and how they group
// into beats), then, tick by tick: the drums (energy rising, low for the kick, middle for the snare,
// high for the hat), the bass (the strongest low note, a beat at a time), the chords (by the notes
// sounding, matched to major and minor triads, steadied over a bar) and the melody (the strongest
// higher note, with its overtones, where a new note starts). A rough copy: with no AI to pull the
// instruments apart, what's loud wins. One step of the game's grid is one tick of the tune.
// Run: node tools/adventure-music-transcribe.mjs <the owner's file> <out .js> [seconds, from the start]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readWav } from './wavFile.mjs';

const [file, outFile, seconds] = process.argv.slice(2);
if (!file || !outFile) { console.log('node tools/adventure-music-transcribe.mjs <file> <out .js> [seconds]'); process.exit(1); }
const RATE = 44100;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// What it listens for (Hz, and how much over its usual a hit must rise).
const BANDS = { kick: [40, 120, 2.2], snare: [1500, 5000, 2.0], hat: [7000, 14000, 2.0] };
const BASS = { low: 28, high: 52, window: 16384, octave: 36 }; // E1 to E3, written in one octave from `octave` (C2): its overtones fool the ear by octaves
const LEAD = { low: 62, high: 88, window: 8192, sure: 2.5 }; // D4 to E6 (under it, the accompaniment); `sure`: how many times the notes' usual strength it must be
const CHORD = { low: 110, high: 1200, steady: 2 }; // beats each side it's steadied over

// ----- The sound -----
const work = mkdtempSync(join(tmpdir(), 'transcribe-'));
let x;
try {
  execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, join(work, 'm.wav')]);
  x = Float32Array.from(readWav(readFileSync(join(work, 'm.wav'))).samples, (v) => v / 32768);
} finally { rmSync(work, { recursive: true, force: true }); }
const length = seconds ? Math.min(x.length, Math.round(+seconds * RATE)) : x.length;

function fft(re, im) {
  const m = re.length;
  for (let i = 1, j = 0; i < m; i++) { let bit = m >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= m; len <<= 1) {
    const a = -2 * Math.PI / len;
    for (let i = 0; i < m; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k), h = i + k + len / 2;
      const vr = re[h] * c - im[h] * s, vi = re[h] * s + im[h] * c;
      re[h] = re[i + k] - vr; im[h] = im[i + k] - vi; re[i + k] += vr; im[i + k] += vi;
    }
  }
}
const hanns = new Map();
// The spectrum's strengths around `centre` (s), `size` samples long.
function spectrum(centre, size) {
  if (!hanns.has(size)) hanns.set(size, Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size)));
  const w = hanns.get(size), re = new Float32Array(size), im = new Float32Array(size);
  const from = Math.round(centre * RATE) - size / 2;
  for (let i = 0; i < size; i++) { const k = from + i; re[i] = k >= 0 && k < x.length ? x[k] * w[i] : 0; }
  fft(re, im);
  const mag = new Float32Array(size / 2);
  for (let k = 0; k < size / 2; k++) mag[k] = Math.hypot(re[k], im[k]);
  return mag;
}
const at = (mag, size, f) => { const b = f * size / RATE, k = Math.round(b); return Math.max(mag[k - 1] ?? 0, mag[k] ?? 0, mag[k + 1] ?? 0); };
const bandEnergy = (mag, size, [lo, hi]) => { let e = 0; for (let k = Math.ceil(lo * size / RATE); k <= hi * size / RATE; k++) e += mag[k] * mag[k]; return e; };

// ----- The pulse: ticks, grouped into beats -----
const HOP = 441; // 100 a second
const frames = Math.floor(length / HOP);
const hits = new Float32Array(frames);
{
  let before = 0, level = 0;
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = 0; i < HOP; i++) { const v = x[f * HOP + i], h = v - before; before = v; e += h * h; }
    level = 0.85 * level + 0.15 * e;
    hits[f] = Math.max(0, e - level);
  }
}
const comb = (period, phase) => { let v = 0; for (let t = phase; t < frames - 1; t += period) v += hits[Math.round(t)]; return v; };
let pulse = { v: -1 };
for (let ms = 100; ms <= 260; ms += 0.05) { // a tick 100 to 260 ms
  const period = ms / 10;
  for (let ph = 0; ph < period; ph += 0.5) { const v = comb(period, ph) * Math.sqrt(period); if (v > pulse.v) pulse = { v, period, ph }; }
}
const tick = pulse.period / 100;
// How ticks group: the beat is the grouping whose hits come back strongest.
const likeness = (k) => { let r = 0; const lag = k * pulse.period; for (let i = 0; i + lag + 1 < frames; i++) r += hits[i] * hits[Math.round(i + lag)]; return r; };
const group = likeness(3) > likeness(4) ? 3 : 4;
// The beats' phase: of the `group` ticks, the one the strongest hits land on.
let beatPhase = 0, strongest = -1;
for (let g = 0; g < group; g++) { const v = comb(pulse.period * group, pulse.ph + g * pulse.period); if (v > strongest) { strongest = v; beatPhase = g; } }
const start = ((pulse.ph + beatPhase * pulse.period) / 100) % (tick * group); // the first beat's time (s)
const ticks = Math.floor((length / RATE - start) / tick);
const bpm = 60 / (tick * group);
console.log(`tick ${(tick * 1000).toFixed(2)} ms, ${group} to a beat: ${bpm.toFixed(2)} bpm; first beat at ${start.toFixed(3)} s; ${ticks} ticks`);

// ----- Drums: per tick, energy rising past its usual -----
const drums = {};
{
  const size = 2048, energy = {};
  for (const name of Object.keys(BANDS)) energy[name] = new Float32Array(ticks);
  for (let k = 0; k < ticks; k++) {
    const mag = spectrum(start + k * tick + 0.02, size);
    for (const [name, band] of Object.entries(BANDS)) energy[name][k] = bandEnergy(mag, size, band);
  }
  for (const [name, [, , rise]] of Object.entries(BANDS)) {
    const e = energy[name], out = new Array(ticks).fill(false);
    for (let k = 1; k < ticks; k++) {
      const around = Array.from(e.subarray(Math.max(0, k - 24), k + 24)).sort((a, b) => a - b);
      const usual = around[Math.floor(around.length / 2)] || 1e-9;
      out[k] = e[k] > usual * rise && e[k] > e[k - 1] * 1.3;
    }
    drums[name] = out;
  }
}

// ----- Bass and chords: a beat at a time -----
const beats = Math.floor(ticks / group);
const bass = [], chroma = [];
for (let b = 0; b < beats; b++) {
  const centre = start + (b + 0.5) * group * tick;
  const big = spectrum(centre, BASS.window);
  let best = { v: 0, midi: null };
  for (let midi = BASS.low; midi <= BASS.high; midi++) {
    const v = at(big, BASS.window, hz(midi)) + 0.5 * at(big, BASS.window, hz(midi) * 2) + 0.25 * at(big, BASS.window, hz(midi) * 3);
    if (v > best.v) best = { v, midi };
  }
  bass.push(best.midi === null ? null : BASS.octave + (best.midi % 12));
  const mag = spectrum(centre, 8192), c = new Float32Array(12);
  for (let k = Math.ceil(CHORD.low * 8192 / RATE); k < CHORD.high * 8192 / RATE; k++) {
    const f = k * RATE / 8192;
    c[(((Math.round(12 * Math.log2(f / 440)) + 69) % 12) + 12) % 12] += mag[k] * mag[k];
  }
  chroma.push(c);
}
// Each beat's chord: the triad (major or minor, on any root) its notes, steadied over CHORD.steady
// beats each side, fit best.
const triads = [];
for (let root = 0; root < 12; root++) for (const [kind, third] of [['', 4], ['m', 3]]) triads.push({ root, kind, notes: [root, (root + third) % 12, (root + 7) % 12] });
const fit = (c, t) => { const total = c.reduce((a, b) => a + b, 0) || 1; return t.notes.reduce((s, n) => s + c[n], 0) / total; };
const chords = chroma.map((_, b) => {
  const around = chroma.slice(Math.max(0, b - CHORD.steady), b + CHORD.steady + 1);
  let best = { v: -1 };
  for (const t of triads) { const v = around.reduce((s, c) => s + fit(c, t), 0); if (v > best.v) best = { v, t }; }
  return best.t;
});
// A chord's notes, voiced round middle C (C4 = 60), from its root up.
const voiced = (t) => t.notes.map((n, i) => { let midi = 48 + n; if (i && midi <= 48 + t.notes[0]) midi += 12; return noteName(midi); }).join('+');

// ----- Melody: per tick, the strongest higher note, where it starts -----
const lead = new Array(ticks).fill(null);
{
  let last = null;
  for (let k = 0; k < ticks; k++) {
    const mag = spectrum(start + (k + 0.5) * tick, LEAD.window);
    let best = { v: 0, midi: null }, total = 0;
    for (let midi = LEAD.low; midi <= LEAD.high; midi++) {
      let v = 0;
      for (let h = 1; h <= 5; h++) v += 0.8 ** (h - 1) * at(mag, LEAD.window, hz(midi) * h);
      total += v;
      if (v > best.v) best = { v, midi };
    }
    const note = best.v > LEAD.sure * (total / (LEAD.high - LEAD.low + 1)) ? best.midi : null;
    if (note !== null && note !== last) lead[k] = noteName(note);
    last = note;
  }
}

// ----- Written down: one step a tick, in bars of 16 -----
const steps = (fn) => {
  const all = Array.from({ length: ticks }, (_, k) => fn(k) ?? '.');
  while (all.length % 16) all.push('.');
  const bars = [];
  for (let i = 0; i < all.length; i += 16) bars.push(all.slice(i, i + 16).join(' '));
  return bars;
};
const beatStart = (k) => k % group === 0;
const track = {
  stepSeconds: tick,
  start,
  instruments: {
    lead: [{ wave: 'square', duration: 0.24, gain: 0.1, cutoff: 2600 }, { wave: 'triangle', duration: 0.28, gain: 0.16 }],
    bass: [{ wave: 'sawtooth', duration: 0.34, gain: 0.2, cutoff: 520 }],
    pad: [{ wave: 'sawtooth', duration: group * tick * 0.95, gain: 0.045, cutoff: 1500, attack: 0.03 }],
    kick: [{ wave: 'sine', from: 150, to: 45, duration: 0.12, gain: 0.55 }],
    snare: [{ kind: 'noise', filter: 'highpass', cutoff: 1500, duration: 0.11, gain: 0.22 }],
    hat: [{ kind: 'noise', filter: 'highpass', cutoff: 7000, duration: 0.035, gain: 0.09 }],
  },
  parts: [
    { instrument: 'pad', bars: steps((k) => (beatStart(k) ? voiced(chords[Math.floor(k / group)] ?? chords.at(-1)) : null)) },
    { instrument: 'bass', bars: steps((k) => (beatStart(k) && bass[Math.floor(k / group)] != null ? noteName(bass[Math.floor(k / group)]) : null)) },
    { instrument: 'lead', bars: steps((k) => lead[k]) },
    { instrument: 'kick', bars: steps((k) => (drums.kick[k] ? 'x' : null)) },
    { instrument: 'snare', bars: steps((k) => (drums.snare[k] ? 'x' : null)) },
    { instrument: 'hat', bars: steps((k) => (drums.hat[k] ? 'x' : null)) },
  ],
};
const counts = Object.fromEntries(track.parts.map((p) => [p.instrument, p.bars.join(' ').split(' ').filter((t) => t !== '.').length]));
const keyChroma = chroma.reduce((s, c) => s.map((v, i) => v + c[i]), new Array(12).fill(0));
const used = {};
for (const c of chords) used[NAMES[c.root] + c.kind] = (used[NAMES[c.root] + c.kind] ?? 0) + 1;
console.log('notes written:', JSON.stringify(counts));
console.log('chords most heard:', Object.entries(used).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, n]) => `${c} ${n}`).join(', '));
console.log('strongest notes overall:', keyChroma.map((v, i) => [NAMES[i], v]).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([n]) => n).join(' '));
writeFileSync(outFile, `// Written by tools/adventure-music-transcribe.mjs from ${file.split('/').pop()}: the game's synth's copy of it
// (audio/notes.js notation, one step a tick of the tune: ${(tick * 1000).toFixed(2)} ms, ${group} ticks a beat, ${bpm.toFixed(2)} bpm).
// An experiment: a rough copy, by ear, with no AI to pull the instruments apart.
export const TRANSCRIBED = ${JSON.stringify(track, null, 1)};
`);
console.log(`written to ${outFile}`);
