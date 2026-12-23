import { TILE } from '../adventureMap.js';
import { SIDI_TREE_ART } from '../../data/adventure/sidi.js';
import { treeShape } from './sidiPlan.js';
import { ROPE, SIDI_ART, TREE_THICK, makeSidiStandIns, makeSidiTree } from './sidiStandIns.js';

// The things in a level that Sidi works on (her side is AdventureSidi.js). A level lists them in its
// `sidi` (data/adventure/wood.js has one):
//   gates: [{ name, col, rows: [top, bottom] }]   a wooden gate across the way, shut until a job opens it
//   jobs: [{ kind, col, row, ... }]   each at the cell (col, row) it stands in:
//     lever, button: `opens` a gate by name; or a lever `pulls` the level's lever by its number
//       (systems/adventure/pools.js levers: the Grand Dam's, raising the water), drawn as that is;
//       or a lever that `starts` one of the scene's set pieces by name ('shaft': the Rising Shaft's
//       water), drawn as the level's levers are (its world's lever-off and lever-on);
//     ladder: rolled up on the island at row `row`, dropped down column `col` to row `bottom`;
//     rope: a dead tree standing in the cell, `length` cells tall, held up by a rope from `rope.up`
//       cells up its trunk to a stake `rope.across` cells away; cut, it falls the other way (`falls`,
//       -1 left or 1 right) and lies as a bridge Pix can walk on.
//   `side`: 1 puts her on a job's left facing right, -1 on its right facing left.
//   `scene: { when: { cols, rows }, look? }`: a scene spot, played when Pix stands there.
//   `auto: { when: { cols, rows } }`: she does it by herself when Pix stands there, the game going
//     on (no scene, he isn't stopped), every time; the camera keeps her in view (AdventureSidi
//     watched). The Hidden Dam's levers: the owner didn't want the game stopped for them.
//   `call: true`: a call spot, for the help key.
const GATE_OPEN_MS = 700;
const LEVER_TURN = { fromDeg: -40, toDeg: 40, ms: 250 };
// A lever on a wall (a job's `bracket`): the stone bracket under it, that it and Sidi stand on,
// drawn in code (px: its width, reaching from the wall past where she stands, its slab's thickness,
// the support's depth under it, and its colours).
const BRACKET = { w: 104, thick: 16, under: 30, stone: 0x8a8278, light: 0xa59d92, dark: 0x3a332d, depth: 2.15 };
const LADDER_ROW_MS = 70; // the dropped ladder unrolls one cell after another
// The tree's fall: how long it takes to go over (faster and faster), the little bounce as it lands,
// the shake, and the dust along it. depth: just behind the tiles (2), so a bank covers its end.
const TREE_FALL = { ms: 750, bounceDeg: 4, bounceMs: 120, shakeMs: 220, shake: 0.006, dustEvery: 90, depth: 1.9 };
// Pix stands on the fallen tree from above only (he can't bump into its side): his feet must be no
// lower than this below its top as he comes down.
const TREE_LAND_MARGIN = 14;

export class AdventureSidiJobs {
  constructor(scene, plan = {}) {
    this.scene = scene;
    makeSidiStandIns(scene, TILE);
    this.gates = new Map((plan.gates ?? []).map((gate) => [gate.name, this.buildGate(gate)]));
    this.bridges = scene.physics.add.staticGroup();
    this.list = (plan.jobs ?? []).map((job) => this.buildJob(job));
  }

  /** Pix stands on fallen trees, landing on them from above. canLand: whether he can (not climbing). */
  addColliders(cat, canLand) {
    this.scene.physics.add.collider(cat, this.bridges, null,
      (c, bridge) => canLand() && c.body.velocity.y >= 0 && c.body.bottom - c.body.deltaY() <= bridge.body.top + TREE_LAND_MARGIN);
  }

  // ----- Building -----

  buildGate({ col, rows }) {
    const blocks = [];
    for (let row = rows[0]; row <= rows[1]; row++) {
      const block = this.scene.physics.add.staticImage(col * TILE + TILE / 2, row * TILE + TILE / 2, SIDI_ART.gate).setDepth(3);
      blocks.push(block);
      this.scene.solids.push(block);
    }
    return { blocks, open: false };
  }

