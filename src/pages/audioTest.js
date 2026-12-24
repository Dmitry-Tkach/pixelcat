// A page to test the game's sound (audio-test.html, only in development): the game's own
// AudioManager, so what plays here plays the same in the game. Its switches (music, sound, pause,
// fade, stop), the composed tracks (data/music.js) at any tempo, with their danger layer; the
// synth's copy of the tower's tune (data/adventure/towerTrapSynth.js); the recorded tunes and
// sounds (data/adventure/recordings.js), with a jump to just before a loop's end, to hear its seam;
// and every sound effect (data/sounds.js).
import { AudioManager } from '../audio/AudioManager.js';
import { compileTrack } from '../audio/notes.js';
import { MUSIC_TRACKS } from '../data/music.js';
import { SOUNDS } from '../data/sounds.js';
import { ADVENTURE_RECORDINGS, ADVENTURE_SOUNDS } from '../data/adventure/recordings.js';
import { TRANSCRIBED } from '../data/adventure/towerTrapSynth.js';
import { playToneCopy } from '../audio/adventureToneCopy.js';
import { HEARD_NOTES } from '../data/adventure/towerTrapNotes.js';

const SEAM_BEFORE = 5; // s before a loop's end the seam jump starts
const FADE_SECONDS = 3;
const el = (id) => document.getElementById(id);
const audio = new AudioManager();
const status = (text) => { el('status').textContent = text; };
const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const button = (text, onclick) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { audio.unlock(); onclick(b); }; return b; };
const row = (...children) => { const d = document.createElement('div'); d.className = 'row'; d.append(...children); return d; };
const name = (text) => { const s = document.createElement('span'); s.className = 'name'; s.textContent = text; return s; };

// ----- Switches -----
const showSwitches = () => {
  el('music').textContent = `Music: ${audio.settings.music ? 'on' : 'off'}`;
  el('sound').textContent = `Sound: ${audio.settings.sound ? 'on' : 'off'}`;
};
showSwitches();
const on = (id, fn) => { el(id).onclick = () => { audio.unlock(); fn(); showSwitches(); }; };
on('music', () => { audio.toggleMusic(); if (toneCopy) audio.fadeMusic(audio.settings.music ? 0.55 : 0); });
on('sound', () => audio.toggleSound());
on('pause', () => { stopTone(); audio.pauseMusic(); status('Paused'); });
on('resume', () => { audio.resumeMusic(); status('Playing'); });
on('fade', () => { audio.fadeOutMusic(FADE_SECONDS); status(`Fading out over ${FADE_SECONDS} s`); });
on('stop', () => { stopTone(); audio.stopMusic(); status('Stopped'); });

// ----- Composed music -----
// The tracks, and the copies of the tower's tune: the game's synth's, and Tone.js's (richer
// instruments, a room round them; audio/adventureToneCopy.js), both at its own pace (the bpm box is
// left out), looping as the game's recording does.
const COPY = 'tower-trap (synth copy)';
const TONE = 'tower-trap (Tone.js copy)';
el('track').append(new Option(TONE, TONE), new Option(COPY, COPY));
let toneCopy = null;
const stopTone = () => { toneCopy?.stop(); toneCopy = null; };
for (const track of Object.keys(MUSIC_TRACKS)) el('track').append(new Option(track, track));
el('track').onchange = () => { el('bpm').disabled = [COPY, TONE].includes(el('track').value); };
el('track').onchange();
on('playTrack', async () => {
  stopTone();
  if (el('track').value === COPY) return playCopy();
  if (el('track').value === TONE) {
    audio.stopMusic();
    audio.fadeMusic(audio.settings.music ? 0.55 : 0);
    status('Loading Tone.js…');
    toneCopy = await playToneCopy(audio.ctx, audio.musicBus, HEARD_NOTES, TRANSCRIBED, { loop: ADVENTURE_RECORDINGS['tower-trap'].loop });
    status("Playing the Tone.js copy of the tower tune");
    return;
  }
  audio.startMusic({ track: el('track').value, bpm: +el('bpm').value });
  audio.setDanger(el('danger').checked);
  status(`Playing ${el('track').value} at ${el('bpm').value} bpm`);
});
el('danger').onchange = () => audio.setDanger(el('danger').checked);
function playCopy() {
  // As startMusic does, with the copy's own track (one step a tick of the tune).
  audio.stopRecording();
  audio.setDanger(false);
  audio.fadeMusic(audio.settings.music ? 0.55 : 0);
  audio.sequencer.load(compileTrack(TRANSCRIBED), 15 / TRANSCRIBED.stepSeconds);
  audio.sequencer.run();
  audio.playing = true;
  audio.track = 'tower synth copy';
  status("Playing the synth's copy of the tower tune");
}

// ----- Recorded tunes and sounds -----
const playingTune = (file) => (audio.recording?.file === file ? audio.recording.tune : null);
const jump = (tune, to) => { if (!tune?.buffer) return; tune.pause(); tune.offset = to; tune.resume(); };
const readouts = [];
for (const [id, rec] of Object.entries(ADVENTURE_RECORDINGS)) {
  const t = document.createElement('span');
  t.className = 'time';
  el('tunes').append(row(
    name(id),
    button('Play', () => { stopTone(); audio.startRecording(rec); status(`Playing ${id}`); }),
    button(`Hear the loop's seam (${SEAM_BEFORE} s before it)`, () => {
      if (!playingTune(rec.file)) audio.startRecording(rec);
      const go = () => (playingTune(rec.file)?.buffer ? jump(playingTune(rec.file), rec.loop.end - SEAM_BEFORE) : setTimeout(go, 100));
      go();
      status(`${id}: from ${time(rec.loop.end - SEAM_BEFORE)}, then back to ${time(rec.loop.start)}`);
    }),
    t,
  ));
  readouts.push(() => {
    const tune = playingTune(rec.file);
    t.textContent = tune?.state === 'playing' ? `${time(tune.position())}  (loop ${time(rec.loop.start)} to ${time(rec.loop.end)})` : '';
  });
}
for (const [id, rec] of Object.entries(ADVENTURE_SOUNDS)) {
  const t = document.createElement('span');
  t.className = 'time';
  el('ambience').append(row(
    name(id),
    button('Start', () => { audio.startAmbience(id, rec, rec.volume); status(`${id} going on`); }),
    button('Stop', () => { audio.stopAmbience(id); status(`${id} stopped`); }),
    button("Hear the loop's seam", () => {
      audio.startAmbience(id, rec, rec.volume);
      const go = () => { const tune = audio.ambience.get(id)?.tune; if (tune?.buffer) jump(tune, rec.loop.end - SEAM_BEFORE); else setTimeout(go, 100); };
      go();
    }),
    t,
  ));
  readouts.push(() => {
    const tune = audio.ambience.get(id)?.tune;
    t.textContent = tune?.state === 'playing' ? time(tune.position()) : '';
  });
}
setInterval(() => readouts.forEach((r) => r()), 200);

// ----- Sound effects -----
const sounds = Object.keys(SOUNDS).map((id) => {
  const b = button(id, () => { audio.playSfx(id); status(`Sound: ${id}`); });
  el('sounds').append(b);
  return [id, b];
});
el('filter').oninput = () => {
  const words = el('filter').value.toLowerCase();
  for (const [id, b] of sounds) b.style.display = id.toLowerCase().includes(words) ? '' : 'none';
};
