// The tower tune's copy, played with Tone.js (the owner's choice, 2026-12-24, to recreate the tower's
// tune). Its notes are the ones Spotify's Basic Pitch heard in the owner's recording
// (data/adventure/towerTrapNotes.js, by tools/adventure-music-notes.mjs), each at its own time and
// length, so the copy follows the recording's real timing; its drums come from the grid copy
// (data/adventure/towerTrapSynth.js), as Basic Pitch hears only notes.
//
// Each note gets a role by where it sits and how long it's held (TONE_COPY.roles), and each role its
// instrument: the low galloping strings, the strings in the middle, a bright pluck on top, and a
// strong held voice for the theme's long notes. A room round them (reverb, chorus, a gentle
// compressor). It plays through the game's sound (its audio context, into the music's volume), so the
// game's music switch works on it, and it loops as the game's recording does: its opening once, then
// its loop. Tone.js is loaded only when this plays.

// The drums' pitches (Hz): the kick's thump, the hat's metal.
const DRUM_PITCH = { kick: 45, hat: 320 };

export const TONE_COPY = {
  // A note's role, the first that fits, by its pitch (MIDI: 60 is middle C) and how long it's held (s).
  roles: [
    { role: 'bass', below: 52 }, // under E3
    { role: 'theme', from: 57, held: 0.45 }, // A3 and up, held: the theme
    { role: 'high', from: 64 }, // E4 and up
    { role: 'mid' },
  ],
  // Each instrument: how loud (dB); the notes' and drums' shortest and longest lengths (s).
  bass: { volume: -14 },
  mid: { volume: -20 },
  high: { volume: -21 },
  theme: { volume: -12 },
  kick: { volume: -10, length: 0.2 },
  snare: { volume: -20, length: 0.12 },
  hat: { volume: -34, length: 0.05 },
  length: { shortest: 0.08, longest: 2.5 },
  // How a note's loudness (Basic Pitch's 0 to 1) turns into how hard it's played.
  loudness: { quiet: 0.2, loud: 0.7, softest: 0.3 },
  room: { decay: 2.6, wet: 0.22 }, // the reverb: how long it rings (s), how much of it is heard
};

/** A note's role: [start, length, pitch, loudness] -> 'bass', 'theme', 'high' or 'mid'. */
export function noteRole([, length, pitch]) {
  return TONE_COPY.roles.find((r) => (r.below === undefined || pitch < r.below) && (r.from === undefined || pitch >= r.from) && (r.held === undefined || length >= r.held)).role;
}

/**
 * Everything the copy plays, in time order: the heard `notes` ([start, length, pitch, loudness]),
 * each with its role, and the drum hits of `drumTrack` (a grid track: start, stepSeconds, parts).
 * Each event: { time, part, pitch (Hz, none for a drum), length, velocity }.
 */
export function scoreEvents(notes, drumTrack) {
  const { shortest, longest } = TONE_COPY.length;
  const { quiet, loud, softest } = TONE_COPY.loudness;
  const events = notes.map(([time, length, pitch, loudness]) => ({
    time,
    part: noteRole([time, length, pitch]),
    pitch: 440 * 2 ** ((pitch - 69) / 12),
    length: Math.min(longest, Math.max(shortest, length)),
    velocity: Math.min(1, Math.max(softest, (loudness - quiet) / (loud - quiet))),
  }));
  for (const part of drumTrack?.parts ?? []) {
    if (!DRUM_PITCH[part.instrument] && part.instrument !== 'snare') continue;
    part.bars.join(' ').split(/\s+/).forEach((token, i) => {
      if (token === 'x') events.push({ time: drumTrack.start + i * drumTrack.stepSeconds, part: part.instrument, length: TONE_COPY[part.instrument].length, velocity: 1 });
    });
  }
  return events.sort((a, b) => a.time - b.time);
}

/**
 * Plays the copy (scoreEvents of `notes` and `drumTrack`) into `destination` (a gain node of `ctx`),
 * its opening once and then `loop` ({ start, end }, s) over and over, from `from` s. Returns { stop }.
 */
export async function playToneCopy(ctx, destination, notes, drumTrack, { loop, from = 0 } = {}) {
  const Tone = await import('tone');
  Tone.setContext(ctx);
  const room = new Tone.Reverb({ decay: TONE_COPY.room.decay, wet: TONE_COPY.room.wet });
  await room.generate();
  const out = new Tone.Compressor({ threshold: -18, ratio: 3 });
  room.connect(out);
  out.connect(destination);
  const { instruments, extras } = make(Tone, room, out);

  const transport = Tone.getTransport();
  transport.cancel();
  const player = new Tone.Part((time, e) => {
    const inst = instruments[e.part];
    if (e.pitch) inst.triggerAttackRelease(e.pitch, e.length, time, e.velocity);
    else if (e.part === 'snare') inst.triggerAttackRelease(e.length, time, e.velocity); // noise: no pitch
    else inst.triggerAttackRelease(DRUM_PITCH[e.part], e.length, time, e.velocity);
  }, scoreEvents(notes, drumTrack).map((e) => [e.time, e]));
  player.start(0);
  if (loop) {
    transport.loop = true;
    transport.loopStart = loop.start;
    transport.loopEnd = loop.end;
  }
  transport.start(undefined, from);

  return {
    stop() {
      transport.stop();
      transport.cancel();
      player.dispose();
      for (const node of [...Object.values(instruments), ...extras, room, out]) node.dispose();
    },
  };
}

// The instruments: the notes' into the room (reverb), the drums mostly straight out.
function make(Tone, room, out) {
  const v = (name) => TONE_COPY[name].volume;
  const extras = [];
  const through = (...nodes) => { extras.push(...nodes); return nodes; };

  // The low galloping strings: short, bowed-sounding saws, darkened.
  const bass = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 2, spread: 12 },
    envelope: { attack: 0.006, decay: 0.18, sustain: 0.45, release: 0.12 },
    volume: v('bass'),
  });
  bass.chain(...through(new Tone.Filter(650, 'lowpass', -24)), out);

  // The strings in the middle: a little brighter, a little wider.
  const mid = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 18 },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.18 },
    volume: v('mid'),
  });
  mid.chain(...through(new Tone.Filter(2000, 'lowpass')), room);

  // The bright pluck on top, harp-like.
  const high = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 6,
    envelope: { attack: 0.002, decay: 0.4, sustain: 0.1, release: 0.35 },
    modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    volume: v('high'),
  }).connect(room);

  // The theme's held notes: a strong, warm voice, swelling in, with a slow shimmer.
  const theme = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
    envelope: { attack: 0.07, decay: 0.3, sustain: 0.8, release: 0.6 },
    volume: v('theme'),
  });
  theme.chain(...through(new Tone.Filter(2600, 'lowpass'), new Tone.Chorus(1.5, 3, 0.5).start()), room);

  const kick = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6, volume: v('kick') }).connect(out);
  const [snareTone] = through(new Tone.Filter(1800, 'highpass'));
  snareTone.connect(room);
  const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: v('snare') }).connect(snareTone);
  const hat = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.05, release: 0.01 }, harmonicity: 5.1, modulationIndex: 32, resonance: 4000, octaves: 1.5, volume: v('hat') }).connect(out);

  return { instruments: { bass, mid, high, theme, kick, snare, hat }, extras };
}
