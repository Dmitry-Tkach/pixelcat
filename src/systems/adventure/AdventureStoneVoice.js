import { ADVENTURE_RECORDINGS } from '../../data/adventure/recordings.js';
import { AdventureTune } from '../../audio/adventureTune.js';

// A stone giant's voice: the stone guardian's and the Rootbreaker's (the owner's sounds,
// images/audio/stone-guardian). `sounds`: { roar, laugh, laughMs, music }: his roar, his laugh
// when he costs the cat a heart (not again within laughMs), and his music (recordings.js), which
// takes the level's place when his fight starts and plays on to the level's end.
export class AdventureStoneVoice {
  constructor(scene, sounds) {
    this.scene = scene;
    this.sounds = sounds;
    this.laughedAt = -Infinity;
    if (sounds.music) AdventureTune.preload(ADVENTURE_RECORDINGS[sounds.music].file); // ready when he wakes
  }

  roar() {
    this.scene.audio.playSfx(this.sounds.roar);
  }

  // His fight begins: his music, in place of the level's.
  startMusic() {
    if (this.sounds.music) this.scene.audio.startRecording(ADVENTURE_RECORDINGS[this.sounds.music]);
  }

  // He hits the cat (`hurt(fromX)`, the scene's): and if it cost a heart, he laughs.
  hits(hurt, fromX) {
    const hearts = this.scene.hearts;
    hurt(fromX);
    const now = this.scene.time.now;
    if (!this.sounds.laugh || this.scene.hearts >= hearts || now - this.laughedAt < this.sounds.laughMs) return;
    this.laughedAt = now;
    this.scene.audio.playSfx(this.sounds.laugh);
  }
}