  // Each job's `at`: the point Sidi works on (sidiPlan.js jobPlace).
  buildJob(def) {
    const job = { ...def, done: false };
    const { scene } = this;
    const { x, y } = scene.cellFeet(def);
    job.at = { x, y };
    if (def.kind === 'lever' && def.pulls !== undefined) {
      // The level's own lever (AdventureLevers draws it): she pulls that.
    } else if (def.kind === 'lever' && def.starts) {
      if (def.bracket) this.makeBracket(x, y, def.side ?? 1);
      job.look = scene.add.image(x, y, scene.art('lever-off')).setOrigin(0.5, 1).setDepth(2.2);
    } else if (def.kind === 'lever') {
      scene.add.image(x, y, SIDI_ART.leverPost).setOrigin(0.5, 1).setDepth(3);
      job.handle = scene.add.image(x, y - 14, SIDI_ART.leverHandle).setOrigin(0.5, 1).setDepth(2.9).setAngle(LEVER_TURN.fromDeg);
    } else if (def.kind === 'button') {
      job.button = scene.add.image(x, y, SIDI_ART.button).setOrigin(0.5, 1).setDepth(3);
    } else if (def.kind === 'ladder') {
      // The roll lies on the island's top, at the ladder's column; she stands beside it.
      job.at = { x, y: def.row * TILE };
      job.reachRow = def.bottom; // its call spot is by its foot, where Pix will climb
      job.roll = scene.add.image(x, def.row * TILE, SIDI_ART.ladderRoll).setOrigin(0.5, 1).setDepth(3);
    } else if (def.kind === 'rope') {
      job.shape = treeShape(def, TILE);
      job.side = def.side ?? job.shape.falls; // she hovers on the side the tree falls to, facing the rope
      job.at = job.shape.cut;
      job.tree = this.makeTree(x, y, job.shape.length);
      const { stake } = job.shape.rope;
      scene.add.image(stake.x, stake.y + 6, SIDI_ART.stake).setOrigin(0.5, 1).setDepth(3);
      job.rope = scene.add.graphics().setDepth(TREE_FALL.depth + 0.05);
      this.drawRope(job);
    }
    return job;
  }

  // A stone bracket on a wall, its top at (x, y): from the wall (behind the lever: Sidi stands on
  // its `side`, facing it, so the wall's on the other) out under the lever and her; a slab on a wedge.
  makeBracket(x, y, side) {
    const { w, thick, under, stone, light, dark, depth } = BRACKET;
    const wall = x + side * (TILE / 2); // the wall's face: the lever's cell's edge
    const dir = -side; // out from the wall
    const [l, r] = [Math.min(wall, wall + dir * w), Math.max(wall, wall + dir * w)];
    const g = this.scene.add.graphics().setDepth(depth);
    g.fillStyle(dark).fillTriangle(wall, y + thick - 2, wall, y + thick + under + 2, wall + dir * (w * 0.55 + 2), y + thick - 2);
    g.fillStyle(stone).fillTriangle(wall, y + thick, wall, y + thick + under, wall + dir * w * 0.55, y + thick);
    g.fillStyle(dark).fillRoundedRect(l - 2, y - 2, r - l + 4, thick + 4, 4);
    g.fillStyle(stone).fillRoundedRect(l, y, r - l, thick, 3);
    g.fillStyle(light).fillRect(l + 3, y + 2, r - l - 6, 4);
  }

  drawRope(job, cut = false) {
    const { top, stake } = job.shape.rope;
    const g = job.rope.clear().lineStyle(ROPE.width, ROPE.color);
    if (!cut) {
      g.lineBetween(top.x, top.y, stake.x, stake.y);
      return;
    }
    // Cut: the stake's end hangs limp; the tree's end goes over with it (drawn as a short tail).
    g.lineBetween(stake.x, stake.y, stake.x, stake.y - TILE * 0.6);
  }

  // ----- Doing -----

