// Finds where one of the owner's tunes can loop (data/adventure/recordings.js `loop`): its opening
// played once, then a part over and over. Prints the best few: a start and an end where the music
// after each sounds alike (the same notes, by its pitch classes, over 10 s) at the same loudness,
// the end then nudged so the beats line up over the crossfade (by the drum hits). Listen, and pick one.
// Run: node tools/adventure-music-loop.mjs <the owner's file> [shortest loop, s] [latest end, s]
//   [earliest start, s] [compared, s]: for a short tune, start earlier and compare less (say 2 and 4).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readWav } from './wavFile.mjs';

const [file, shortest = 60, latest = 170, earliest = 20, compared = 10] = process.argv.slice(2).map((v, i) => (i ? Number(v) : v));
if (!file) { console.log('node tools/adventure-music-loop.mjs <file> [shortest loop, s] [latest end, s] [earliest start, s] [compared, s]'); process.exit(1); }
// WINDOW_S: how much music after the start and the end is compared; STARTS: where a loop may start (s).
const RATE = 44100, N = 4096, HOP = 1024, WINDOW_S = compared, STARTS = [earliest, earliest + 70];

const work = mkdtempSync(join(tmpdir(), 'music-loop-'));
let x;
try {
  execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, join(work, 'm.wav')]);
  x = Float32Array.from(readWav(readFileSync(join(work, 'm.wav'))).samples, (v) => v / 32768);
} finally { rmSync(work, { recursive: true, force: true }); }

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
// Each frame: its notes (12 pitch classes, normalised), its loudness, its drum hits (energy rising).
const frames = Math.floor((x.length - N) / HOP), fps = RATE / HOP;
const hann = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
const notes = [], loud = [], hits = [];
let prev = null;
for (let f = 0; f < frames; f++) {
  const re = new Float32Array(N), im = new Float32Array(N);
  let e = 0;
  for (let i = 0; i < N; i++) { const v = x[f * HOP + i]; re[i] = v * hann[i]; e += v * v; }
  loud.push(Math.sqrt(e / N));
  fft(re, im);
  const c = new Float32Array(12), mag = new Float32Array(N / 2);
  for (let k = 1; k < N / 2; k++) {
    mag[k] = Math.hypot(re[k], im[k]);
    const hz = k * RATE / N;
    if (hz >= 60 && hz <= 5000) c[(((Math.round(12 * Math.log2(hz / 440))) % 12) + 12) % 12] += mag[k];
  }
  let rise = 0;
  if (prev) for (let k = 1; k < N / 2; k++) rise += Math.max(0, Math.log1p(mag[k]) - Math.log1p(prev[k]));
  hits.push(rise);
  prev = mag;
  const norm = Math.hypot(...c) || 1;
  notes.push(c.map((v) => v / norm));
}
const W = Math.round(WINDOW_S * fps);
const alike = (a, b) => { let s = 0; for (let i = 0; i < W; i++) for (let k = 0; k < 12; k++) s += notes[a + i][k] * notes[b + i][k]; return s / W; };
const loudness = (a) => { let s = 0; for (let i = 0; i < W; i++) s += loud[a + i]; return s / W; };
const pairs = [];
const step = Math.round(fps / 4);
for (let a = Math.round(STARTS[0] * fps); a <= Math.round(STARTS[1] * fps); a += step) {
  for (let b = a + Math.round(shortest * fps); b <= Math.min(frames - W - 1, Math.round(latest * fps)); b += step) {
    pairs.push([a, b, alike(a, b) - 2 * Math.abs(loudness(a) - loudness(b))]);
  }
}
pairs.sort((p, q) => q[2] - p[2]);
const best = [];
for (const p of pairs) { if (best.every(([a, b]) => Math.abs(a - p[0]) > 4 * fps || Math.abs(b - p[1]) > 4 * fps)) best.push(p); if (best.length >= 5) break; }
// The end nudged (up to `reach` s) so the drum hits line up over the crossfade, where both play:
// the `fadeS` before the end against the `fadeS` before the start, by a drum-hit curve of 1 ms steps
// (energy rising, past its own recent level).
const MS = Math.round(RATE / 1000), steps = Math.floor(x.length / MS);
const drum = new Float32Array(steps);
{
  let before = 0, level = 0;
  for (let f = 0; f < steps; f++) {
    let e = 0;
    for (let i = 0; i < MS; i++) { const v = x[f * MS + i], h = v - before; before = v; e += h * h; }
    level = 0.9 * level + 0.1 * e;
    drum[f] = Math.max(0, e - level);
  }
}
const nudge = (startS, endS, { fadeS = 3, reach = 0.5 } = {}) => {
  const s = Math.round(startS * 1000), len = Math.round(fadeS * 1000);
  let top = { r: -Infinity, end: endS };
  for (let e = Math.round((endS - reach) * 1000); e <= Math.round((endS + reach) * 1000); e++) {
    let r = 0, ea = 0, eb = 0;
    for (let i = 0; i < len; i++) { const u = drum[s - len + i], v = drum[e - len + i]; r += u * v; ea += u * u; eb += v * v; }
    r /= Math.sqrt(ea * eb) || 1;
    if (r > top.r) top = { r, end: e / 1000 };
  }
  return top;
};
for (const [a, b, score] of best) {
  const start = a / fps, { end, r } = nudge(start, b / fps);
  console.log(`loop: { start: ${start.toFixed(2)}, end: ${end.toFixed(3)}, fade: 1.6 }  (${(end - start).toFixed(1)} s over and over; notes alike ${score.toFixed(3)}, beats over the fade ${r.toFixed(2)})`);
}
