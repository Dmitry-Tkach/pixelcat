import { AdventureEnemy } from './AdventureEnemy.js';
import { isFrozen, updateIce } from '../systems/adventure/iceBlocks.js';
import { isBurning, updateBurn } from '../systems/adventure/burning.js';
import { Mimic } from '../systems/adventure/mimicLogic.js';
import { TILE } from '../systems/adventureMap.js';

// The monster chest (data/adventure/mimic.js): an enemy that pretends to be a treasure chest, then hops after Pix and springs at
// him. What it does when is systems/adventure/mimicLogic.js; this shows it, and moves it with real jumps. While it's a chest it has
// no body, so nothing touches or hits it. The scene hurts Pix on its 'swipe' (its bite), and by its touch.
const EDGE = 6; // px ahead of it that must have floor, or it goes no further
const SOUNDS = { wakes: 'chestWake', snaps: 'chestSnap' };

export class AdventureMimic extends AdventureEnemy {
  constructor(scene, x, feetY, kind, options) {
    super(scene, x, feetY, kind, options);
    this.mimic = new Mimic();
    this.floorY = feetY;
    this.anims.stop();
    this.setFrame('wake-0');
    this.body.enable = false;
  }

  /** Whether it still looks like a chest: Sidi and the tips then take it for one. */
  get disguised() { return !this.dead && this.mimic.disguised; }

  update(cat, ms) {
    if (this.dead) return;
    if (updateIce(this, ms) || updateBurn(this, ms)) return;
    const { mimic, body } = this;
    if (this.anims.isPlaying) this.anims.stop(); // the panic of its burning
    const dx = cat.body.center.x - this.x;
    const did = mimic.update(ms, { across: Math.abs(dx), level: Math.abs(cat.body.bottom - this.y), onGround: body.blocked.down });
    if (did.turns) this.face(Math.sign(dx) || this.direction);
    if (body.enable === mimic.disguised) body.enable = !mimic.disguised;
    if (did.jumps) {
      this.floorY = body.bottom;
      this.speed = did.jumps.speed;
      this.setVelocityY(-did.jumps.up);
    }
    if (body.enable) this.setVelocityX(mimic.inAir && !this.endOfFloor() ? this.direction * this.speed : 0);
    for (const [what, sound] of Object.entries(SOUNDS)) if (did[what]) this.scene.audio.playSfx(sound);
    if (did.snaps) this.emit('swipe', this);
    this.setFrame(mimic.frame, false, false); // its size and its place stay
  }

  // A wall, spikes, or no more floor just ahead, at the height it jumped from: it never leaves its floor.
  endOfFloor() {
    const { body, direction, floorY } = this;
    if (direction < 0 ? body.blocked.left : body.blocked.right) return true;
    const x = direction < 0 ? body.left - EDGE : body.right + EDGE;
    return this.isSpike(x, floorY - TILE / 2) || !this.groundLayer.getTileAtWorldXY(x, floorY + EDGE);
  }

  halt() {
    if (this.dead || this.mimic.disguised || isFrozen(this) || isBurning(this)) return;
    super.halt();
  }
}
