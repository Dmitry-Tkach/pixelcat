import { VOICES, VOICE_PATH, voiceKey } from '../../data/adventure/voices.js';

// Plays a boss's voice (data/adventure/voices.js): real recordings, prepared by
// tools/adventure-voices.mjs. It plays them through the game's own sound (the AudioManager's sound
// channel, so the sound setting turns them off too), loading a boss's takes the first time it's asked.
// Each time: one of its takes at random, a touch higher or lower (the Rayman trick: never quite the
// same twice), and one voice at a time (a boss has one beak: a new line cuts the last one short).

// How much each play's pitch may vary (a share, up or down), and how quickly a cut-off line fades (s).
const VARY = 0.05;
const CUT_S = 0.06;

export class AdventureVoices {
  // sound(): the audio context and the channel to play into ({ ctx, bus }), or none (no sound yet:
  // the browser allows it only after a click or key).
  constructor(sound) {
    this.sound = sound;
    this.buffers = new Map(); // key: its decoded sound, once loaded
    this.loading = new Set();
    this.speaking = null; // { source, gain }
  }

  // Loads a boss's voices, if it can and hasn't yet.
  load(boss) {
    const out = this.sound();
    if (!out) return;
    for (const [voice, takes] of Object.entries(VOICES[boss] ?? {})) takes.forEach((_, i) => {
      const key = voiceKey(boss, voice, i);
      if (this.buffers.has(key) || this.loading.has(key)) return;
      this.loading.add(key);
      fetch(`${VOICE_PATH}/${key}.m4a`).then((r) => r.arrayBuffer()).then((bytes) => out.ctx.decodeAudioData(bytes))
        .then((buffer) => this.buffers.set(key, buffer)).catch(() => {}).finally(() => this.loading.delete(key));
    });
  }

  // Says one of a boss's voices (at `volume`, 0 to 1; `rate` times faster and higher: a little owl's),
  // cutting short whatever it was saying.
  play(boss, voice, { volume = 1, rate = 1, random = Math.random } = {}) {
    const out = this.sound();
    if (!out) return;
    this.load(boss);
    const takes = (VOICES[boss]?.[voice] ?? []).map((_, i) => this.buffers.get(voiceKey(boss, voice, i))).filter(Boolean);
    if (!takes.length) return;
    this.hush();
    const { ctx, bus } = out;
    const source = ctx.createBufferSource();
    source.buffer = takes[Math.floor(random() * takes.length) % takes.length];
    source.playbackRate.value = rate * (1 + (random() * 2 - 1) * VARY);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start();
    source.onended = () => { if (this.speaking?.source === source) this.speaking = null; };
    this.speaking = { source, gain };
  }

  // Stops whatever it's saying, with a quick fade.
  hush() {
    if (!this.speaking) return;
    const { source, gain } = this.speaking, { ctx } = this.sound();
    gain.gain.setTargetAtTime(0, ctx.currentTime, CUT_S / 3);
    source.stop(ctx.currentTime + CUT_S);
    this.speaking = null;
  }
}
