import { TILE } from '../adventureMap.js';
import { ROCK, RUNE_STONE, runeStoneKey } from '../../data/adventure/rocks.js';

// A level's rune stones (data/adventure/rocks.js: rocks with look: 'rune', the owner's picture): each
// standing on its rock's foot, where the rock kit would have drawn it. The Storm Owl crashes into them
// in its fights (AdventureOwl.js tells crack): the stone cracks, its loose chunks fly off it and fall,
// and it stays cracked. If the fight starts over, mend puts them whole again.

export class AdventureRuneStones {
  constructor(scene, rocks) {
    this.scene = scene;
    this.info = scene.cache.json.get('rune-stone');
    this.stones = [];
    if (!this.info) return;
    for (const rock of rocks.filter((r) => r.look === 'rune')) {
      const c0 = Math.min(...rock.parts.map((p) => p.cols[0])), c1 = Math.max(...rock.parts.map((p) => p.cols[1]));
      const foot = { x: ((c0 + c1 + 1) / 2) * TILE, y: (Math.max(...rock.parts.map((p) => p.rows[1])) + 1) * TILE + RUNE_STONE.sink };
      const stone = { left: c0 * TILE, right: (c1 + 1) * TILE, foot, cracked: false, image: this.scene.add.image(0, 0, runeStoneKey('whole')).setDepth(ROCK.depth) };
      this.show(stone, 'whole');
      this.stones.push(stone);
    }
  }

  // Shows a stone as `look` ('whole' or 'cracked'), its foot on its place.
  show(stone, look) {
    const part = this.info.parts[look], s = RUNE_STONE.scale;
    stone.image.setTexture(runeStoneKey(look)).setScale(s).setOrigin(part.foot.x / part.w, part.foot.y / part.h).setPosition(stone.foot.x, stone.foot.y);
  }

  // The owl crashed into the stone at x (world px): it cracks, its chunks flying off away from where it
  // came from (`from`: its x as it hit), falling and fading.
  crack(x, from = x) {
    const stone = this.stones.find((st) => x >= st.left - TILE && x <= st.right + TILE && !st.cracked);
    if (!stone) return;
    stone.cracked = true;
    this.show(stone, 'cracked');
    const part = this.info.parts.cracked, s = RUNE_STONE.scale, C = RUNE_STONE.chunks;
    const away = stone.foot.x >= from ? 1 : -1;
    const topLeft = { x: stone.foot.x - part.foot.x * s, y: stone.foot.y - part.foot.y * s };
    for (const [i, chunk] of (this.info.chunks ?? []).entries()) {
      const img = this.scene.add.image(topLeft.x + chunk.x * s, topLeft.y + chunk.y * s, runeStoneKey(chunk.key)).setScale(s).setDepth(ROCK.depth + 4); // in front: flying out
      const vx = away * C.away * (0.7 + 0.3 * (i % 2)), vy = -C.up * (0.8 + 0.2 * i), t = C.lifeMs / 1000;
      this.scene.tweens.add({ targets: img, x: img.x + vx * t, angle: away * C.spin * 57 * t, duration: C.lifeMs, ease: 'Linear' });
      this.scene.tweens.addCounter({
        from: 0, to: t, duration: C.lifeMs,
        onUpdate: (tw) => { const k = tw.getValue(); img.y = topLeft.y + chunk.y * s + vy * k + 0.5 * C.fall * k * k; img.setAlpha(Math.min(1, (t - k) / (t * 0.3))); },
        onComplete: () => img.destroy(),
      });
    }
  }

  // The stones between `left` and `right` (world px) whole again: the fight there starts over.
  mend(left, right) {
    for (const stone of this.stones) {
      if (!stone.cracked || stone.right < left || stone.left > right) continue;
      stone.cracked = false;
      this.show(stone, 'whole');
    }
  }
}
