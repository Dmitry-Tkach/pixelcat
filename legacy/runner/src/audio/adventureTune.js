// One of the adventure's recorded tunes (data/adventure/recordings.js) playing: its opening once,
// then its loop over and over, with no gap, as game music is (a decoded sound, looped by the browser
// to the sample; an audio element can't loop part of a file, and leaves a gap at its end). Paused,
// it remembers where it was. AudioManager plays it through the music's own volume (a tune), or the
// sounds' (a sound that goes on: the water pouring in). A tune made to end (`once`: a story's) plays
// once, through to its end, and stops there.

import { TuneCache } from './adventureTuneCache.js';

// Each tune's file, fetched once (it's needed whole to be looped, and it's small); decoded, it's big,
// so it's kept only while it's played, and a little after (adventureTuneCache.js).
const files = new Map();
let decoded = null; // the TuneCache, made with the first tune's audio context
const fetchTune = (url) => {
  if (!files.has(url)) files.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`)))));
  return files.get(url);
};

export class AdventureTune {
  /** Fetches a tune's file ahead (before the browser allows sound: it's decoded when it plays). */
  static preload(url) {
    fetchTune(url).catch(() => {});
  }

  // recording: { file, loop, once }; destination: the music's volume (a gain node).
  constructor(ctx, destination, recording) {
    this.ctx = ctx;
    this.destination = destination;
    this.loop = recording.loop;
    this.once = recording.once ?? false;
    this.offset = 0; // where it is (seconds into the file) when it's not playing
    this.state = 'waiting'; // 'waiting' (to be decoded), 'playing', 'paused', 'stopped'
    const url = recording.file;
    this.url = url;
    decoded ??= new TuneCache((file) => fetchTune(file).then((bytes) => ctx.decodeAudioData(bytes.slice(0))));
    decoded.use(url).then((buffer) => {
      if (this.released) return; // stopped before it was ready: not wanted now
      this.buffer = buffer;
      if (this.state === 'waiting') this.play();
    }).catch(() => { files.delete(url); decoded.forget(url); }); // no tune: silence, and another try next time
  }

  play() {
    if (!this.buffer) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.loop = !this.once;
    source.loopStart = this.loop?.start ?? 0;
    source.loopEnd = this.loop?.end ?? this.buffer.duration;
    // Played once, it's over at its end.
    source.onended = () => {
      if (this.source !== source) return;
      this.source = null;
      this.offset = this.buffer.duration;
      this.state = 'stopped';
    };
    source.connect(this.destination);
    source.start(0, this.offset);
    this.source = source;
    this.startedAt = this.ctx.currentTime - this.offset;
    this.state = 'playing';
  }

  // Where it is now: seconds into the file (its loop folded back; played once, no further than its end).
  position() {
    const t = this.ctx.currentTime - this.startedAt;
    if (this.once) return Math.min(t, this.buffer.duration);
    const start = this.loop?.start ?? 0, end = this.loop?.end ?? this.buffer.duration;
    return t < end ? t : start + ((t - start) % (end - start));
  }

  pause() {
    if (this.state === 'waiting') { this.state = 'paused'; return; }
    if (this.state !== 'playing') return;
    this.offset = this.position();
    this.halt();
    this.state = 'paused';
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'waiting';
    this.play();
  }

  stop() {
    if (this.state === 'playing') this.halt();
    this.state = 'stopped';
    // Done with it: the decoded tune may be let go (adventureTuneCache.js). Once only (a tune played
    // once is 'stopped' already at its end, and still holds it until this).
    if (this.released) return;
    this.released = true;
    this.buffer = null;
    decoded.release(this.url);
  }

  halt() {
    this.source.onended = null;
    this.source.stop();
    this.source.disconnect();
    this.source = null;
  }
}
