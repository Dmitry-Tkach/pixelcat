import Phaser from 'phaser';
import { RESONANCE, RESONANCE_ART, resonanceKey } from '../../data/adventure/resonance.js';
import { overlaps } from './clawSwipe.js';
import { Resonator } from './resonanceLogic.js';

// Shows a level's resonance crystals and their waves (data/adventure/resonance.js; how they run is resonanceLogic.js), and hurts
// Pix where a wave's front touches him. The scene calls update every frame.

const SOUNDS = { fills: 'resonanceFill', rings: 'resonanceRing' };
const HEARD = { full: 250, within: 1000 }; // px from Pix: at its loudest, and no longer heard
const WAVES = Object.keys(RESONANCE_ART.waves);

export class AdventureResonance {
  constructor(scene, resonators, { hurt }) {
    Object.assign(this, { scene, hurt });
    this.ms = 0;
    this.crystals = resonators.map((def) => {
      const resonator = new Resonator(def, scene.level.map);
      const { x, floor } = resonator;
      return {
        resonator, images: [], // a picture for each wave, used again and again
        image: scene.add.image(x, floor, resonanceKey('quiet')).setOrigin(0.5, 1).setDepth(RESONANCE.depth),
        glow: scene.add.image(x, floor - RESONANCE_ART.crystal.h * 0.64, 'fx-dot').setTint(RESONANCE.glow).setBlendMode(Phaser.BlendModes.ADD).setDepth(RESONANCE.depth + 0.01).setVisible(false),
      };
    });
  }

  update(ms, cat) {
    this.ms += ms;
    const { left, right, top, bottom, center } = cat.body;
    for (const crystal of this.crystals) {
      const { resonator } = crystal;
      for (const event of resonator.update(ms)) this.heard(event, crystal, Math.hypot(center.x - resonator.x, bottom - resonator.floor));
      this.placeCrystal(crystal);
      this.placeWaves(crystal);
      for (const wave of resonator.waves) {
        const box = resonator.hurtBox(wave);
        if (box && overlaps(box, { left, right, top, bottom })) this.hurt(wave.x);
      }
    }
  }

  heard(event, { resonator }, away) {
    const volume = Math.min(1, (HEARD.within - away) / (HEARD.within - HEARD.full));
    if (volume <= 0) return;
    this.scene.audio.playSfx(event.rings ? SOUNDS.rings : SOUNDS.fills, volume);
    if (event.rings) this.scene.effects.dust(resonator.x, resonator.floor, 8);
  }

  // It shines more and more as it fills, trembling at the end, and flashes as it rings.
  placeCrystal({ resonator, image, glow }) {
    const { state, filled, ms, x } = resonator;
    const { ringMs, shakePx } = RESONANCE;
    image.setTexture(resonanceKey(state));
    const sway = state === 'ringing' ? shakePx : filled * shakePx * 0.6;
    image.setX(x + Phaser.Math.FloatBetween(-sway, sway));
    const light = state === 'ringing' ? 1 - ms / ringMs : filled * 0.5;
    glow.setVisible(light > 0).setAlpha(light).setScale(5 + light * 4);
  }

  placeWaves({ resonator, images }) {
    const { frameMs, depth } = RESONANCE.wave;
    const { waves, floor } = resonator;
    const picture = resonanceKey(WAVES[Math.floor(this.ms / frameMs) % WAVES.length]);
    while (images.length < waves.length) images.push(this.scene.add.image(0, 0, picture).setOrigin(0.5, 1).setDepth(depth));
    images.forEach((image, i) => {
      const wave = waves[i];
      image.setVisible(Boolean(wave));
      if (!wave) return;
      const strength = resonator.strength(wave);
      image.setTexture(picture).setFlipX(wave.dir < 0).setPosition(wave.x - (wave.dir * RESONANCE_ART.wave.w) / 2, floor + 2).setAlpha(strength).setScale(1, 0.4 + 0.6 * strength);
    });
  }
}
