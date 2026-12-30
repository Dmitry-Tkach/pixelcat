// The character gallery's puppets page (puppets.html, only in development: npm run dev, then
// /puppets.html): the characters built from parts and moved by code, by the game's own code:
// - the Storm Owl and its little owls, posed by its rig (systems/adventure/owlRig.js) as the level
//   draws them (AdventureOwl.js, AdventureOwlets.js), each move picked from the bar, at their sizes
//   in the level, beside Pix;
// - the Rootbreaker: the boss himself (entities/AdventureRootbreaker.js), fighting a Pix who stands
//   still, in any of his three phases. His blows don't hurt here;
// - Rocco the Rat King's puppet (data/adventure/roccoPuppet.js, systems/adventure/roccoRig.js): his
//   idle, with his faces and his feelings (his drawn heads, data/adventure/roccoHeads.js), big enough
//   to see him well: he has no size in the game yet (there, Rocco plays his frames, characters.html).
// The sprites (characters played as frames) have characters.html. (The Storm Owl's own page,
// owl-preview.html, has its faces, flight and attacks too.)
import Phaser from 'phaser';
import { loadCoreArt, makeCoreAnims } from '../scenes/adventureLoading.js';
import { loadAllLevelArt, makeAllLevelAnims } from '../scenes/adventureLevelArt.js';
import { loadCharacters, makeCharacterAnims } from '../scenes/characterLoading.js';
import { ADVENTURE_CHARACTERS } from '../scenes/AdventureBootScene.js';
import { ADVENTURE_HERO } from '../data/adventure/index.js';
import { CHARACTERS, animKey } from '../data/characters.js';
import { PAWS_FRAME } from '../data/adventure/heroes.js';
import { OWL_CHASE, OWLETS, owlPartKey, owletPartKey } from '../data/adventure/owl.js';
import { OWL_MOVES, owlPose } from '../systems/adventure/owlRig.js';
import { facingParts } from '../systems/adventure/owlFlight.js';
import { AdventureRootbreaker } from '../entities/AdventureRootbreaker.js';
import { ROOTBREAKER } from '../data/adventure/rootbreaker.js';
import { Effects } from '../ui/Effects.js';
import { TILE } from '../systems/adventureMap.js';
import { ROCCO_FACES, ROCCO_PATH } from '../data/adventure/roccoPuppet.js';
import { ROCCO_EMOTES, ROCCO_HEADS_PATH } from '../data/adventure/roccoHeads.js';
import { IDLE as ROCCO_IDLE_LOOK, roccoPose } from '../systems/adventure/roccoRig.js';

// The stage: what's shown, in its own px, fitted to the window.
const STAGE = { w: 1280, h: 720, ground: 600 };
const PIX_X = 180;
// Where the Storm Owl and its little owls are, on the stage.
const OWL_AT = { x: 640, y: 330 };
const OWLETS_AT = [{ x: 1000, y: 200 }, { x: 1110, y: 330 }, { x: 1000, y: 460 }];
// The Rootbreaker's arena (cells): as in a level, his middle's column and the floor's row.
const RB = { col: 12, floor: 12, arena: { left: 2, right: 22 } };

const bar = (id) => document.getElementById(id);
const button = (parent, label, onClick) => {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = onClick;
  bar(parent).append(b);
  return b;
};
const choose = (parent, picked) => { for (const b of bar(parent).children) b.classList.toggle('on', b === picked); };

// Pix standing on the ground, breathing, at his size in the game: for size.
function addPix(scene, x, groundY) {
  const look = ADVENTURE_HERO.character;
  return scene.add.sprite(x, groundY, animKey(look, 'idle')).play(animKey(look, 'idle'))
    .setOrigin(PAWS_FRAME.middle / PAWS_FRAME.w, PAWS_FRAME.feet / PAWS_FRAME.h).setScale(CHARACTERS[look].scale * ADVENTURE_HERO.scale);
}

// The camera fitted to show a box of the world whole, in the middle of the window.
function fit(scene, box) {
  const cam = scene.cameras.main;
  const zoom = Math.min(scene.scale.width / box.w, scene.scale.height / box.h);
  cam.setZoom(zoom).centerOn(box.x + box.w / 2, box.y + box.h / 2);
}

class LoadScene extends Phaser.Scene {
  constructor() { super('Load'); }

  preload() {
    this.add.text(20, 20, 'Loading the game\'s art...', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#eeeeff' });
    loadCoreArt(this);
    loadAllLevelArt(this);
    loadCharacters(this, ADVENTURE_CHARACTERS);
  }

  create() {
    this.children.removeAll();
    makeCoreAnims(this);
    makeAllLevelAnims(this);
    makeCharacterAnims(this, ADVENTURE_CHARACTERS);
    for (const [key, label] of [['Owls', 'Storm Owl and its little owls'], ['Rootbreaker', 'The Rootbreaker'], ['Rocco', 'Rocco (puppet)']]) {
      const b = button('pick', label, () => { choose('pick', b); this.scene.stop('Owls').stop('Rootbreaker').stop('Rocco').run(key); });
      if (key === 'Owls') choose('pick', b);
    }
    bar('speed').onchange = (e) => { this.game.registry.set('speed', Number(e.target.value)); };
    this.scene.run('Owls');
  }
}

// The Storm Owl and its little owls, playing the move picked, their eyes on Pix.
class OwlsScene extends Phaser.Scene {
  constructor() { super('Owls'); }

