import Phaser from 'phaser';
import { STORY_CHARACTERS, STORY_PATH, STORY_SHOTS } from '../data/adventure/storyOpening.js';
import {
  cameraAt, castAt, entryAt, flareAt, layerFor, nearnessAt, pathAt, placeAt,
} from '../systems/adventure/storyParallax.js';
import { StoryWaterFX } from '../systems/adventure/AdventureStoryWater.js';
import {
  DUST_COLOR, DUST_PUFFS, FALL_DROPS, FALL_MISTS, FALL_STREAK, FALL_STREAKS, SMOKE_COLOR, SMOKE_PUFFS,
  birdAt, dropAt, dustAt, hazeAt, mistAt, petalAt, puffAt, streakAt,
} from '../systems/adventure/storyLife.js';
import { StoryDialog } from '../systems/adventure/AdventureStoryDialog.js';
import { StoryBubble } from '../systems/adventure/AdventureStorySpeech.js';
import { speakerOf } from '../systems/adventure/storySpeech.js';
import { fadeAt, flightAt } from '../systems/adventure/storyFlight.js';
import { playCues } from '../systems/adventure/storySounds.js';
import { StorySkip } from '../systems/adventure/AdventureStorySkip.js';
import { StoryVoice } from '../systems/adventure/AdventureStoryVoice.js';

