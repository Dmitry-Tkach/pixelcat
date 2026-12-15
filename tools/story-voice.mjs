// Prepares the owner's recorded voice for the story: copies each recording into the game
// (public/assets/adventure/story/voice/<name>.mp3) and finds where its speech and pauses are
// (systems/adventure/storyVoice.js findParts), saved in src/data/adventure/storyVoices.js, so the
// book's pages last as long as their voice and the words change at its pauses.
//
//   node tools/story-voice.mjs
//
// It reads the mp3 files through macOS's own afconvert (to plain WAV in a temp folder), so it runs
// on a Mac. Run it again whenever a recording changes.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICE_STEP, findParts } from '../src/systems/adventure/storyVoice.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public/assets/adventure/story/voice');
const DATA = join(ROOT, 'src/data/adventure/storyVoices.js');

// The owner's recordings, by the name the story knows each by: the book's pages (1.mp3 to 14.mp3,
// in images/story/legend/mp3), and the wizard's news after it (15.mp3).
const LEGEND = 'images/story/legend/mp3';
const RECORDINGS = {
  ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`page-${i + 1}`, `${LEGEND}/${i + 1}.mp3`])),
  news: `${LEGEND}/15.mp3`,
};

/** A WAV file's samples (16-bit, first channel) and their rate. */
function readWav(file) {
  const b = readFileSync(file);
  let at = 12;
  let rate = 0;
  let channels = 1;
  while (at < b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      channels = b.readUInt16LE(at + 10);
      rate = b.readUInt32LE(at + 12);
    }
    if (id === 'data') {
      const count = Math.floor(size / 2 / channels);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) samples[i] = b.readInt16LE(at + 8 + i * 2 * channels) / 32768;
      return { samples, rate };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${file}: no sound in it`);
}

/** How loud each VOICE_STEP of the samples is (root mean square). */
function levelsOf({ samples, rate }) {
  const step = Math.round(rate * VOICE_STEP);
  const levels = [];
  for (let i = 0; i + step <= samples.length; i += step) {
    let sum = 0;
    for (let j = i; j < i + step; j++) sum += samples[j] * samples[j];
    levels.push(Math.sqrt(sum / step));
  }
  return levels;
}

mkdirSync(OUT, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), 'story-voice-'));
const voices = {};
try {
  for (const [name, from] of Object.entries(RECORDINGS)) {
    const file = join(ROOT, from);
    if (!existsSync(file)) {
      console.log(`${name}: not recorded yet (${from})`);
      continue;
    }
    const wav = join(temp, `${name}.wav`);
    execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16', file, wav]);
    const sound = readWav(wav);
    const seconds = Math.round((sound.samples.length / sound.rate) * 1000) / 1000;
    const parts = findParts(levelsOf(sound));
    voices[name] = { seconds, parts };
    copyFileSync(file, join(OUT, `${name}.mp3`));
    console.log(`${name}: ${seconds} s, ${parts.length} pieces of speech`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

const lines = Object.entries(voices).map(([name, { seconds, parts }]) => (
  `  '${name}': { seconds: ${seconds}, parts: ${JSON.stringify(parts).replaceAll(',', ', ')} },`
));
writeFileSync(DATA, `// Made by tools/story-voice.mjs from the owner's recordings: don't change it by hand, run the
// tool again. Each recording's length (seconds) and its pieces of speech ([start, end], seconds),
// with pauses between them (systems/adventure/storyVoice.js). The recordings are in
// STORY_VOICE_PATH/<name>.mp3.

export const STORY_VOICE_PATH = 'assets/adventure/story/voice';

export const STORY_VOICES = {
${lines.join('\n')}
};
`);
console.log(`saved ${Object.keys(voices).length} recordings' timing in src/data/adventure/storyVoices.js`);