  create() {
    bar('controls').replaceChildren();
    this.add.rectangle(0, STAGE.ground, STAGE.w, STAGE.h - STAGE.ground, 0x4a3524).setOrigin(0);
    this.pix = addPix(this, PIX_X, STAGE.ground);
    this.parts = this.cache.json.get('owl-parts').parts;
    const owlets = this.cache.json.get('owlet-parts');
    this.colours = owlets?.colours ?? [];
    this.own = owlets?.parts ?? {};
    this.move = 'fly';
    this.t = 0;
    this.images = [];
    for (const name of Object.keys(OWL_MOVES)) {
      const b = button('controls', name, () => { this.move = name; this.t = 0; choose('controls', b); });
      if (name === this.move) choose('controls', b);
    }
    this.add.text(OWL_AT.x, STAGE.ground + 20, 'The Storm Owl', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#eeeeff' }).setOrigin(0.5, 0);
    this.add.text(OWLETS_AT[1].x, STAGE.ground + 20, 'Its little owls', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#eeeeff' }).setOrigin(0.5, 0);
    this.add.text(PIX_X, STAGE.ground + 20, 'Pix', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#eeeeff' }).setOrigin(0.5, 0);
    const refit = () => fit(this, { x: 0, y: 0, w: STAGE.w, h: STAGE.h });
    refit();
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  update(time, delta) {
    this.t += (delta / 1000) * (this.registry.get('speed') ?? 1);
    let used = 0;
    // Each one: the rig's pose for its move, turned to face Pix (on its left), drawn part by part.
    const draw = (at, size, colour) => {
      const m = OWL_MOVES[this.move], pose = m.pose(this.t % m.loop);
      const lookAt = { x: (at.x - PIX_X) / size, y: (STAGE.ground - 60 - at.y) / size }; // facing left: his way is ahead
      for (const p of facingParts(owlPose(this.parts, pose, undefined, this.t, lookAt), -1)) {
        const picture = this.parts[p.key];
        const texture = colour && this.own[p.key] ? owletPartKey(colour, p.key) : owlPartKey(p.key);
        const img = this.images[used] ?? (this.images[used] = this.add.image(0, 0, texture));
        used += 1;
        img.setTexture(texture).setPosition(at.x + p.x * size, at.y + p.y * size).setRotation(p.rotation).setScale(p.scaleX * size, p.scaleY * size)
          .setOrigin(p.pivot.x / picture.w, p.pivot.y / picture.h).setAlpha(p.alpha ?? 1).setVisible(true);
        const shade = Math.round(255 * (p.shade ?? 1));
        if (shade < 255) img.setTint((shade << 16) | (shade << 8) | shade); else img.clearTint();
      }
    };
    draw(OWL_AT, OWL_CHASE.size, null);
    OWLETS_AT.forEach((at, i) => draw(at, OWLETS.size, this.colours[i % Math.max(1, this.colours.length)]));
    for (let i = used; i < this.images.length; i++) this.images[i].setVisible(false);
  }
}

// The Rootbreaker himself, fighting a Pix who stands still in front of him.
class RootbreakerScene extends Phaser.Scene {
  constructor() { super('Rootbreaker'); }

  // phase: the one his fight starts in (0 to 2).
  init({ phase = 0 } = {}) { this.phase = phase; }

  create() {
    bar('controls').replaceChildren();
    // What the boss uses of a level's scene: its effects, its sounds (silent here) and the cat's rounds.
    this.effects = new Effects(this);
    this.audio = { playSfx() {}, startRecording() {} };
    this.moves = { bullets: this.physics.add.group(), bulletStops() {}, isDashing: false };
    const floorY = RB.floor * TILE;
    this.add.rectangle(RB.arena.left * TILE, floorY, (RB.arena.right - RB.arena.left + 1) * TILE, 3 * TILE, 0x4a3524).setOrigin(0);
    this.pix = addPix(this, (RB.arena.left + 4) * TILE, floorY);
    this.physics.add.existing(this.pix);
    this.pix.body.setAllowGravity(false).setSize(60, 110).setOffset(this.pix.width * this.pix.originX - 30, this.pix.height * this.pix.originY - 110);
    this.start(this.phase);
    // A phase from the start: the whole scene again, so nothing of his last fight is left running.
    ROOTBREAKER.phases.forEach((phase, i) => {
      const b = button('controls', `Phase ${i + 1}: ${phase.name}`, () => this.scene.restart({ phase: i }));
      if (i === this.phase) choose('controls', b);
    });
    const refit = () => {
      const { left, right, top, bottom } = this.boss.frame;
      fit(this, { x: left, y: top, w: right - left, h: bottom - top + 2 * TILE });
    };
    refit();
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
  }

  // His fight from the start, in a phase (his health just under where it starts). A blow that would
  // hurt Pix flashes him red.
  start(phase) {
    this.boss = new AdventureRootbreaker(this, {
      ...RB, cat: this.pix, onHurtCat: () => { this.pix.setTint(0xff8080); this.time.delayedCall(150, () => this.pix.clearTint()); }, onDefeated() {}, onShake() {},
    });
    if (phase > 0) this.boss.hp = Math.floor(ROOTBREAKER.health * ROOTBREAKER.phases[phase].from) - 1;
    this.boss.start();
  }

  update(time, delta) {
    this.boss.update(delta * (this.registry.get('speed') ?? 1));
  }
}

// Rocco the Rat King's puppet: drawn part by part, as his own preview draws him (rocco-rig-preview.html),
// into a canvas the scene shows, so every part keeps its exact turn and stretch. Alone, at `size` of his
// drawn parts (about 410 px tall), as he has no size in the game yet.
const ROCCO_STAGE = { x: 640, size: 0.42, canvas: { w: 600, h: 620 } };
const loadPicture = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => fail(new Error(src)); img.src = src; });

class RoccoScene extends Phaser.Scene {
  constructor() { super('Rocco'); }

  async create() {
    bar('controls').replaceChildren();
    this.add.rectangle(0, STAGE.ground, STAGE.w, STAGE.h - STAGE.ground, 0x4a3524).setOrigin(0);
    this.add.text(ROCCO_STAGE.x, STAGE.ground + 20, 'Rocco (puppet, not in the game yet)', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#eeeeff' }).setOrigin(0.5, 0);
    const refit = () => fit(this, { x: 0, y: 0, w: STAGE.w, h: STAGE.h });
    refit();
    this.scale.on('resize', refit);
    this.events.once('shutdown', () => this.scale.off('resize', refit));
    // His face (his drawn idle head, or a look on his puppet head) and his feeling, by their buttons.
    this.look = ROCCO_IDLE_LOOK;
    this.emote = null;
    this.t = 0;
    for (const name of [ROCCO_IDLE_LOOK, ...Object.keys(ROCCO_FACES)]) {
      const b = button('controls', name, () => { this.look = name; this.emote = null; choose('controls', b); });
      if (name === this.look) choose('controls', b);
    }
    for (const name of Object.keys(ROCCO_EMOTES)) {
      const b = button('controls', `feel: ${name}`, () => { this.emote = { name, start: this.t }; choose('controls', b); });
    }
    // His pictures: his parts and his drawn heads (loaded once).
    if (!this.pictures) {
      const manifest = await (await fetch(`/${ROCCO_PATH}/rocco.json`)).json();
      const heads = await (await fetch(`/${ROCCO_HEADS_PATH}/rocco-heads.json`)).json();
      this.pictures = Object.fromEntries(await Promise.all([
        ...Object.keys(manifest.parts).map(async (k) => [k, await loadPicture(`/${ROCCO_PATH}/${k}.png`)]),
        ...Object.keys(heads.heads).map(async (k) => [k, await loadPicture(`/${ROCCO_HEADS_PATH}/${k}.png`)]),
      ]));
    }
    const { w, h } = ROCCO_STAGE.canvas;
    if (this.textures.exists('rocco-puppet')) this.textures.remove('rocco-puppet');
    this.canvas = this.textures.createCanvas('rocco-puppet', w, h);
    this.add.image(ROCCO_STAGE.x, STAGE.ground, 'rocco-puppet').setOrigin(0.5, 1);
  }

  update(time, delta) {
    if (!this.canvas || !this.pictures) return;
    this.t += (delta / 1000) * (this.registry.get('speed') ?? 1);
    const { w, h } = ROCCO_STAGE.canvas, size = ROCCO_STAGE.size;
    const ctx = this.canvas.context;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const emote = this.emote && { name: this.emote.name, t: this.t - this.emote.start };
    // Each part at its place, its feet's middle at the canvas's bottom middle.
    for (const p of roccoPose(this.t, 'stand', this.look, emote).parts) {
      const img = this.pictures[p.picture];
      if (!img) continue;
      const [a, b, c, d] = p.m;
      ctx.setTransform(a * size, b * size, c * size, d * size, w / 2 + p.x * size, h + p.y * size);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.canvas.refresh();
  }
}

const parent = bar('game');
new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#8fc8ee',
  scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
  render: { antialias: true },
  audio: { noAudio: true },
  scene: [LoadScene, OwlsScene, RootbreakerScene, RoccoScene],
});