// Plays one parallax shot of the adventure's story (data/adventure/storyOpening.js): the painting's
// layers sliding at their own speeds as the camera moves, the characters standing in it, sparkles
// floating and glows pulsing; drawn characters change pose, glows flare and words change at the
// shot's set times. The water ripples, chimneys smoke, petals fall and birds cross the far sky,
// and a haze lies over the distance, where the shot asks for them. Things fly by magic (`flying`:
// the wizard's book, storyFlight.js), and a shot may fade in from black or out to it (`fade`).
// Its `sounds` play at their times through the game's AudioManager (storySounds.js). Started with { shot, loop };
// story-preview.html also changes its settings while it plays (playing, speed, strength, shown).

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
// How long a glow that lights up during a shot (its `from`) takes to light, in seconds.
const GLOW_LIGHT_UP = 0.4;
// The soft shadow under each character: its width against the character's, and how dark.
const SHADOW_WIDTH = 0.55;
const SHADOW_ALPHA = 0.28;
// Characters painted into the picture (cut out by tools/story-layers.mjs) breathe: they stretch up
// by this much of their height and back, once every BREATHE_SECONDS, from their feet.
const BREATHE = 0.012;
const BREATHE_SECONDS = 2.6;
// Characters standing still in a single picture (Pix and Sidi listening) breathe too, a little
// more, as they're drawn smaller; a character may set its own (`breathe` in STORY_CHARACTERS).
const CAST_BREATHE = 0.02;
// When a character changes pose, it hops up this much of its height and down, over HOP_SECONDS:
// a small start of surprise, which also hides the swap.
const HOP = 0.05;
const HOP_SECONDS = 0.3;
// A glow's flare (the rune stone shining out): how much bigger it grows, and how bright it gets.
const FLARE_GROW = 0.7;
const FLARE_ALPHA = 1;
// A running character bobs up this much of its height with each step, leans forward by RUN_LEAN
// (radians) and rocks by RUN_ROCK as it does; its shadow shrinks by RUN_SHADOW at the top of a hop.
const RUN_BOB = 0.07;
const RUN_LEAN = 0.05;
const RUN_ROCK = 0.04;
const RUN_SHADOW = 0.25;
// A runner shows up at its path's first key, fading in over RUN_FADE seconds.
const RUN_FADE = 0.3;
// Petals' and birds' size (painting pixels across) and the birds' colour.
const PETAL_SIZE = 9;
const BIRD_SIZE = 16;
const BIRD_COLOR = 0x3d4250;
// A waterfall's streaks (painting pixels across), spray droplets (across) and mist's colour.
const STREAK_WIDTH = 2.5;
const DROP_SIZE = 4;
const MIST_COLOR = 0xf4fbff;
// The haze is drawn as a picture this many pixels tall, stretched over the painting.
const HAZE_ROWS = 128;
// A flying thing's trail: this many sparkles, each where it was this many seconds earlier, at
// most this big (painting pixels), and only as it moves (full once it has moved TRAIL_FULL pixels).
const TRAIL_SPARKS = 10;
const TRAIL_GAP = 0.05;
const TRAIL_SIZE = 26;
const TRAIL_FULL = 30;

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
      shown: { cast: true, sparkles: true, glows: true, words: true, water: true, haze: true, life: true },
    };
    this.time0 = 0;
    // Not ready until this shot's layers have loaded and been built: a restart (another shot) keeps
    // the scene object, and the last shot's pictures are gone by then.
    this.ready = false;
  }

  preload() {
    this.load.json(this.manifestKey(), `${STORY_PATH}/opening/${this.shot.painting}/layers.json`);
    // The shot's recorded voice (AdventureStoryVoice.js).
    StoryVoice.preload(this, this.shot.voices);
    // Each character's own pictures, and those of the poses it changes into.
    for (const { picture } of this.shot.flying ?? []) {
      if (!this.textures.exists(`story-fly-${picture}`)) this.load.image(`story-fly-${picture}`, picture);
    }
    const whos = this.shot.cast.flatMap((spot) => [spot.who, ...(spot.poses ?? []).map((pose) => pose.who)]);
    for (const who of new Set(whos)) {
      STORY_CHARACTERS[who].frames.forEach((file, i) => {
        if (!this.textures.exists(`story-${who}-${i}`)) this.load.image(`story-${who}-${i}`, file);
      });
    }
  }

  create() {
    this.makeLightTexture();
    // The layers' pictures are only known from the manifest, so they load in a second step.
    this.manifest = this.cache.json.get(this.manifestKey());
    // Every layer's picture, and each pose's of a drawn character.
    const files = this.manifest.layers.flatMap((layer) => [layer, ...Object.values(layer.poses ?? {})]);
    for (const layer of files) {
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
      const entry = { layer, image, pivot, phase: i * 1.7, pose: null, posedAt: -Infinity };
      this.showPose(entry, layer.pose, -Infinity);
      // The painting's water ripples, where the shot says which way it flows (WebGL only).
      if (layer.water && this.shot.water && this.renderer.type === Phaser.WEBGL) {
        image.setPostPipeline(StoryWaterFX);
        entry.water = image.getPostPipeline(StoryWaterFX);
        entry.water.flow = this.shot.water.flow;
      }
      return entry;
    });
    const inFront = (near) => layerFor(layers, near) * 2 + 1;

    this.inFront = inFront;
    this.cast = this.shot.cast.map((spot, i) => {
      const look = STORY_CHARACTERS[spot.who];
      // Dust kicked up behind a runner's feet (`dust`), drawn under it.
      const dust = spot.dust
        ? Array.from({ length: DUST_PUFFS }, () => this.add.image(0, 0, LIGHT_TEXTURE).setTint(DUST_COLOR))
        : [];
      const shadow = this.add.image(0, 0, LIGHT_TEXTURE).setTint(0x000000);
      const sprite = this.add.image(0, 0, `story-${spot.who}-0`).setFlipX(!!spot.flip);
      const entry = { spot, look, sprite, shadow, dust, phase: i * 0.37 };
      this.showCastPose(entry, spot.who, -Infinity);
      return entry;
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
      // A glow on something held (a staff's crystal) moves with the ground its holder stands on.
      const near = nearnessAt(depth, ...(glow.ground ?? [glow.x, glow.y]));
      const image = this.add.image(0, 0, LIGHT_TEXTURE)
        .setTint(glow.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(inFront(near));
      return { ...glow, near, image };
    });

    // Things flying by magic: each drawn in front of the layer of the ground below where it ends,
    // its trail of sparkles and its glow behind it.
    this.flying = (this.shot.flying ?? []).map((fly) => {
      const near = nearnessAt(depth, ...fly.ground);
      const light = () => this.add.image(0, 0, LIGHT_TEXTURE).setTint(fly.glow.color)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(inFront(near));
      const glow = light();
      const trail = Array.from({ length: TRAIL_SPARKS }, light);
      const image = this.add.image(0, 0, `story-fly-${fly.picture}`).setDepth(inFront(near));
      return { fly, near, glow, trail, image };
    });

    this.buildLife(layers, inFront);

    const top = layers.length * 2 + 1;
    // The dialog box (AdventureStoryDialog.js), in front of everything; the fade to black over it.
    this.dialog = new StoryDialog(this, top);
    this.bubble = new StoryBubble(this, top); // a character's spoken line, over their head (storySpeech.js)
    this.dark = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x000000)
      .setOrigin(0).setDepth(top + 1).setAlpha(0);
    // Skip (a click or Escape) ends the shot, and tells the game, which may leave the whole story.
    new StorySkip(this, top + 2, () => this.skip());
    this.voice = new StoryVoice(this, this.shot.voices);

    this.ready = true;
    this.place();
  }

  /**
   * The shot's haze over the distance, smoke from its chimneys, falling petals and birds
   * (storyLife.js), each drawn just in front of the layer it belongs to.
   */
  buildLife(layers, inFront) {
    const rand = Math.random;
    const far = layers[0];
    this.makeLifeTextures();
    // The haze: over the farthest layer only, so everything nearer stands out clear in front of it.
    this.haze = null;
    if (this.shot.haze) {
      const key = `story-haze-${this.shotId}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const canvas = this.textures.createCanvas(key, 1, HAZE_ROWS);
      const ctx = canvas.getContext();
      const color = Phaser.Display.Color.IntegerToColor(this.shot.haze.color);
      for (let row = 0; row < HAZE_ROWS; row++) {
        const a = hazeAt(this.shot.haze, ((row + 0.5) / HAZE_ROWS) * this.manifest.height);
        ctx.fillStyle = `rgba(${color.red},${color.green},${color.blue},${a})`;
        ctx.fillRect(0, row, 1, 1);
      }
      canvas.refresh();
      this.haze = { near: far.near, image: this.add.image(0, 0, key).setOrigin(0).setDepth(1) };
    }
    // Smoke rises from chimneys standing on a layer the shot names (an object or a placed picture).
    this.smoke = [];
    if (this.shot.smoke) {
      const on = layers.findIndex((l) => l.object === this.shot.smoke.on || l.prop === this.shot.smoke.on);
      const { near } = layers[on];
      for (const chimney of this.shot.smoke.chimneys) {
        for (let k = 0; k < SMOKE_PUFFS; k++) {
          const image = this.add.image(0, 0, LIGHT_TEXTURE).setTint(SMOKE_COLOR).setDepth(on * 2 + 1);
          this.smoke.push({ chimney, k, near, image });
        }
      }
    }
    const petals = this.shot.petals;
    this.petals = Array.from({ length: petals?.count ?? 0 }, () => ({
      seed: { x: rand(), phase: rand(), speed: rand() },
      image: this.add.image(0, 0, 'story-petal').setTint(petals.color).setDepth(inFront(petals.near)),
    }));
    // Each waterfall: streaks running down it, mist and spray at its foot, in front of everything
    // in the layer its foot is in.
    this.falls = (this.shot.falls ?? []).map((fall) => {
      const near = nearnessAt(this.manifest.depth, (fall.left + fall.right) / 2, fall.foot);
      const depth = inFront(near);
      const light = (n, tint, blend) => Array.from({ length: n }, () => this.add.image(0, 0, LIGHT_TEXTURE)
        .setTint(tint).setBlendMode(blend).setDepth(depth));
      return {
        fall,
        near,
        mists: light(FALL_MISTS, MIST_COLOR, Phaser.BlendModes.NORMAL),
        streaks: light(FALL_STREAKS, 0xffffff, Phaser.BlendModes.ADD),
        drops: light(FALL_DROPS, 0xffffff, Phaser.BlendModes.NORMAL),
      };
    });
    const birds = this.shot.birds;
    this.birds = Array.from({ length: birds?.count ?? 0 }, () => ({
      seed: { y: rand(), phase: rand(), speed: rand() },
      image: this.add.image(0, 0, 'story-bird').setTint(BIRD_COLOR).setDepth(1),
    }));
  }

  makeLifeTextures() {
    if (!this.textures.exists('story-petal')) {
      const g = this.make.graphics({ add: false });
      g.fillStyle(0xffffff).fillEllipse(8, 5, 16, 9);
      g.generateTexture('story-petal', 16, 10);
      g.destroy();
    }
    if (!this.textures.exists('story-bird')) {
      // Two wings in a shallow V: squashed and flipped as they beat.
      const g = this.make.graphics({ add: false });
      g.lineStyle(3, 0xffffff).beginPath();
      g.moveTo(1, 3).lineTo(8, 8).lineTo(15, 3).strokePath();
      g.generateTexture('story-bird', 16, 11);
      g.destroy();
    }
  }

  /**
   * Shows a drawn character in `pose` (its first pose for a layer without poses), from `t` seconds:
   * its picture and its place, stood on its feet.
   */
  showPose(entry, pose, t) {
    const { layer, image, pivot } = entry;
    const look = layer.poses?.[pose] ?? layer;
    entry.look = look;
    entry.pose = pose;
    entry.posedAt = t;
    image.setTexture(this.layerKey(look));
    image.setOrigin((pivot[0] - look.x) / look.width, (pivot[1] - look.y) / look.height);
  }

  /**
   * Shows a standing character as `who` (its own picture, or a pose it changes into), from `since`
   * seconds: stood on that picture's feet and middle.
   */
  showCastPose(entry, who, since) {
    const look = STORY_CHARACTERS[who];
    const { sprite, spot } = entry;
    Object.assign(entry, { who, look, since });
    sprite.setTexture(`story-${who}-0`);
    const middle = look.middle / sprite.width;
    sprite.setOrigin(spot.flip ? 1 - middle : middle, look.feet / sprite.height);
  }

  update(_, delta) {
    if (!this.ready) return;
    if (this.settings.playing) {
      // The sounds whose time comes as it plays on (storySounds.js); starting over, from the start.
      let from = this.time0;
      this.time0 += (delta / 1000) * this.settings.speed;
      if (this.time0 > this.shot.seconds) {
        if (this.loop) {
          this.time0 = 0;
          from = -1;
        } else {
          this.time0 = this.shot.seconds;
          this.events.emit('story-shot-done', this.shotId);
        }
      }
      playCues(this.registry.get('audio'), this.shot.sounds, from, this.time0);
    }
    // The voice keeps in step with the time, and stops when it does (paused, or the slider moved).
    this.voice.update(this.time0, this.settings.playing, this.settings.speed);
    this.place();
  }

  /** Puts everything where the camera sees it now. */
  place() {
    const t = this.time0;
    const cam = cameraAt(this.shot.camera, t);
    const view = { width: this.scale.width, height: this.scale.height };
    const { strength, shown } = this.settings;
    const at = (near) => placeAt(near, cam, this.manifest, view, strength);

    for (const entry of this.layers) {
      const { layer, image, pivot, phase } = entry;
      // A drawn character takes the pose the shot gives it now (`poses`), with a hop as it changes.
      if (layer.poses) {
        const pose = entryAt(this.shot.poses, t)?.pose ?? layer.pose;
        if (pose !== entry.pose) this.showPose(entry, pose, entry.pose === null ? -Infinity : t);
      }
      const p = at(layer.near);
      const breath = layer.who ? BREATHE * Math.sin((t / BREATHE_SECONDS) * Math.PI * 2 + phase) : 0;
      const hopT = (t - entry.posedAt) / HOP_SECONDS;
      const hop = hopT >= 0 && hopT < 1 ? Math.sin(Math.PI * hopT) * HOP * entry.look.height : 0;
      // A layer's picture may be kept sharper than the painting (a drawn character): its size in
      // the painting is its width there.
      const k = (p.scale * entry.look.width) / image.width;
      image.setPosition(p.left + pivot[0] * p.scale, p.top + (pivot[1] - hop) * p.scale)
        .setScale(k, k * (1 + breath))
        .setVisible(!layer.who || shown.cast);
      if (entry.water) {
        // The water keeps flowing on the clock, even while the shot is paused or held at its end.
        entry.water.time = this.time.now / 1000;
        entry.water.origin = [p.left, p.top];
        entry.water.scale = p.scale;
        entry.water.on = shown.water;
      }
    }

    for (const c of this.cast) {
      // Where it stands, or where it has run to by now along its path; drawn in front of the layer
      // under its feet there, which changes as it runs further in.
      const spot = c.spot.path ? pathAt(c.spot.path, t) : c.spot;
      // A character that changes pose (`poses`) shows its new picture, with a small hop (not a
      // runner who stops: it just stands).
      const pose = castAt(c.spot, t);
      if (pose.who !== c.who) this.showCastPose(c, pose.who, pose.since);
      const hopT = (t - c.since) / HOP_SECONDS;
      const poseHop = !c.spot.path && hopT >= 0 && hopT < 1 ? Math.sin(Math.PI * hopT) * (c.look.hop ?? HOP) : 0;
      // Standing still in a single picture, it breathes, stretching up a little from its feet.
      const still = !spot.moving && c.look.frames.length === 1;
      const breath = still ? (c.look.breathe ?? CAST_BREATHE) * Math.sin((t / BREATHE_SECONDS) * Math.PI * 2 + c.phase * 5) : 0;
      const height = pose.height ?? spot.height;
      const near = nearnessAt(this.manifest.depth, spot.x, spot.y);
      const p = at(near);
      const frame = Math.floor(t * (c.look.fps ?? 0)) % c.look.frames.length;
      const x = p.left + spot.x * p.scale;
      const y = p.top + spot.y * p.scale;
      const size = (height ? height / c.sprite.frame.height : c.look.scale) * p.scale;
      // Running: a hop with each step, leaning into the run.
      const step = spot.moving && c.look.run ? Math.abs(Math.sin((t * c.look.run + c.phase) * Math.PI)) : 0;
      const hop = (step * RUN_BOB + poseHop) * c.sprite.frame.height * size;
      const lean = spot.moving && c.look.run ? RUN_LEAN + RUN_ROCK * Math.cos((t * c.look.run + c.phase) * Math.PI * 2) : 0;
      const fade = c.spot.path ? Math.min(1, Math.max(0, (t - c.spot.path[0].t) / RUN_FADE)) : 1;
      c.sprite.setTexture(`story-${c.who}-${frame}`).setPosition(x, y - hop).setScale(size, size * (1 + breath)).setRotation(lean)
        .setDepth(this.inFront(near)).setAlpha(fade).setVisible(shown.cast && fade > 0);
      const w = c.sprite.width * size * SHADOW_WIDTH * (1 - RUN_SHADOW * step);
      c.shadow.setPosition(x, y).setDisplaySize(w, w * 0.22).setAlpha(SHADOW_ALPHA * fade * (1 - RUN_SHADOW * step))
        .setDepth(this.inFront(near)).setVisible(shown.cast && fade > 0);
      const tall = height ?? c.sprite.frame.height * c.look.scale;
      c.dust.forEach((image, k) => {
        const d = dustAt([spot.x, spot.y], k, t + c.phase, tall, c.spot.flip ? 1 : -1);
        image.setPosition(p.left + d.x * p.scale, p.top + d.y * p.scale)
          .setDisplaySize(d.size * p.scale, d.size * 0.7 * p.scale).setAlpha(d.alpha * fade)
          .setDepth(this.inFront(near)).setVisible(shown.cast && shown.life && fade > 0);
      });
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
      const flare = flareAt(g.flare, t);
      // A glow that lights up during the shot (`from`) is dark before, and fades in as it flares;
      // one that goes out (`until`: its holder changes pose) fades out as quickly.
      const lit = (g.from === undefined ? 1 : flareAt({ t: g.from, seconds: GLOW_LIGHT_UP }, t))
        * (g.until === undefined ? 1 : 1 - flareAt({ t: g.until, seconds: GLOW_LIGHT_UP }, t));
      const size = g.radius * 2 * p.scale * (1 + FLARE_GROW * flare);
      const alpha = GLOW_ALPHA[0] + (GLOW_ALPHA[1] - GLOW_ALPHA[0]) * pulse;
      g.image.setPosition(p.left + g.x * p.scale, p.top + g.y * p.scale)
        .setDisplaySize(size, size * 1.4)
        .setAlpha((alpha + (FLARE_ALPHA - alpha) * flare) * lit)
        .setVisible(shown.glows && lit > 0);
    }

    this.placeFlying(t, at, shown);
    this.placeLife(t, at, shown);

    // The words: one line for the shot, or lines that change at set times, fading in. A spoken one
    // shows in a bubble over its speaker when they're in the shot; the rest in the dialog box.
    const bubbled = this.bubble.place(this.shot.words, t, shown.words, (who) => this.headOf(who));
    this.dialog.place(this.shot.words, t, shown.words && !bubbled);
    this.dark.setAlpha(fadeAt(this.shot.fade, this.shot.seconds, t));
  }

  /**
   * The top middle of speaker `who`'s picture on the screen (a cast member, or a character drawn
   * over the painting), or null when they aren't in the shot now.
   */
  headOf(who) {
    const seen = (image) => image.visible && image.alpha > 0;
    const pictures = [
      ...this.cast.filter((c) => speakerOf(c.who) === who).map((c) => c.sprite),
      ...this.layers.filter((entry) => speakerOf(entry.layer.who) === who).map((entry) => entry.image),
    ].filter(seen);
    if (!pictures.length) return null;
    const bounds = pictures[0].getBounds();
    return { x: bounds.centerX, y: bounds.top };
  }

  /** Puts each flying thing, its glow and its trail where they are at `t` seconds (storyFlight.js). */
  placeFlying(t, at, shown) {
    for (const { fly, near, glow, trail, image } of this.flying) {
      const p = at(near);
      const f = flightAt(fly.path, t, fly.away, fly.into);
      const x = p.left + f.x * p.scale;
      const y = p.top + f.y * p.scale;
      const width = f.width * p.scale;
      image.setPosition(x, y).setScale(width / image.width).setRotation(f.tip).setAlpha(f.alpha).setVisible(f.alpha > 0);
      const pulse = 0.5 + 0.5 * Math.sin(t * GLOW_PULSE * Math.PI * 2);
      const size = fly.glow.radius * 2 * p.scale * (0.9 + 0.2 * pulse);
      glow.setPosition(x, y).setDisplaySize(size, size)
        .setAlpha((GLOW_ALPHA[0] + (GLOW_ALPHA[1] - GLOW_ALPHA[0]) * pulse) * f.alpha).setVisible(shown.glows && f.alpha > 0);
      trail.forEach((spark, k) => {
        const back = flightAt(fly.path, t - (k + 1) * TRAIL_GAP, fly.away, fly.into);
        const moved = Math.min(1, Math.hypot(back.x - f.x, back.y - f.y) / TRAIL_FULL);
        const fade = 1 - k / TRAIL_SPARKS;
        const s = TRAIL_SIZE * fade * p.scale;
        spark.setPosition(p.left + back.x * p.scale, p.top + back.y * p.scale).setDisplaySize(s, s)
          .setAlpha(fade * moved * back.alpha).setVisible(shown.sparkles && moved > 0);
      });
    }
  }

  /** Puts the haze, smoke, petals and birds where they are at `t` seconds. */
  placeLife(t, at, shown) {
    if (this.haze) {
      const p = at(this.haze.near);
      this.haze.image.setPosition(p.left, p.top)
        .setDisplaySize(this.manifest.width * p.scale, this.manifest.height * p.scale)
        .setVisible(shown.haze);
    }
    for (const s of this.smoke) {
      const p = at(s.near);
      const puff = puffAt(s.chimney, s.k, t);
      s.image.setPosition(p.left + puff.x * p.scale, p.top + puff.y * p.scale)
        .setDisplaySize(puff.size * p.scale, puff.size * p.scale)
        .setAlpha(puff.alpha).setVisible(shown.life);
    }
    if (this.petals.length) {
      const { area, near } = this.shot.petals;
      const p = at(near);
      for (const petal of this.petals) {
        const f = petalAt(area, petal.seed, t);
        petal.image.setPosition(p.left + f.x * p.scale, p.top + f.y * p.scale)
          .setDisplaySize(PETAL_SIZE * p.scale, PETAL_SIZE * 0.6 * p.scale * Math.max(0.15, Math.abs(f.flutter)))
          .setRotation(f.turn).setAlpha(f.alpha).setVisible(shown.life);
      }
    }
    for (const { fall, near, mists, streaks, drops } of this.falls) {
      const p = at(near);
      const put = (image, x, y, w, h, alpha) => image.setPosition(p.left + x * p.scale, p.top + y * p.scale)
        .setDisplaySize(w * p.scale, h * p.scale).setAlpha(alpha).setVisible(shown.water);
      streaks.forEach((image, k) => {
        const f = streakAt(fall, k, t);
        put(image, f.x, f.y, STREAK_WIDTH, FALL_STREAK, f.alpha);
      });
      mists.forEach((image, k) => {
        const f = mistAt(fall, k, t);
        put(image, f.x, f.y, f.size, f.size * 0.6, f.alpha);
      });
      drops.forEach((image, k) => {
        const f = dropAt(fall, k, t);
        put(image, f.x, f.y, DROP_SIZE, DROP_SIZE, f.alpha);
      });
    }
    if (this.birds.length) {
      const p = at(this.layers[0].layer.near);
      for (const bird of this.birds) {
        const b = birdAt(this.shot.birds.area, bird.seed, t);
        bird.image.setPosition(p.left + b.x * p.scale, p.top + b.y * p.scale)
          .setDisplaySize(BIRD_SIZE * p.scale, BIRD_SIZE * 0.7 * p.scale * b.flap)
          .setVisible(shown.life);
      }
    }
  }

  /** Skips to the shot's end (its Skip button): the game hears 'story-skip'. */
  skip() {
    this.time0 = this.shot.seconds;
    this.events.emit('story-skip', this.shotId);
  }

  /** The shot's time, in seconds, for the preview's slider. */
  get seconds() {
    return this.time0;
  }

  set seconds(t) {
    this.time0 = Math.min(this.shot.seconds, Math.max(0, t));
  }
}
