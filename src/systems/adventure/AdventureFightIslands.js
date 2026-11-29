import { ONE_WAY, TILE } from '../adventureMap.js';
import { OWL_FIGHT, owlFxKey } from '../../data/adventure/owl.js';
import { FightIslands, placeIslands } from './fightIslands.js';
import { rockLayout } from './rockLayout.js';

// The floating islands in the Storm Owl's fight places (the owner's wish, 2026-11-29): its rockets
// break them, OWL_FIGHT.islands.hits shots each (fightIslands.js keeps count). (Its storm's feathers
// fall through them to the ground: the owner's later wish.)
// Each hit cracks it more: the owl's own crack art, cut to the island's shape so no crack shows past
// its edge, fainter after the first hit, all over it after the second. The last hit shakes it, then it
// breaks: its pieces tumble down with rock chunks and dust, its grass and vines with them, and it's
// gone: he falls if he's on it, and the owl's feathers fall on through. Feathers stuck in it drop. If the
// fight starts over (he lost a heart), its islands are whole again; after a fight won they stay broken.

// Its look: the cracks' strength after each hit (alpha, and how much of the island's width the crack
// picture spans, a share, never bigger than drawn); the shake before it breaks (seconds, px); its
// pieces' fall (px down, seconds, how far they spin, degrees) and its rock chunks (how many a tile);
// the camera's shake as it breaks (seconds, strength); depths: the cracks just over the tiles.
const LOOK = {
  cracks: [{ alpha: 0.75, width: 0.55 }, { alpha: 1, width: 1 }],
  shakeS: 0.3, shake: 3,
  fall: 420, fallS: 0.8, spin: 40, chunks: 2,
  cameraS: 0.18, camera: 0.004,
  depth: 2.05,
};

export class AdventureFightIslands {
  // places: the fight places ({ left, right }); the scene's tiles (its layout and ground layer), its art,
  // and its sounds. dropFeathers(left, right, y): world px, the owl's feathers stuck there fall.
  constructor(scene, places, { dropFeathers = () => {} } = {}) {
    this.scene = scene;
    this.dropFeathers = dropFeathers;
    // (A rock's top is island cells too, but never breaks.)
    const rocks = new Set();
    for (const rock of scene.level.rocks ?? []) for (const { row, from, to } of rockLayout(rock).tops) for (let c = from; c <= to; c++) rocks.add(`${c},${row}`);
    this.rules = new FightIslands(places.map((p) => placeIslands(scene.layout.tiles, p, ONE_WAY, (c, r) => rocks.has(`${c},${r}`))), OWL_FIGHT.islands.hits);
    this.looks = new Map(); // island -> { tiles (their numbers, saved to mend it), cracks (image), pieces }
  }

  // The fight at place `i` begins (or ends: -1).
  fight(i) { this.rules.fight(i); }

  // One of the owl's rockets or storm feathers landed at (x, y), world px, on the top of what's there.
  impact(x, y) {
    const island = this.rules.hit(Math.floor(x / TILE), Math.round(y / TILE));
    if (!island) return;
    const look = this.lookOf(island);
    if (!island.broken) {
      this.crack(island, look, Math.min(island.hits, LOOK.cracks.length) - 1);
      this.scene.audio?.playSfx('islandCrack');
      this.puff(x, y);
    } else this.breakUp(island, look);
  }

  // What's kept of an island while it's being broken: its tiles' numbers (as drawn, and in the
  // level's map), to mend it.
  lookOf(island) {
    if (!this.looks.has(island)) {
      const tiles = [];
      const map = [];
      for (let col = island.left; col <= island.right; col++) {
        tiles.push(this.scene.groundLayer.getTileAt(col, island.row)?.index ?? -1);
        map.push(this.scene.layout.tiles[island.row][col]);
      }
      this.looks.set(island, { tiles, map, cracks: null, pieces: [], plants: [] });
    }
    return this.looks.get(island);
  }

