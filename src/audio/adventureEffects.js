// The adventure's recorded sound effects (data/adventure/recordings.js ADVENTURE_EFFECTS): the
// owner's own recordings, played in place of the game's made-up sound of the same name (data/sounds.js),
// through the sounds' volume, so the sound setting turns them off too. Each is loaded once, as soon
// as there's sound, so it's ready the first time it's wanted. Each play is a touch higher or lower
// (`vary`), so many of them close together (stones splashing) never sound like one sound repeated;
// they may overlap.
import { ADVENTURE_EFFECTS } from '../data/adventure/recordings.js';

export class AdventureEffects {
  constructor(ctx, bus, effects = ADVENTURE_EFFECTS) {
    this.ctx = ctx;
    this.bus = bus;
    this.effects = effects;
    this.buffers = new Map(); // name -> its decoded sound
    for (const [name, { file }] of Object.entries(effects)) {
      fetch(file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${file}: ${r.status}`))))
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => this.buffers.set(name, buffer))
        .catch(() => {}); // not there: the made-up sound plays instead (has())
    }
  }

  /** Whether `name` is one of them, ready to play. */
  has(name) {
    return this.buffers.has(name);
  }

  /** The made-up sound played for `name` till it's loaded, if it has one. */
  standIn(name) {
    return this.effects[name]?.standIn ?? null;
  }

  /** Plays `name` at `volume` (0 to 1, times its own). */
  play(name, volume = 1, random = Math.random) {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const effect = this.effects[name];
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (random() * 2 - 1) * (effect.vary ?? 0);
    const gain = this.ctx.createGain();
    gain.gain.value = volume * (effect.volume ?? 1);
    source.connect(gain).connect(this.bus);
    source.onended = () => gain.disconnect();
    source.start();
  }
}
