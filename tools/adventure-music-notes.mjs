// Writes the notes of one of the owner's recorded tunes down, with Spotify's Basic Pitch (a free
// note-hearing AI, Apache 2.0, run on this Mac only), for the game to play them with Tone.js
// (audio/adventureToneCopy.js): the owner's wish, 2026-12-24, to recreate the tower's tune. Each note
// keeps its own start, length, pitch and loudness, so the copy follows the recording's real timing.
// The drums (Basic Pitch hears only notes) come from tools/adventure-music-transcribe.mjs's copy.
// Slow: about 1.5 s of work for each second of music on the owner's Mac.
// Run: node tools/adventure-music-notes.mjs <the owner's file> <out .js> [seconds, from the start]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as tf from '@tensorflow/tfjs';
import { BasicPitch, addPitchBendsToNoteEvents, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import { readWav } from './wavFile.mjs';

const [file, outFile, seconds] = process.argv.slice(2);
if (!file || !outFile) { console.log('node tools/adventure-music-notes.mjs <file> <out .js> [seconds]'); process.exit(1); }
const RATE = 22050; // what Basic Pitch listens at
// How sure Basic Pitch must be: of a note's start, of it going on, and its shortest length (frames
// of 11.6 ms). Higher hears fewer, surer notes.
const HEARING = { onset: 0.5, frame: 0.3, shortest: 11 };
const MODEL = 'node_modules/@spotify/basic-pitch/model/';

const work = mkdtempSync(join(tmpdir(), 'notes-'));
let data;
try {
  execFileSync('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', file, join(work, 'm.wav')]);
  const { samples } = readWav(readFileSync(join(work, 'm.wav')));
  const length = seconds ? Math.min(samples.length, Math.round(+seconds * RATE)) : samples.length;
  data = Float32Array.from(samples.subarray(0, length), (v) => v / 32768);
} finally { rmSync(work, { recursive: true, force: true }); }

// The model, read from disk (tfjs fetches by default, which Node can't do with files).
const json = JSON.parse(readFileSync(MODEL + 'model.json'));
const weights = Buffer.concat(json.weightsManifest.flatMap((g) => g.paths.map((p) => readFileSync(MODEL + p))));
const model = await tf.loadGraphModel({
  load: async () => ({
    modelTopology: json.modelTopology,
    format: json.format,
    weightSpecs: json.weightsManifest.flatMap((g) => g.weights),
    weightData: weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength),
  }),
});

const audio = { sampleRate: RATE, numberOfChannels: 1, length: data.length, duration: data.length / RATE, getChannelData: () => data };
const frames = [], onsets = [], contours = [];
const started = Date.now();
let shown = 0;
await new BasicPitch(Promise.resolve(model)).evaluateModel(audio, (f, o, c) => { frames.push(...f); onsets.push(...o); contours.push(...c); }, (p) => {
  if (p - shown >= 0.1) { shown = p; console.log(`  ${Math.round(p * 100)}%`); }
});
const notes = noteFramesToTime(addPitchBendsToNoteEvents(contours, outputToNotesPoly(frames, onsets, HEARING.onset, HEARING.frame, HEARING.shortest)))
  .map((n) => [+n.startTimeSeconds.toFixed(3), +n.durationSeconds.toFixed(3), n.pitchMidi, +n.amplitude.toFixed(2)])
  .sort((a, b) => a[0] - b[0]);
console.log(`${notes.length} notes in ${(data.length / RATE).toFixed(0)} s, heard in ${((Date.now() - started) / 1000).toFixed(0)} s`);

writeFileSync(outFile, `// Written by tools/adventure-music-notes.mjs (Spotify's Basic Pitch) from ${file.split('/').pop()}: every note
// it heard in the first ${(data.length / RATE).toFixed(0)} s, as [start (s), length (s), pitch (MIDI: 60 is middle C), loudness (0 to 1)].
export const HEARD_NOTES = [
${notes.map((n) => ` [${n.join(', ')}],`).join('\n')}
];
`);
console.log(`written to ${outFile}`);
