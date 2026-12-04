import Phaser from 'phaser';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { cameraAt, layerFor, nearnessAt, placeAt } from '../systems/adventure/storyParallax.js';

// Plays one parallax shot of the adventure's story (data/adventure/storyOpening.js): the painting's
// layers sliding at their own speeds as the camera moves, the characters standing in it, sparkles
// floating and glows pulsing. Started with { shot, loop }; story-preview.html also changes its
// settings while it plays (playing, speed, strength, shown).

// The soft light used for sparkles and glows: its size in pixels, drawn once.
const LIGHT_TEXTURE = 'story-light';
const LIGHT_SIZE = 64;
// Sparkles: their size on screen (a range, in pixels), how fast they rise (painting pixels a
// second), how far they sway, and how fast they twinkle (times a second).
const SPARKLE_SIZE = [5, 13];
const SPARKLE_RISE = [6, 18];
const SPARKLE_SWAY = 14;
const SPARKLE_CLIMB = 260;
const SPARKLE_TWINKLE = [0.3, 0.9];
// Glows: how strong at their faintest and brightest, and how many pulses a second.
const GLOW_ALPHA = [0.35, 0.7];
const GLOW_PULSE = 0.45;
// The soft shadow under each character: its width against the character's, and how dark.
const SHADOW_WIDTH = 0.55;
const SHADOW_ALPHA = 0.28;
// Characters painted into the picture (cut out by tools/story-layers.mjs) breathe: they stretch up
// by this much of their height and back, once every BREATHE_SECONDS, from their feet.
const BREATHE = 0.012;
const BREATHE_SECONDS = 2.6;
// The words under the shot: their band's height and the type size, in screen pixels.
const WORDS_BAND = 92;
const WORDS_SIZE = 26;

export class AdventureStoryScene extends Phaser.Scene {
  constructor() {
    super('AdventureStory');
  }

  init(data) {
    this.shotId = data.shot ?? Object.keys(STORY_SHOTS)[0];
    this.shot = STORY_SHOTS[this.shotId];
    this.loop = data.loop ?? false;
    // Settings the preview page changes while it plays: its own object, kept, not copied.
    this.settings = data.settings ?? {
      playing: true,
      speed: 1,
      strength: 1,
      shown: { cast: true, sparkles: true, glows: true, words: true },
    };
    this.time0 = 0;
    // Not ready until this shot's layers have loaded and been built: a restart (another shot) keeps
    // the scene object, and the last shot's pictures are gone by then.
    this.ready = false;
  }

  preload() {
    this.load.json(this.manifestKey(), `${STORY_PATH}/opening/${this.shot.painting}/layers.json`);
    for (const { who } of this.shot.cast) {
      STORY_CHARACTERS[who].frames.forEach((file, i) => {
        if (!this.textures.exists(`story-${who}-${i}`)) this.load.image(`story-${who}-${i}`, file);
      });
    }
  }

  create() {
    this.makeLightTexture();
    // The layers' pictures are only known from the manifest, so they load in a second step.
    this.manifest = this.cache.json.get(this.manifestKey());
    for (const layer of this.manifest.layers) {
      const key = this.layerKey(layer);
      if (!this.textures.exists(key)) {
        this.load.image(key, `${STORY_PATH}/opening/${this.shot.painting}/${layer.file}`);
      }
    }
    this.load.once('complete', () => this.build());
    this.load.start();
  }

  manifestKey() {
    return `story-${this.shot.painting}`;
  }

  layerKey(layer) {
    return `story-${this.shot.painting}-${layer.file}`;
  }