  // A picture of the island as it is, cracked (`stage`: LOOK.cracks; -1 none), drawn on a canvas: its
  // tiles, then the crack art over them, kept only where the island is (so none shows past its edge).
  picture(island, look, stage) {
    const { scene } = this, width = (island.right - island.left + 1) * TILE, key = `fight-island-${island.row}-${island.left}-${stage}`;
    if (scene.textures.exists(key)) return key;
    const canvas = scene.textures.createCanvas(key, width, TILE), ctx = canvas.getContext();
    const tileset = scene.groundLayer.tileset[0], source = tileset.image.getSourceImage();
    look.tiles.forEach((index, i) => {
      const at = tileset.getTileTextureCoordinates(index);
      if (at) ctx.drawImage(source, at.x, at.y, TILE, TILE, i * TILE, 0, TILE, TILE);
    });
    const crack = scene.textures.exists(owlFxKey('cracks')) ? scene.textures.get(owlFxKey('cracks')).getSourceImage() : null;
    if (stage >= 0 && crack) {
      const C = LOOK.cracks[stage], scale = Math.min(1, (width * C.width) / crack.width), w = crack.width * scale, h = crack.height * scale;
      ctx.globalCompositeOperation = 'source-atop'; // only on the island's own pixels
      ctx.globalAlpha = C.alpha;
      // Across it (a second, flipped, where one isn't wide enough), its middle a little under the top.
      for (let x = (width - w) / 2 - (Math.ceil(width / w) - 1) * (w / 2); x < width; x += w) ctx.drawImage(crack, x, TILE * 0.35 - h / 2, w, h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    // Each tile of it a frame of its own, for its pieces as it breaks.
    look.tiles.forEach((_, i) => canvas.add(`piece-${i}`, 0, i * TILE, 0, TILE, TILE));
    canvas.refresh();
    return key;
  }

  // Cracked more: its cracks' picture over its tiles.
  crack(island, look, stage) {
    look.cracks?.destroy();
    look.cracks = this.scene.add.image(island.left * TILE, island.row * TILE, this.picture(island, look, stage)).setOrigin(0, 0).setDepth(LOOK.depth);
  }

  // A puff of dust and a chip or two where a shot hit it.
  puff(x, y) {
    const { scene } = this, dust = owlFxKey('puff-1');
    if (scene.textures.exists(dust)) {
      const puff = scene.add.image(x, y, dust).setScale(0.5).setAlpha(0.8).setDepth(LOOK.depth + 0.1);
      scene.tweens.add({ targets: puff, y: y - 30, scale: 0.8, alpha: 0, duration: 500, onComplete: () => puff.destroy() });
    }
    this.chunks(x, y, 1);
  }

  // Rock chunks (the world's, as cracked floor's) thrown up from (x, y) and falling away.
  chunks(x, y, count) {
    const { scene } = this;
    const keys = ['chunk-1', 'chunk-2', 'chunk-3'].map((n) => scene.art(n)).filter((k) => scene.textures.exists(k));
    for (let i = 0; i < count && keys.length; i++) {
      const across = (Math.random() - 0.5) * 120, chunk = scene.add.image(x, y, keys[i % keys.length]).setDepth(LOOK.depth + 0.1);
      scene.tweens.add({ targets: chunk, x: x + across, angle: across * 3, duration: 700 });
      scene.tweens.add({ targets: chunk, y: y - 40 - Math.random() * 30, duration: 220, ease: 'Quad.easeOut',
        onComplete: () => scene.tweens.add({ targets: chunk, y: chunk.y + 260, alpha: 0, duration: 480, ease: 'Quad.easeIn', onComplete: () => chunk.destroy() }) });
    }
  }

  // Its last hit: it shakes (still standing), then breaks and falls.
  breakUp(island, look) {
    const { scene } = this, layer = scene.groundLayer, key = this.picture(island, look, LOOK.cracks.length - 1);
    look.cracks?.destroy();
    look.cracks = null;
    // Its tiles hidden behind its pieces, which shake.
    for (let col = island.left; col <= island.right; col++) layer.getTileAt(col, island.row)?.setVisible(false);
    look.pieces = look.tiles.map((_, i) => scene.add.image((island.left + i) * TILE + TILE / 2, island.row * TILE + TILE / 2, key, `piece-${i}`).setDepth(2));
    const shake = scene.tweens.add({ targets: look.pieces, x: `+=${LOOK.shake}`, duration: 40, yoyo: true, repeat: -1 });
    scene.audio?.playSfx('islandCrack');
    scene.time.delayedCall(LOOK.shakeS * 1000, () => {
      shake.stop();
      if (!island.broken) return; // mended meanwhile
      this.fall(island, look);
    });
  }

  fall(island, look) {
    const { scene } = this, layer = scene.groundLayer, top = island.row * TILE;
    // Gone: nothing to stand on, and the owl's feathers fall on through.
    for (let col = island.left; col <= island.right; col++) {
      layer.removeTileAt(col, island.row);
      scene.layout.tiles[island.row][col] = -1;
    }
    this.dropFeathers(island.left * TILE, (island.right + 1) * TILE, top);
    scene.audio?.playSfx('islandBreak');
    scene.cameras.main.shake(LOOK.cameraS * 1000, LOOK.camera);
    // Its pieces tumble down, apart; rock chunks and dust fly.
    look.pieces.forEach((piece, i) => {
      const middle = (look.pieces.length - 1) / 2, away = i - middle || (Math.random() < 0.5 ? -0.5 : 0.5);
      piece.x = (island.left + i) * TILE + TILE / 2;
      scene.tweens.add({ targets: piece, x: piece.x + away * 30, y: piece.y + LOOK.fall, angle: away * LOOK.spin, alpha: 0, duration: LOOK.fallS * 1000, ease: 'Quad.easeIn' });
      this.chunks(piece.x, top + TILE * 0.3, LOOK.chunks);
    });
    for (const side of [-1, 1]) {
      const cloud = owlFxKey(side < 0 ? 'cloud-1' : 'cloud-2');
      if (!scene.textures.exists(cloud)) continue;
      const x = (side < 0 ? island.left : island.right + 1) * TILE, puff = scene.add.image(x, top + TILE * 0.3, cloud).setScale(0.4).setFlipX(side < 0).setAlpha(0.9).setDepth(LOOK.depth + 0.1);
      scene.tweens.add({ targets: puff, x: x + side * 60, scale: 0.55, alpha: 0, duration: 700, onComplete: () => puff.destroy() });
    }
    // Its grass on top and vines under it go with it.
    look.plants = (scene.decor ?? []).filter((d) => {
      const col = Math.floor(d.x / TILE);
      return col >= island.left && col <= island.right && (Math.abs(d.y - top) <= TILE / 2 || Math.abs(d.y - (top + TILE)) <= TILE / 2);
    });
    for (const plant of look.plants) plant.startY = plant.y; // where it grows, to mend it
    scene.tweens.add({ targets: look.plants, y: `+=${LOOK.fall}`, alpha: 0, duration: LOOK.fallS * 1000, ease: 'Quad.easeIn' });
  }

  // The fight at place `i` starts over (he lost a heart): its islands whole again, as they were.
  mend(i) {
    const { scene } = this, layer = scene.groundLayer;
    for (const island of this.rules.mend(i)) {
      const look = this.looks.get(island);
      if (!look) continue;
      look.cracks?.destroy();
      for (const piece of look.pieces) { scene.tweens.killTweensOf(piece); piece.destroy(); }
      look.tiles.forEach((index, n) => {
        const col = island.left + n;
        if (index < 0) return;
        const tile = layer.putTileAt(index, col, island.row);
        tile.setVisible(true);
        tile.setCollision(false, false, true, false, false); // an island: solid only on top
        scene.layout.tiles[island.row][col] = look.map[n];
      });
      for (const plant of look.plants) {
        scene.tweens.killTweensOf(plant);
        plant.setAlpha(1);
        plant.y = plant.startY;
      }
      this.looks.delete(island);
    }
  }
}
