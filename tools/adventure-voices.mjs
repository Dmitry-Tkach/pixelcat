// Prepares the bosses' voices (data/adventure/voices.js) from the owner's recordings: each made mono,
// trimmed of quiet at its start and end (with a short fade, so it never clicks), brought to the same
// loudness as the others (never louder than its peak limit), and saved small (AAC, .m4a, by macOS's
// afconvert) into public/<VOICE_PATH>. The owner's files are only read, never changed.
// Run: node tools/adventure-voices.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICES, VOICE_LEVEL, VOICE_PATH, VOICE_SOURCE, voiceKey } from '../src/data/adventure/voices.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', VOICE_PATH);
const BITRATE = 96000; // bits a second: plenty for a voice
const dB = (level) => 10 ** (level / 20);

// A WAV file's samples, mixed to mono, as numbers from -1 to 1, and its rate. 16-bit, 24-bit or 32-bit
// float, PCM.
function readWav(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${file}: not a WAV file`);
  let at = 12, format = null, data = null;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') format = { code: b.readUInt16LE(at + 8), channels: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    if (id === 'data') data = b.subarray(at + 8, at + 8 + size);
    at += 8 + size + (size % 2);
  }
  if (!format || !data) throw new Error(`${file}: no format or no sound in it`);
  const { channels, bits, code } = format, step = bits / 8, frames = Math.floor(data.length / (step * channels));
  const sample = (i) => (code === 3 && bits === 32 ? data.readFloatLE(i)
    : bits === 16 ? data.readInt16LE(i) / 32768
      : bits === 24 ? data.readIntLE(i, 3) / 8388608
        : bits === 32 ? data.readInt32LE(i) / 2147483648 : NaN);
  const mono = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += sample((f * channels + c) * step);
    mono[f] = sum / channels;
  }
  return { samples: mono, rate: format.rate };
}

// Trimmed, faded and brought to the voices' loudness.
function prepare(samples, rate) {
  const { rmsDb, peakDb, quiet, fadeMs } = VOICE_LEVEL;
  const loud = (x) => Math.abs(x) > dB(quiet);
  let start = samples.findIndex(loud), end = samples.length - 1;
  while (end > start && !loud(samples[end])) end--;
  if (start < 0) throw new Error('silent');
  const fade = Math.round((fadeMs / 1000) * rate);
  start = Math.max(0, start - fade); end = Math.min(samples.length - 1, end + fade);
  const out = samples.slice(start, end + 1);
  const rms = Math.sqrt(out.reduce((sum, x) => sum + x * x, 0) / out.length);
  const peak = out.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  const gain = Math.min(dB(rmsDb) / rms, dB(peakDb) / peak);
  for (let i = 0; i < out.length; i++) {
    const edge = Math.min(1, i / fade, (out.length - 1 - i) / fade);
    out[i] *= gain * edge;
  }
  return { samples: out, gainDb: 20 * Math.log10(gain), seconds: out.length / rate };
}

function writeWav(file, samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  writeFileSync(file, b);
}

const work = mkdtempSync(join(tmpdir(), 'voices-'));
mkdirSync(OUT, { recursive: true });
try {
  for (const [boss, voices] of Object.entries(VOICES)) for (const [voice, takes] of Object.entries(voices)) takes.forEach((source, i) => {
    const key = voiceKey(boss, voice, i);
    const { samples, rate } = readWav(join(ROOT, VOICE_SOURCE, source));
    const ready = prepare(samples, rate);
    const wav = join(work, `${key}.wav`);
    writeWav(wav, ready.samples, rate);
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(BITRATE), wav, join(OUT, `${key}.m4a`)]);
    console.log(`${key}: ${ready.seconds.toFixed(2)} s, ${ready.gainDb >= 0 ? '+' : ''}${ready.gainDb.toFixed(1)} dB (from ${source})`);
  });
} finally {
  rmSync(work, { recursive: true, force: true });
}
