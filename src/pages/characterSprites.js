// The character gallery's sprites page (characters.html, only in development: npm run dev, then
// /characters.html): every character the adventure plays as frames (data/adventure/characterGallery.js),
// each on a card at its size in the game, its feet on the card's ground line, playing its moves as
// the game plays them: the art and the animations are loaded and made by the game's own code
// (scenes/adventureLoading.js, characterLoading.js). A move's name on a card plays it; a move played
// once in the game plays again after a pause. The wheel scrolls. The puppets have puppets.html.
import Phaser from 'phaser';
import { GALLERY_GROUPS, galleryCharacters } from '../data/adventure/characterGallery.js';
import { loadCoreArt, makeCoreAnims } from '../scenes/adventureLoading.js';
import { loadAllLevelArt, makeAllLevelAnims } from '../scenes/adventureLevelArt.js';
import { loadCharacters, makeCharacterAnims } from '../scenes/characterLoading.js';
import { ADVENTURE_CHARACTERS } from '../scenes/AdventureBootScene.js';
import { oakFrameKey } from '../data/adventure/giant.js';
import { PACK_CHARACTERS, PACK_CHARACTERS_PATH, packAnimKey, packCharacterKey } from '../data/adventure/packCharacters.js';

// The cards' look and room (px).
const CARD = { minW: 210, pad: 18, gap: 16, labelH: 30, moveH: 22, ground: 0x6b4b2a, fill: 0x2b3550, line: 0x456 };
const MARGIN = 24, GROUP_H = 44;
const AGAIN_MS = 700; // a move played once: the pause before it plays again
const TEXT = { fontFamily: 'system-ui, sans-serif', color: '#eeeeff' };

class CharacterSpritesScene extends Phaser.Scene {
  constructor() { super('CharacterSprites'); }

  preload() {
    this.add.text(20, 20, 'Loading the game\'s art...', { ...TEXT, fontSize: '20px' });
    loadCoreArt(this);
    loadAllLevelArt(this);
    loadCharacters(this, ADVENTURE_CHARACTERS);
    // The packs' characters not in the game yet: their list, then each one's atlas in it.
    this.load.once('filecomplete-json-pack-characters', (key, type, list) => {
      for (const c of PACK_CHARACTERS) {
        if (list[c.id]) this.load.multiatlas(packCharacterKey(c.id), `${PACK_CHARACTERS_PATH}/${c.id}.json`, PACK_CHARACTERS_PATH);
      }
    });
    this.load.json('pack-characters', `${PACK_CHARACTERS_PATH}/pack-characters.json`);
  }

  create() {
    this.children.removeAll();
    makeCoreAnims(this);
    makeAllLevelAnims(this);
    makeCharacterAnims(this, ADVENTURE_CHARACTERS);
    const characters = galleryCharacters().map((c) => this.ready(c)).filter((c) => c.anims.length);
    this.layout(characters);
    // The wheel scrolls the page.
    this.input.on('wheel', (pointer, over, dx, dy) => this.scrollBy(dy));
    this.scale.on('resize', () => this.scrollBy(0));
    document.getElementById('speed').onchange = (e) => { this.anims.globalTimeScale = Number(e.target.value); };
  }

  // A character with its animations made: those the game plays in code, and the Walking Oak's, from
  // its frame list; only those whose pictures are here.
  ready(c) {
    if (c.pack) {
      const info = this.cache.json.get('pack-characters')?.[c.id];
      if (!info || !this.textures.exists(packCharacterKey(c.id))) return { ...c, anims: [] };
      const anims = Object.entries(info.moves).map(([move, { frames, fps, loop }]) => ({
        name: move, key: packAnimKey(c.id, move), frames: Array.from({ length: frames }, (_, i) => ({ key: packCharacterKey(c.id), frame: `${move}-${i}` })), fps, repeat: loop ? -1 : 0,
      }));
      c = { ...c, anims, origin: { x: info.feet.x / info.frameW, y: info.feet.y / info.frameH } };
    }
    if (c.oak) {
      const manifest = this.cache.json.get('oak-frames');
      if (!manifest) return { ...c, anims: [] };
      const anims = Object.entries(manifest.anims).map(([move, { frames, fps, loop }]) => ({
        name: move, key: `gallery-oak-${move}`, frames: Array.from({ length: frames }, (_, i) => ({ key: oakFrameKey(move, i) })), fps, repeat: loop ? -1 : 0,
      }));
      c = { ...c, anims, origin: { x: 0.5, y: manifest.footY / manifest.frameH } };
    }
    const anims = c.anims.filter((a) => {
      if (!a.frames) return this.anims.exists(a.key);
      if (!a.frames.every((f) => this.textures.exists(f.key) && (f.frame === undefined || this.textures.get(f.key).has(f.frame)))) return false;
      if (!this.anims.exists(a.key)) this.anims.create({ key: a.key, frames: a.frames, frameRate: a.fps, repeat: a.repeat });
      return true;
    });
    return { ...c, anims };
  }

