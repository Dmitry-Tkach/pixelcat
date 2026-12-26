import { MUSIC_TRACKS } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { MusicSequencer } from './MusicSequencer.js';
import { AdventureTune } from './adventureTune.js';
import { AdventureEffects } from './adventureEffects.js';
import { recordingVolume } from '../data/adventure/recordings.js';
import { compileTrack } from './notes.js';
import { playLayers } from './synth.js';

const STORAGE_KEY = 'cat-escape-audio';
const MUSIC_LEVEL = 0.55;
const DANGER_LEVEL = 0.8;
const SOUND_LEVEL = 0.9;
const FADE_SECONDS = 0.06;
const DANGER_FADE_SECONDS = 0.5;
const RECORDING_FADE_SECONDS = 1.2; // a recorded tune comes in gently over this
const AMBIENCE_FADE_SECONDS = 0.8; // a sound that goes on (the adventure's) comes and goes over this

function loadSettings() {
  try {
    return { music: true, sound: true, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { music: true, sound: true }; // storage can be blocked, as in private browsing
  }
}

// The game's single entry point for audio. Browsers only allow audio after a user action,
// so nothing is created until unlock() runs from a click or key press.
export class AudioManager {
  constructor() {
    this.settings = loadSettings();
    this.tracks = new Map();
    this.ctx = null;
    this.playing = false;
    this.track = null; // the tune playing now, if any
    this.ambience = new Map();
    this.fading = new Set(); // recorded tunes fading out (fadeOutMusic) // sounds that go on, by name (startAmbience)
    document.addEventListener('visibilitychange', () => this.handleVisibility());
  }

  unlock() {
    if (!this.ctx) this.createGraph();
    if (this.ctx?.state !== 'running') this.ctx?.resume().catch(() => {});
  }

  createGraph() {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return; // the game still works without audio

    const ctx = new AudioContextClass();
    const limiter = ctx.createDynamicsCompressor();
    limiter.connect(ctx.destination);

    const bus = (level, destination = limiter) => {
      const gain = ctx.createGain();
      gain.gain.value = level;
      gain.connect(destination);
      return gain;
    };
    this.ctx = ctx;
    this.musicBus = bus(this.settings.music ? MUSIC_LEVEL : 0);
    this.dangerBus = bus(0, this.musicBus);
    this.soundBus = bus(this.settings.sound ? SOUND_LEVEL : 0);
    this.sequencer = new MusicSequencer(ctx, { music: this.musicBus, danger: this.dangerBus });
    this.effects = new AdventureEffects(ctx, this.soundBus); // the adventure's recorded ones
  }

  // volume: 0 to 1, for a sound heard from further off.
  // A recorded one (the adventure's, audio/adventureEffects.js) plays in place of a made-up one.
  playSfx(name, volume = 1) {
    if (!this.ctx || !this.settings.sound) return;
    if (this.effects.has(name)) { this.effects.play(name, volume); return; }
    name = this.effects.standIn(name) ?? name; // a recorded one not loaded yet: its stand-in
    if (!SOUNDS[name]) return;
    const layers = volume === 1 ? SOUNDS[name] : SOUNDS[name].map((layer) => ({ ...layer, gain: layer.gain * volume }));
    playLayers(this.ctx, this.soundBus, this.ctx.currentTime, layers);
  }

  startMusic({ track, bpm }) {
    if (!this.ctx) return;
    this.stopRecording();
    if (!this.tracks.has(track)) this.tracks.set(track, compileTrack(MUSIC_TRACKS[track]));
    this.setDanger(false);
    this.fadeMusic(this.settings.music ? MUSIC_LEVEL : 0);
    this.sequencer.load(this.tracks.get(track), bpm);
    this.sequencer.run();
    this.playing = true;
    this.track = track;
  }

  stopMusic() {
    this.playing = false;
    this.track = null;
    if (!this.ctx) return;
    this.sequencer.halt();
    this.stopRecording();
    for (const recording of [...this.fading]) this.endRecording(recording);
    for (const name of [...this.ambience.keys()]) this.stopAmbience(name);
    this.fadeMusic(0);
  }

  // A recorded tune (`recording`: its file and loop, data/adventure/recordings.js), in place of a
  // composed one: the adventure's scenes with a tune of their own (audio/adventureTune.js). Through
  // the music's own volume, so the music setting, pausing and stopping work on it as on the others.
  // Each tune has a volume of its own too, so one fading out (fadeOutMusic) fades on, whatever the
  // music that starts after it does.
  startRecording(recording) {
    if (!this.ctx || this.recording?.file === recording.file) return;
    this.sequencer.halt();
    this.stopRecording();
    const gain = this.ctx.createGain();
    gain.gain.value = recordingVolume(recording); // every tune as loud as the others
    gain.connect(this.musicBus);
    this.recording = { file: recording.file, gain, tune: new AdventureTune(this.ctx, gain, recording) };
    this.setDanger(false);
    this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicBus.gain.value = 0;
    this.fadeMusic(this.settings.music ? MUSIC_LEVEL : 0, RECORDING_FADE_SECONDS);
    this.playing = true;
    this.track = recording.file;
  }

  // The music fades out, slowly, over `seconds`, and stops: nothing plays after it (the adventure's
  // Rising Shaft, its top reached; a story's tune, its scenes over), till a tune's started again. A
  // recorded tune fades by its own volume, so music started straight after it doesn't bring it back.
  fadeOutMusic(seconds) {
    if (!this.ctx || !this.playing) return;
    const { recording } = this;
    this.recording = null;
    this.playing = false;
    this.track = null;
    if (recording) {
      const { gain } = recording.gain, now = this.ctx.currentTime;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0, now + seconds);
      this.fading.add(recording);
      setTimeout(() => this.endRecording(recording), seconds * 1000 + 100);
      return;
    }
    this.fadeMusic(0, seconds);
    setTimeout(() => { if (!this.playing) this.sequencer.halt(); }, seconds * 1500);
  }

  stopRecording() {
    if (this.recording) this.endRecording(this.recording);
    this.recording = null;
  }

  // A recorded tune over: silent, and let go.
  endRecording(recording) {
    this.fading.delete(recording);
    recording.tune.stop();
    recording.gain.disconnect();
  }

  // A recorded sound that goes on, looped (`recording`: its file and loop, at `volume`; the
  // adventure's, data/adventure/recordings.js), through the sounds' own volume, faded in. It pauses
  // and stops with the music: the game's, paused or over.
  startAmbience(name, recording, volume = 1) {
    if (!this.ctx || this.ambience.has(name)) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.soundBus);
    gain.gain.setTargetAtTime(volume, this.ctx.currentTime, AMBIENCE_FADE_SECONDS / 3);
    this.ambience.set(name, { gain, tune: new AdventureTune(this.ctx, gain, recording) });
  }

  stopAmbience(name) {
    const sound = this.ambience.get(name);
    if (!sound) return;
    this.ambience.delete(name);
    sound.gain.gain.setTargetAtTime(0, this.ctx.currentTime, AMBIENCE_FADE_SECONDS / 3);
    setTimeout(() => { sound.tune.stop(); sound.gain.disconnect(); }, AMBIENCE_FADE_SECONDS * 1500);
  }

  pauseMusic() {
    if (!this.ctx) return;
    for (const recording of [...this.fading]) this.endRecording(recording); // a fade cut short: it was going anyway
    if (!this.playing) return;
    this.sequencer.halt();
    this.recording?.tune.pause();
    for (const { tune } of this.ambience.values()) tune.pause();
    this.fadeMusic(0);
  }

  resumeMusic() {
    if (!this.ctx || !this.playing) return;
    this.fadeMusic(this.settings.music ? MUSIC_LEVEL : 0);
    if (this.recording) this.recording.tune.resume();
    else this.sequencer.run();
    for (const { tune } of this.ambience.values()) tune.resume();
  }

  // Brings in the tense extra layer while the owner is close.
  setDanger(active) {
    if (!this.ctx) return;
    this.dangerBus.gain.setTargetAtTime(active ? DANGER_LEVEL : 0, this.ctx.currentTime, DANGER_FADE_SECONDS / 3);
  }

  fadeMusic(level, seconds = FADE_SECONDS) {
    this.musicBus.gain.setTargetAtTime(level, this.ctx.currentTime, seconds / 3);
  }

  toggleMusic() {
    this.settings.music = !this.settings.music;
    this.saveSettings();
    if (this.ctx && (this.sequencer.isRunning || this.recording)) this.fadeMusic(this.settings.music ? MUSIC_LEVEL : 0);
  }

  toggleSound() {
    this.settings.sound = !this.settings.sound;
    this.saveSettings();
    if (this.ctx) this.soundBus.gain.value = this.settings.sound ? SOUND_LEVEL : 0;
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // The setting still applies for this session.
    }
  }

  // Timers slow down in hidden tabs and would make the music stutter, so go silent instead.
  handleVisibility() {
    if (!this.ctx) return;
    if (document.hidden) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {}); // a recorded tune waits with it
  }
}
