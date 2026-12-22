// The angry flowers in a level (their rules are flowerLogic.js; their settings data/adventure/traps.js,
// flower). Each stands on the ground, breathing as a closed bud the cat can land on and ride; then
// it shakes, turns toward him, opens and bites anything touching its head (the cat, or an enemy),
// and closes again. AdventureTraps makes them, with the level's other traps, and passes on its calls.
import Phaser from 'phaser';
import { landsFromAbove, staysOn } from '../adventurePlatformLanding.js';
import { TILE } from '../adventureMap.js';
import { flowerAt, flowerBite, flowerFacing, flowerStand } from './flowerLogic.js';
import { rectsTouch } from './trapLogic.js';

const SNAP_SOUND = 'bump'; // as it opens
const HEARD_WITHIN = 900; // px from the camera's middle: further off, it makes no sound
const ENEMY_NEAR = 300; // px across: enemies further than this from a flower aren't checked
const LEDGE_HEIGHT = 16; // px: the bud's top he stands on, as a thin ledge

export class AdventureFlowers {
  /** scene: the level. rules: its world's flower settings. traps: its flower traps. */
  constructor(scene, rules, traps, art, hurt, knockOut) {
    this.scene = scene;
    this.rules = rules;
    this.art = art;
    this.hurt = hurt;
    this.knockOut = knockOut;
    this.list = [];
    this.riding = null; // the flower he's standing on
    this.ledges = scene.physics.add.group({ allowGravity: false, immovable: true });
    for (const trap of traps) this.build(trap);
  }

  build(trap) {
    const r = this.rules;
    const x = trap.col * TILE + TILE / 2;
    const base = (trap.row + 1) * TILE + r.sink; // its picture's bottom: its stones sit into the ground
    const image = this.scene.add.image(x, base, this.art(r.frames[0])).setOrigin(0.5, 1).setDepth(r.depth);
    const stand = flowerStand(x, base, 0, r);
    const ledge = this.scene.add.zone(x, stand.top + LEDGE_HEIGHT / 2, stand.right - stand.left, LEDGE_HEIGHT);
    this.ledges.add(ledge);
    const flower = { image, ledge, x, base, ms: trap.phaseMs ?? (trap.col * 397) % 10000, facing: 1, state: flowerAt(0, r) };
    ledge.flower = flower;
    this.list.push(flower);
  }

  // He lands on a bud from above while it's safe, as on an island, and rides it as it breathes.
  // canLand(): whether he may land now (not while climbing or pulling himself up).
  addColliders(cat, enemies, canLand) {
    this.enemies = enemies;
    this.scene.physics.add.collider(cat, this.ledges, (cat_, ledge) => {
      if (cat.body.touching.down) {
        cat.body.blocked.down = true; // Phaser counts only tiles and still bodies as ground
        this.riding = ledge.flower;
      }
    }, (cat_, ledge) => ledge.flower.state.solid && canLand() && landsFromAbove({
      bottom: cat.body.bottom, prevBottom: cat.body.prev.y + cat.body.height, top: ledge.body.top, vy: cat.body.velocity.y,
    }));
  }

  /** Each frame, while play is on. catRect: his body ({ left, top, right, bottom }). */
  update(ms, cat, catRect) {
    for (const flower of this.list) this.updateFlower(flower, ms, cat, catRect);
  }

  updateFlower(flower, ms, cat, catRect) {
    const r = this.rules;
    const { image, ledge } = flower;
    const was = flower.state;
    flower.ms += ms;
    const state = flowerAt(flower.ms, r);
    flower.state = state;
    // As the warning starts, it turns toward him; as it opens, it snaps.
    if (state.phase === 'warn' && was.phase !== 'warn') {
      flower.facing = flowerFacing(cat.x, flower.x);
      image.setFlipX(flower.facing < 0);
    }
    if (state.phase === 'open' && was.phase !== 'open') this.sound(flower);
    if (state.frame !== was.frame) image.setTexture(this.art(r.frames[state.frame]));
    image.setX(flower.x + (state.shakes ? Phaser.Math.FloatBetween(-r.shakePx, r.shakePx) : 0));

    // Its ledge follows the bud's top as it breathes, and carries him with it.
    const stand = flowerStand(flower.x, flower.base, state.frame, r);
    ledge.setY(stand.top + LEDGE_HEIGHT / 2);
    if (this.riding === flower) {
      const { body } = cat;
      if (state.solid && staysOn({ left: body.left, right: body.right, bottom: body.bottom, vy: body.velocity.y, top: stand.top, logLeft: stand.left, logRight: stand.right })) {
        cat.y += stand.top - body.bottom;
      } else {
        this.riding = null;
      }
    }

    if (!state.bites) return;
    const bite = flowerBite(flower.x, flower.base, state.frame, flower.facing, r);
    if (rectsTouch(bite, catRect)) this.hurt(flower.x);
    if (!this.enemies) return;
    for (const enemy of this.enemies.getChildren()) {
      if (enemy.dead || !enemy.body || Math.abs(enemy.x - flower.x) > ENEMY_NEAR) continue;
      const { body } = enemy;
      if (rectsTouch(bite, { left: body.left, top: body.top, right: body.right, bottom: body.bottom })) this.knockOut(enemy);
    }
  }

  sound(flower) {
    const view = this.scene.cameras.main.worldView;
    if (Math.abs(flower.x - view.centerX) < HEARD_WITHIN && Math.abs(flower.base - view.centerY) < HEARD_WITHIN) this.scene.audio.playSfx(SNAP_SOUND);
  }
}
