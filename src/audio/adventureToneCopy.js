// The tower tune's copy (data/adventure/towerTrapSynth.js, written down by
// tools/adventure-music-transcribe.mjs), played with Tone.js (the owner's choice, 2026-12-24): richer
// instruments than the game's own synth (audio/synth.js), and a room round them (reverb, a little
// chorus), on Tone's own clock. It plays through the game's sound (its audio context, into the
// music's volume), so the game's music switch works on it. Tone.js is loaded only when this plays.
//
// Each part of the copy has its instrument here (TONE_COPY), as the game's tracks have theirs, and
// the copy loops as the game's recording does: its opening once, then its loop.

// The drums' pitches (Hz): the kick's thump, the hat's metal.
const DRUM_PITCH = { kick: 45, hat: 320 };

// Each instrument: how loud (dB), how long its notes last (s), and what it is (see make() below).
export const TONE_COPY = {
  pad: { volume: -20, length: 0.4 }, // the chords: a wide, soft string-like pad
  bass: { volume: -12, length: 0.32 },
  lead: { volume: -15, length: 0.35 }, // the rocking figure it heard: a plucked, harp-like sound
  kick: { volume: -8, length: 0.2 },
  snare: { volume: -18, length: 0.12 },
  hat: { volume: -32, length: 0.05 },
  room: { decay: 2.6, wet: 0.24 }, // the reverb: how long it rings (s), how much of it is heard
};

/**
 * Plays `track` (the copy: its parts in audio/notes.js notation, one step every stepSeconds, from
 * `start` s) into `destination` (a gain node of `ctx`), its opening once and then `loop` ({ start,
 * end }, s) over and over, from `from` s. Returns { stop }.
 */
export async function playToneCopy(ctx, destination, track, { loop, from = 0 } = {}) {
  const Tone = await import('tone');
  Tone.setContext(ctx);
  const room = new Tone.Reverb({ decay: TONE_COPY.room.decay, wet: TONE_COPY.room.wet });
  await room.generate();
  const out = new Tone.Compressor({ threshold: -18, ratio: 3 });
  room.connect(out);
  out.connect(destination);
  const instruments = make(Tone, room, out);

  const events = toneEvents(track);
  const transport = Tone.getTransport();
  transport.cancel();
  const player = new Tone.Part((time, e) => {
    const inst = instruments[e.part];
    const { length } = TONE_COPY[e.part];
    if (e.notes) inst.triggerAttackRelease(e.notes.length > 1 ? e.notes : e.notes[0], length, time);
    else if (e.part === 'snare') inst.triggerAttackRelease(length, time); // noise: no pitch
    else inst.triggerAttackRelease(DRUM_PITCH[e.part], length, time);
  }, events.map((e) => [e.time, e]));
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
      for (const inst of Object.values(instruments)) inst.dispose();
      room.dispose();
      out.dispose();
    },
  };
}

/** Every note of every part of `track`, at its time (s): { time, part, notes (null for a drum hit) }. */
export function toneEvents(track) {
  const events = [];
  for (const part of track.parts) {
    part.bars.join(' ').split(/\s+/).forEach((token, i) => {
      if (token !== '.') events.push({ time: track.start + i * track.stepSeconds, part: part.instrument, notes: token === 'x' ? null : token.split('+') });
    });
  }
  return events;
}

// The instruments, each into the room (reverb) or straight out (the drums, mostly dry).
function make(Tone, room, out) {
  const v = (name) => TONE_COPY[name].volume;
  const pad = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'fatsawtooth', count: 3, spread: 24 },
    envelope: { attack: 0.06, decay: 0.3, sustain: 0.6, release: 0.5 },
    volume: v('pad'),
  });
  const padTone = new Tone.Filter(1600, 'lowpass');
  const chorus = new Tone.Chorus(2, 2.5, 0.4).start();
  pad.chain(padTone, chorus, room);

  const bass = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    filter: { Q: 2, type: 'lowpass', rolloff: -24 },
    filterEnvelope: { attack: 0.005, decay: 0.2, sustain: 0.3, baseFrequency: 90, octaves: 2.5 },
    envelope: { attack: 0.005, decay: 0.25, sustain: 0.5, release: 0.2 },
    volume: v('bass'),
  }).connect(out);

  const lead = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 6,
    envelope: { attack: 0.002, decay: 0.45, sustain: 0, release: 0.4 },
    modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
    volume: v('lead'),
  }).connect(room);

  const kick = new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6, volume: v('kick') }).connect(out);
  const snareTone = new Tone.Filter(1800, 'highpass').connect(room);
  const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: v('snare') }).connect(snareTone);
  const hat = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 0.05, release: 0.01 }, harmonicity: 5.1, modulationIndex: 32, resonance: 4000, octaves: 1.5, volume: v('hat') }).connect(out);

  return { pad, bass, lead, kick, snare, hat, extras: { dispose() { padTone.dispose(); chorus.dispose(); snareTone.dispose(); } } };
}