  // The job happens: a lever turns or a button sinks, and its gate opens; the ladder drops; or the
  // rope parts and the tree falls. `quiet`: at once, with no sound or effect (a scene skipped, or
  // the level replayed).
  act(job, quiet = false) {
    if (job.done) return;
    job.done = true;
    const { scene } = this;
    const ms = quiet ? 0 : 1;
    if (job.handle) scene.tweens.add({ targets: job.handle, angle: LEVER_TURN.toDeg, duration: LEVER_TURN.ms * ms });
    if (job.button) scene.tweens.add({ targets: job.button, scaleY: 0.55, duration: LEVER_TURN.ms * ms });
    if (job.opens) this.openGate(this.gates.get(job.opens), quiet);
    if (job.pulls !== undefined) scene.levers.pull(job.pulls);
    if (job.starts) {
      job.look?.setTexture(scene.art('lever-on'));
      scene[job.starts]?.leverPulled();
    }
    if (job.kind === 'ladder') this.dropLadder(job, quiet);
    if (job.kind === 'rope') this.fellTree(job, quiet);
    if (!quiet) scene.audio.playSfx('checkpoint');
  }

  openGate(gate, quiet) {
    if (!gate || gate.open) return;
    gate.open = true;
    const { scene } = this;
    for (const block of gate.blocks) {
      scene.solids.splice(scene.solids.indexOf(block), 1);
      block.body.enable = false;
      if (!quiet) scene.effects.dust(block.x, block.y + TILE / 2, 3);
      scene.tweens.add({
        targets: block, y: block.y - TILE * gate.blocks.length, alpha: 0,
        duration: quiet ? 0 : GATE_OPEN_MS, ease: 'Sine.easeIn', onComplete: () => block.destroy(),
      });
    }
  }

  // The ladder unrolls from the island down its column, a cell at a time, and can be climbed.
  dropLadder(job, quiet) {
    const { scene } = this;
    job.roll.setVisible(false);
    for (let row = job.row; row <= job.bottom; row++) {
      scene.ladderCells.add(`${job.col},${row}`);
      const rung = scene.add.image(job.col * TILE + TILE / 2, row * TILE, scene.art('ladder')).setOrigin(0.5, 0).setDepth(3);
      if (!quiet) {
        rung.setAlpha(0);
        scene.tweens.add({ targets: rung, alpha: 1, delay: (row - job.row) * LADDER_ROW_MS, duration: LADDER_ROW_MS });
      }
    }
  }

  // The rope parts, and the tree goes over, faster and faster, lands with a bounce, a shake and dust
  // along it, and lies as a bridge.
  fellTree(job, quiet) {
    const { scene } = this;
    const { falls, fallen } = job.shape;
    this.drawRope(job, true);
    // Lying, it settles half its thickness down, so its top is level with the ground at its foot:
    // a flat way across, no step onto it or off it. Its ends go behind the banks it rests on.
    const lie = () => {
      job.tree.setY(fallen.y + TREE_THICK / 2);
      this.layBridge(job);
    };
    if (quiet) {
      job.tree.setAngle(falls * 90);
      lie();
      return;
    }
    scene.tweens.add({
      targets: job.tree, angle: falls * 90, duration: TREE_FALL.ms, ease: 'Quad.easeIn',
      onComplete: () => {
        scene.audio.playSfx('smash');
        scene.cameras.main.shake(TREE_FALL.shakeMs, TREE_FALL.shake);
        for (let x = fallen.left; x <= fallen.right; x += TREE_FALL.dustEvery) scene.effects.dust(x, fallen.y, 2);
        scene.tweens.add({ targets: job.tree, angle: falls * (90 - TREE_FALL.bounceDeg), duration: TREE_FALL.bounceMs, yoyo: true, ease: 'Sine.easeOut' });
        lie();
      },
    });
  }

  // The tree, standing on its foot at (x, y), `length` px tall: the owner's drawing (SIDI_TREE_ART),
  // scaled to its length, or, without it, the stand-in drawn in code.
  makeTree(x, y, length) {
    const { scene } = this;
    const drawing = scene.art?.(SIDI_TREE_ART.name);
    if (drawing && scene.textures.exists(drawing)) {
      const tree = scene.add.image(x, y, drawing).setOrigin(0.5, 1).setDepth(TREE_FALL.depth);
      return tree.setScale(length / tree.height);
    }
    return scene.add.image(x, y, makeSidiTree(scene, length)).setOrigin(0.5, 1).setDepth(TREE_FALL.depth);
  }

  // The fallen tree's top, as a body Pix stands on.
  layBridge(job) {
    const { fallen } = job.shape;
    const top = fallen.y; // level with the ground at its foot (fellTree)
    const zone = this.scene.add.zone((fallen.left + fallen.right) / 2, top + TREE_THICK / 4, fallen.right - fallen.left, TREE_THICK / 2);
    this.bridges.add(zone);
  }
}