  makeLightTexture() {
    if (this.textures.exists(LIGHT_TEXTURE)) return;
    const canvas = this.textures.createCanvas(LIGHT_TEXTURE, LIGHT_SIZE, LIGHT_SIZE);
    const ctx = canvas.getContext();
    const r = LIGHT_SIZE / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LIGHT_SIZE, LIGHT_SIZE);
    canvas.refresh();
  }

  build() {
    const { layers, depth } = this.manifest;
    // Each thing in the shot: its painting spot, nearness and draw order (two steps per layer: the
    // layer itself, then what stands in front of it).
    // A cut-out character's layer turns and stretches from its feet; the others from their corner.
    this.layers = layers.map((layer, i) => {
      const image = this.add.image(0, 0, this.layerKey(layer)).setDepth(i * 2);
      const pivot = layer.feet ?? [layer.x, layer.y];
      image.setOrigin((pivot[0] - layer.x) / layer.width, (pivot[1] - layer.y) / layer.height);
      return { layer, image, pivot, phase: i * 1.7 };
    });
    const inFront = (near) => layerFor(layers, near) * 2 + 1;

    this.cast = this.shot.cast.map((spot) => {
      const look = STORY_CHARACTERS[spot.who];
      const near = nearnessAt(depth, spot.x, spot.y);
      const shadow = this.add.image(0, 0, LIGHT_TEXTURE).setTint(0x000000).setDepth(inFront(near));
      const sprite = this.add.image(0, 0, `story-${spot.who}-0`).setDepth(inFront(near));
      sprite.setOrigin(look.middle / sprite.width, look.feet / sprite.height).setFlipX(!!spot.flip);
      if (spot.flip) sprite.setOrigin(1 - sprite.originX, sprite.originY);
      return { spot, look, near, sprite, shadow };
    });

    const rand = (a, b) => a + Math.random() * (b - a);
    const { width, height } = this.manifest;
    this.sparkles = Array.from({ length: this.shot.sparkles?.count ?? 0 }, () => {
      const x = rand(0, width);
      const y = rand(height * 0.25, height);
      const near = nearnessAt(depth, x, y);
      const image = this.add.image(0, 0, LIGHT_TEXTURE)
        .setTint(this.shot.sparkles.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(inFront(near));
      return {
        x, y, near, image,
        size: rand(...SPARKLE_SIZE) * (0.6 + near),
        rise: rand(...SPARKLE_RISE),
        twinkle: rand(...SPARKLE_TWINKLE),
        phase: rand(0, Math.PI * 2),
      };
    });

    this.glows = (this.shot.glows ?? []).map((glow) => {
      const near = nearnessAt(depth, glow.x, glow.y);
      const image = this.add.image(0, 0, LIGHT_TEXTURE)
        .setTint(glow.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(inFront(near));
      return { ...glow, near, image };
    });

    const top = layers.length * 2 + 1;
    const view = this.scale;
    this.wordsBand = this.add.rectangle(0, view.height - WORDS_BAND, view.width, WORDS_BAND, 0x000000, 0.4)
      .setOrigin(0).setDepth(top);
    this.words = this.add.text(view.width / 2, view.height - WORDS_BAND / 2, this.shot.words ?? '', {
      fontFamily: 'Georgia, serif', fontSize: `${WORDS_SIZE}px`, color: '#fff8e6',
      align: 'center', wordWrap: { width: view.width * 0.8 },
    }).setOrigin(0.5).setDepth(top);

    this.ready = true;
    this.place();
  }

  update(_, delta) {
    if (!this.ready) return;
    if (this.settings.playing) {
      this.time0 += (delta / 1000) * this.settings.speed;
      if (this.time0 > this.shot.seconds) {
        if (this.loop) this.time0 = 0;
        else {
          this.time0 = this.shot.seconds;
          this.events.emit('story-shot-done', this.shotId);
        }
      }
    }
    this.place();
  }

  /** Puts everything where the camera sees it now. */
  place() {
    const t = this.time0;
    const cam = cameraAt(this.shot.camera, t);
    const view = { width: this.scale.width, height: this.scale.height };
    const { strength, shown } = this.settings;
    const at = (near) => placeAt(near, cam, this.manifest, view, strength);

    for (const { layer, image, pivot, phase } of this.layers) {
      const p = at(layer.near);
      const breath = layer.who ? BREATHE * Math.sin((t / BREATHE_SECONDS) * Math.PI * 2 + phase) : 0;
      // A layer's picture may be kept sharper than the painting (a drawn character): its size in
      // the painting is layer.width.
      const k = (p.scale * layer.width) / image.width;
      image.setPosition(p.left + pivot[0] * p.scale, p.top + pivot[1] * p.scale)
        .setScale(k, k * (1 + breath))
        .setVisible(!layer.who || shown.cast);
    }

    for (const c of this.cast) {
      const p = at(c.near);
      const frame = Math.floor(t * (c.look.fps ?? 0)) % c.look.frames.length;
      const x = p.left + c.spot.x * p.scale;
      const y = p.top + c.spot.y * p.scale;
      const size = c.look.scale * p.scale;
      c.sprite.setTexture(`story-${c.spot.who}-${frame}`).setPosition(x, y).setScale(size).setVisible(shown.cast);
      const w = c.sprite.width * size * SHADOW_WIDTH;
      c.shadow.setPosition(x, y).setDisplaySize(w, w * 0.22).setAlpha(SHADOW_ALPHA).setVisible(shown.cast);
    }

    for (const s of this.sparkles) {
      const p = at(s.near);
      // Each rises SPARKLE_CLIMB pixels, fading in and out, then starts again from its spot.
      const climb = (t * s.rise + s.phase * 50) % SPARKLE_CLIMB;
      const y = s.y - climb;
      const x = s.x + Math.sin(t * 0.7 + s.phase) * SPARKLE_SWAY;
      const twinkle = 0.5 + 0.5 * Math.sin(t * s.twinkle * Math.PI * 2 + s.phase);
      const life = Math.sin((Math.PI * climb) / SPARKLE_CLIMB);
      s.image.setPosition(p.left + x * p.scale, p.top + y * p.scale)
        .setDisplaySize(s.size * p.scale, s.size * p.scale)
        .setAlpha((0.25 + 0.75 * twinkle) * life)
        .setVisible(shown.sparkles);
    }

    for (const g of this.glows) {
      const p = at(g.near);
      const pulse = 0.5 + 0.5 * Math.sin(t * GLOW_PULSE * Math.PI * 2);
      const size = g.radius * 2 * p.scale;
      g.image.setPosition(p.left + g.x * p.scale, p.top + g.y * p.scale)
        .setDisplaySize(size, size * 1.4)
        .setAlpha(GLOW_ALPHA[0] + (GLOW_ALPHA[1] - GLOW_ALPHA[0]) * pulse)
        .setVisible(shown.glows);
    }

    this.words.setVisible(shown.words);
    this.wordsBand.setVisible(shown.words && !!this.shot.words);
  }

  /** The shot's time, in seconds, for the preview's slider. */
  get seconds() {
    return this.time0;
  }

  set seconds(t) {
    this.time0 = Math.min(this.shot.seconds, Math.max(0, t));
  }
}
