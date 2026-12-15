import { STORY_VOICE_PATH } from '../../data/adventure/storyVoices.js';
import { voiceAt } from './storyVoice.js';

// Plays a story shot's recorded voice (its `voices`, [{ t, name, seconds }]) in step with the shot's
// time, in both story scenes. It plays through the game's AudioManager (its audio context and sound
// channel), so the sound switch turns it off too. It follows the time: a new recording starts when
// its time comes; if the time jumps (the preview's slider, Skip) or stops, the voice jumps or stops
// with it.

// How loud the voice is, against the sound channel's other sounds.
const VOICE_LEVEL = 1;
// How far the voice may drift from the shot's time (seconds) before it is started again in step.
const VOICE_DRIFT = 0.3;

// Each recording, decoded once for the whole game (the scenes start again between shots).
const decoded = new Map();

export class StoryVoice {
  /** Loads the shot's recordings with the scene's loader: call it in preload. */
  static preload(scene, voices) {
    for (const { name } of voices ?? []) {
      const key = `voice-${name}`;
      if (!scene.cache.binary.exists(key)) scene.load.binary(key, `${STORY_VOICE_PATH}/${name}.mp3`);
    }
  }

  constructor(scene, voices) {
    this.scene = scene;
    this.voices = voices ?? [];
    this.playing = null; // { name, source, started (audio clock), offset, rate }
    scene.events.once('shutdown', () => this.stop());
  }

  get audio() {
    return this.scene.registry.get('audio');
  }

  /** A recording, decoded in the audio's context (null until it's ready; it starts decoding then). */
  buffer(name) {
    const { ctx } = this.audio ?? {};
    if (!ctx) return null;
    if (!decoded.has(name)) {
      const data = this.scene.cache.binary.get(`voice-${name}`);
      if (!data) return null;
      decoded.set(name, null);
      ctx.decodeAudioData(data.slice(0))
        .then((buffer) => decoded.set(name, buffer))
        .catch(() => decoded.delete(name));
    }
    return decoded.get(name);
  }

  /**
   * Keeps the voice in step with the shot at `t` seconds, playing (or not) at `speed`: starts the
   * recording due, stops it when none is, and starts it again where it should be if it has drifted.
   */
  update(t, playing, speed = 1) {
    const due = playing && this.audio?.settings.sound ? voiceAt(this.voices, t) : null;
    const now = this.playing;
    if (now && due && now.name === due.name && now.rate === speed) {
      const heard = now.offset + (this.audio.ctx.currentTime - now.started) * now.rate;
      if (Math.abs(heard - due.offset) < VOICE_DRIFT) return;
    }
    if (!due) {
      this.stop();
      return;
    }
    const buffer = this.buffer(due.name);
    if (!buffer || due.offset >= buffer.duration) return;
    this.stop();
    const { ctx, soundBus } = this.audio;
    const gain = ctx.createGain();
    gain.gain.value = VOICE_LEVEL;
    gain.connect(soundBus);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.connect(gain);
    source.start(0, due.offset);
    this.playing = { name: due.name, source, gain, started: ctx.currentTime, offset: due.offset, rate: speed };
  }

  stop() {
    if (!this.playing) return;
    const { source, gain } = this.playing;
    try {
      source.stop();
    } catch {
      // It had already ended.
    }
    source.disconnect();
    gain.disconnect();
    this.playing = null;
  }
}
