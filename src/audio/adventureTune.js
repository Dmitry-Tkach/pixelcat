// One of the adventure's recorded tunes (data/adventure/recordings.js) playing: its opening once,
// then its loop over and over, with no gap, as game music is (a decoded sound, looped by the browser
// to the sample; an audio element can't loop part of a file, and leaves a gap at its end). Paused,
// it remembers where it was. AudioManager plays it through the music's own volume (a tune), or the
// sounds' (a sound that goes on: the water pouring in). A tune made to end (`once`: a story's) plays
// once, through to its end, and stops there.

// Each tune's file, fetched once (it's needed whole to be looped), and decoded once.
const files = new Map();
const decoded = new Map();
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
    if (!decoded.has(url)) decoded.set(url, fetchTune(url).then((bytes) => ctx.decodeAudioData(bytes.slice(0))));
    decoded.get(url).then((buffer) => {
      this.buffer = buffer;
      if (this.state === 'waiting') this.play();
    }).catch(() => { files.delete(url); decoded.delete(url); }); // no tune: silence, and another try next time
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
  }

  halt() {
    this.source.onended = null;
    this.source.stop();
    this.source.disconnect();
    this.source = null;
  }
}
