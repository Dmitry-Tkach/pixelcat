import Phaser from 'phaser';
import { ERUPTION, ERUPTION_ART, eruptionKey, pieceName } from '../../data/adventure/eruption.js';
import { TILE } from '../adventureMap.js';
import { overlaps } from './clawSwipe.js';
import { EruptionRow, hurtBox, throwsHim } from './eruptionLogic.js';

// Shows a level's crystal eruptions (data/adventure/eruption.js; their timing is eruptionLogic.js), hurts Pix with the sharp
// ones and throws him up with the flat ones. The scene calls update every frame.

const SOUNDS = { warn: ['islandCrack', 0.3], rise: ['stoneRock', 0.6], broken: ['shatter', 0.35], throw: ['bounce', 1] };
const HEARD_WITHIN = 900; // px from Pix, across: further off they make no sound, and no pieces fly

export class AdventureEruptions {
  // hurt(fromX): hurts Pix. canThrow(): whether he's free to be thrown (not on a ladder or a rope).
  constructor(scene, eruptions, { hurt, canThrow }) {
    Object.assign(this, { scene, hurt, canThrow });
    this.pieces = [];
    this.prevBottom = null; // his feet, last frame
    this.rows = eruptions.map((def) => {
      const row = new EruptionRow(def, ERUPTION);
      row.floor = (def.row + 1) * TILE;
      row.patches.forEach((patch, i) => this.draw(patch, row.floor, i));
      return row;
    });
  }

  draw(patch, floor, i) {
    const { scene } = this;
    const { depth, glow } = ERUPTION;
    const x = (patch.col + 0.5) * TILE;
    const picture = patch.kind === 'flat' ? ERUPTION_ART.flat : ERUPTION_ART.sharp[(patch.col + i) % ERUPTION_ART.sharp.length];
    patch.x = x;
    patch.crystal = scene.add.image(x, floor, eruptionKey(picture)).setOrigin(0.5, 0).setDepth(depth.crystal).setVisible(false);
    patch.warning = scene.add.image(x, floor + 12, eruptionKey(ERUPTION_ART.warnings[patch.kind])).setOrigin(0.5, 1).setDepth(depth.floor).setVisible(false);
    patch.glow = scene.add.image(x, floor, 'fx-dot').setScale(glow.scale.x, glow.scale.y).setTint(glow[patch.kind]).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth.floor).setVisible(false);
  }

  update(ms, cat) {
    this.flyPieces(ms);
    const { body } = cat;
    const him = { x: body.center.x, prevBottom: this.prevBottom ?? body.bottom, bottom: body.bottom, vy: body.velocity.y };
    const cell = { col: Math.floor(him.x / TILE), row: Math.floor((him.bottom - 1) / TILE) };
    const heard = new Set(); // each sound once a frame, however many come up together
    for (const row of this.rows) {
      for (const { patch, from } of row.update(ms, cell)) {
        if (Math.abs(patch.x - him.x) <= HEARD_WITHIN) this.changed(patch, from, row.floor, heard);
      }
      for (const patch of row.patches) {
        this.place(patch, row);
        this.touch(patch, row, him, body, cat, heard);
      }
    }
    for (const name of heard) this.scene.audio.playSfx(...SOUNDS[name]);
    this.prevBottom = body.bottom;
  }

  changed(patch, from, floor, heard) {
    if (patch.state === 'warn') heard.add('warn');
    if (patch.state === 'rise') {
      heard.add('rise');
      this.scene.effects.dust(patch.x, floor, 6);
      this.scene.cameras.main.shake(80, 0.002);
    }
    if (from === 'cracked') {
      heard.add('broken');
      this.breakUp(patch, floor);
    }
  }

  // Where a patch's pictures are, and how they look, for what it's doing.
  place(patch, row) {
    const { crystal, warning, glow, kind, state, out, x } = patch;
    const { warnMs, shakePx } = ERUPTION;
    const calm = state === 'calm', warn = state === 'warn';
    crystal.setVisible(!calm && !warn);
    warning.setVisible(!calm);
    glow.setVisible(!calm);
    if (calm) return;
    const share = warn ? (row.clock - patch.startMs) / warnMs : 1; // it glows brighter, and shakes harder, till they come
    const sway = (much) => Phaser.Math.FloatBetween(-much, much);
    warning.setX(x + (warn ? sway(shakePx * share) : 0)).setAlpha(Math.min(1, share * 2.5));
    glow.setAlpha(warn ? (0.35 + 0.65 * share) * (0.75 + 0.25 * Math.sin(share * Math.PI * 10)) : 0.6);
    if (warn) return;
    if (kind === 'flat') crystal.setTexture(eruptionKey(state === 'cracked' ? ERUPTION_ART.cracked : ERUPTION_ART.flat));
    crystal.setPosition(x + (state === 'cracked' ? sway(1.5) : 0), row.floor - ERUPTION[kind].tall * out);
  }

  touch(patch, row, him, body, cat, heard) {
    const box = hurtBox(patch, row.def.row, ERUPTION);
    const { left, right, top, bottom } = body;
    if (box && overlaps(box, { left, right, top, bottom })) this.hurt(patch.x);
    if (this.canThrow() && throwsHim(patch, row.def.row, ERUPTION, him)) {
      cat.bounce(ERUPTION.flat.throwUp);
      him.vy = -1; // thrown once
      heard.add('throw');
      this.scene.effects.dust(patch.x, row.floor - ERUPTION.flat.tall * patch.out, 8);
    }
  }

  // It breaks: its pieces fly off from up and down it.
  breakUp(patch, floor) {
    const { out, up, turn, depth } = ERUPTION.pieces;
    const between = Phaser.Math.FloatBetween, count = ERUPTION_ART.pieces;
    for (let i = 0; i < count; i++) {
      const image = this.scene.add.image(patch.x + between(-25, 25), floor - ERUPTION[patch.kind].tall * ((i + 0.5) / count), eruptionKey(pieceName(patch.kind, i))).setDepth(depth);
      this.pieces.push({ image, floor, vx: (i % 2 ? -1 : 1) * between(...out), vy: -between(...up), turn: between(-turn, turn) });
    }
  }

  flyPieces(ms) {
    const dt = ms / 1000;
    const { gravity, lieMs, fadeMs } = ERUPTION.pieces;
    this.pieces = this.pieces.filter((piece) => {
      const { image, floor } = piece;
      piece.vy += gravity * dt;
      image.setPosition(image.x + piece.vx * dt, Math.min(floor - 6, image.y + piece.vy * dt));
      image.rotation += piece.turn * dt;
      if (image.y < floor - 6) return true;
      this.scene.tweens.add({ targets: image, alpha: 0, delay: lieMs, duration: fadeMs, onComplete: () => image.destroy() });
      return false;
    });
  }
}
