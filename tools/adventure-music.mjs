// Makes the copies of the adventure's recorded music and sounds the game plays (data/adventure/recordings.js):
// each owner's file cut at its loop's end, its last moments blended into what comes just before the
// loop's start (so the jump back is never heard), made louder if it asks (`boost`), and made into
// AAC at RECORDING_KBPS, in public/. A sound effect is trimmed of its quiet start and end (`trim`).
// The owner's file is only read. Uses macOS's own afconvert (to read the owner's file and to write
// the copy); elsewhere, or with nothing changed since the copy was made, the copy is kept as it is.
// Run: node tools/adventure-music.mjs (part of npm run assets).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADVENTURE_EFFECTS, ADVENTURE_RECORDINGS, ADVENTURE_SOUNDS, RECORDING_KBPS } from '../src/data/adventure/recordings.js';
import { readWav, wavBytes } from './wavFile.mjs';
import { looped, louder, trimmed } from './musicLoop.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RATE = 44100;
const hasAfconvert = (() => { try { execFileSync('which', ['afconvert'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const dataFile = join(ROOT, 'src', 'data', 'adventure', 'recordings.js');

for (const [name, { source, file, loop, boost, trim }] of Object.entries({ ...ADVENTURE_RECORDINGS, ...ADVENTURE_SOUNDS, ...ADVENTURE_EFFECTS })) {
  const from = join(ROOT, source), to = join(ROOT, 'public', file);
  if (!existsSync(from)) { console.log(`${name}: no ${source} yet`); continue; }
  const newest = Math.max(statSync(from).mtimeMs, statSync(dataFile).mtimeMs, statSync(fileURLToPath(import.meta.url)).mtimeMs);
  if (existsSync(to) && statSync(to).mtimeMs >= newest) { console.log(`${name}: up to date`); continue; }
  if (!hasAfconvert) { console.log(`${name}: afconvert (macOS) is needed to make ${file}: kept as it is`); continue; }
  mkdirSync(dirname(to), { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'adventure-music-'));
  let loudness;
  try {
    let input = from;
    if (loop || boost || trim) {
      execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, from, join(work, 'whole.wav')]);
      let { samples, channels } = readWav(readFileSync(join(work, 'whole.wav')));
      if (boost) samples = louder(samples, boost);
      if (loop) samples = looped(samples, channels, RATE, loop);
      if (trim) samples = trimmed(samples, channels, RATE, trim);
      writeFileSync(join(work, 'looped.wav'), wavBytes(samples, channels, RATE));
      input = join(work, 'looped.wav');
    }
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(RECORDING_KBPS * 1000), input, to]);
    // Its loudness (RMS, dB), for its `loudness` in recordings.js.
    execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, to, join(work, 'copy.wav')]);
    const { samples: copy } = readWav(readFileSync(join(work, 'copy.wav')));
    let sum = 0;
    for (const v of copy) sum += (v / 32768) ** 2;
    loudness = (10 * Math.log10(sum / copy.length)).toFixed(1);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`${name}: ${(statSync(from).size / 1e6).toFixed(1)} MB -> ${(statSync(to).size / 1e6).toFixed(1)} MB${loop ? `, looping ${loop.start} s to ${loop.end} s` : ''}${boost ? `, ${boost} dB louder` : ''}${trim ? ', trimmed' : ''}, loudness ${loudness} dB`);
}