  // The cards, group by group, in rows as wide as the window.
  layout(characters) {
    const width = this.scale.width;
    let y = MARGIN;
    for (const group of GALLERY_GROUPS) {
      const inGroup = characters.filter((c) => c.group === group);
      if (!inGroup.length) continue;
      this.add.text(MARGIN, y, group, { ...TEXT, fontSize: '24px', fontStyle: 'bold' });
      y += GROUP_H;
      // Each card's size: its character's biggest frame, at its size, and room for its moves.
      const cards = inGroup.map((c) => ({ c, ...this.sizeOf(c) }));
      let row = [], rowW = MARGIN;
      const flush = () => {
        if (!row.length) return;
        const h = Math.max(...row.map((card) => card.h));
        let x = MARGIN;
        for (const card of row) { this.card(card, x, y, h); x += card.w + CARD.gap; }
        y += h + CARD.gap;
        row = []; rowW = MARGIN;
      };
      for (const card of cards) {
        if (row.length && rowW + card.w > width - MARGIN) flush();
        row.push(card); rowW += card.w + CARD.gap;
      }
      flush();
      y += CARD.gap;
    }
    this.contentH = y;
  }

  // A card's size: room for the character's widest and tallest frames, its name and its moves.
  sizeOf(c) {
    let fw = 0, fh = 0;
    for (const a of c.anims) {
      for (const { frame } of this.anims.get(a.key).frames) {
        fw = Math.max(fw, frame.realWidth * c.scale);
        fh = Math.max(fh, frame.realHeight * c.scale);
      }
    }
    const w = Math.max(CARD.minW, Math.ceil(fw) + CARD.pad * 2);
    const perRow = Math.max(1, Math.floor((w - CARD.pad * 2) / 90));
    const movesH = Math.ceil(c.anims.length / perRow) * CARD.moveH;
    return { w, h: Math.ceil(fh) + CARD.pad * 2 + CARD.labelH + movesH, spriteH: Math.ceil(fh), perRow };
  }

  // One card: its character on its ground line, playing; its name; its moves to pick.
  card({ c, w, spriteH, perRow }, x, y, h) {
    this.add.rectangle(x, y, w, h, CARD.fill).setOrigin(0).setStrokeStyle(1, CARD.line);
    const groundY = y + CARD.pad + spriteH;
    this.add.rectangle(x + 8, groundY, w - 16, 3, CARD.ground).setOrigin(0, 0);
    const sprite = this.add.sprite(x + w / 2, groundY, c.anims[0].key).setOrigin(c.origin.x, c.origin.y).setScale(c.scale);
    this.add.text(x + CARD.pad, groundY + 8, c.name, { ...TEXT, fontSize: '16px', fontStyle: 'bold' });
    const labels = c.anims.map((a, i) => {
      const col = i % perRow, rowN = Math.floor(i / perRow);
      const label = this.add.text(x + CARD.pad + col * ((w - CARD.pad * 2) / perRow), groundY + 8 + CARD.labelH + rowN * CARD.moveH, a.name, { ...TEXT, fontSize: '13px', color: '#9ab' })
        .setInteractive({ useHandCursor: true });
      label.on('pointerdown', () => play(i));
      return label;
    });
    let current = 0;
    const play = (i) => {
      current = i;
      labels.forEach((l, n) => l.setColor(n === i ? '#ffb070' : '#99aabb'));
      sprite.play(c.anims[i].key);
    };
    // A move played once plays again after a pause.
    sprite.on('animationcomplete', () => this.time.delayedCall(AGAIN_MS, () => { if (sprite.anims.currentAnim?.key === c.anims[current].key) sprite.play(c.anims[current].key); }));
    play(0);
  }

  scrollBy(dy) {
    const cam = this.cameras.main;
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY + dy, 0, Math.max(0, this.contentH - this.scale.height));
  }
}

const parent = document.getElementById('game');
new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#1d2433',
  scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
  render: { antialias: true },
  audio: { noAudio: true },
  scene: [CharacterSpritesScene],
});
