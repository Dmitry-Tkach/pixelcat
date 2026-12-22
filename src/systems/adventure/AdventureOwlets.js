import { OWL_CHASE, OWLETS, owlFxKey, owlPartKey, owletPartKey } from '../../data/adventure/owl.js';
import { OWLET, OwletSquad } from './owletFlight.js';
import { OWL_MOVES, owlPose } from './owlRig.js';
import { facingParts, rollParts } from './owlFlight.js';
import { AdventureVoices } from './AdventureVoices.js';

// The Storm Owl's little owls in a fight (the owner's idea, 2026-11-29): their squad (owletFlight.js)
// flown in the camera's view, drawn with the owl's own puppet (owlRig.js) at their size, in their
// own colour's parts (green, yellow or blue: data/adventure/owl.js, OWLETS). His claws, blasts and bolt reach them through strike
// (the owl's `asBoss.strikeParts`), his rounds through their bodies here; one hit knocks one out.
// Touching one in its run hurts him, unless he's dashing or raging: then it's knocked out. They yell as
// they go, squawk when hit, and chatter now and then, in their own voice (the owner's recording).
// The owl (AdventureOwl.js) makes them when it orders them in, and hears what happens: onScored (one
// hurt him), onOut (one knocked out), onCleared (all out).

// Their look: the yell's flash in their eyes (its size, where the eyes are from their middle, px at
// their drawn size: forwards, up), and a knocked-out one's flash, puff and stars (sizes).
const LOOK = { flash: 0.28, eyes: { forward: 40, up: 150 }, hit: { flash: 0.45, puff: 0.6, star: 0.35 } };
// Their sounds' loudness (a share).
const VOLUME = { run: 0.45, crash: 0.5, punch: 0.8 };

export class AdventureOwlets {
  // owl: the AdventureOwl (its scene, view, screen, ground and cat's hurt). Callbacks as above. squad:
  // the squad's own settings (OwletSquad: count, together, attacking, gapS), if not the usual.
  constructor(owl, { onScored = () => {}, onOut = () => {}, onCleared = () => {}, squad = {} } = {}) {
    this.owl = owl;
    this.scene = owl.scene;
    this.onScored = onScored;
    this.onOut = onOut;
    this.onCleared = onCleared;
    this.parts = owl.parts;
    const own = this.scene.cache.json.get('owlet-parts');
    this.own = own?.parts ?? {}; // their recoloured parts, in each of their colours
    this.squad = new OwletSquad({ view: owl.screen, ground: (x) => owl.groundAt(x), colours: own?.colours ?? [null], ...squad });
    this.looks = new Map(); // owlet -> { images, body }
    this.untilChatter = this.between(OWLETS.chatterS);
    const audio = this.scene.audio;
    this.voices = new AdventureVoices(() => (audio?.ctx ? { ctx: audio.ctx, bus: audio.soundBus } : null));
    this.voices.load('owlets');
    // Their bodies, for his rounds.
    const { moves } = this.scene;
    this.bodies = this.scene.physics.add.group({ allowGravity: false, immovable: true });
    if (moves?.bullets) {
      this.overlap = this.scene.physics.add.overlap(moves.bullets, this.bodies, (a, b) => {
        const bullet = moves.bullets.contains(a) ? a : b, body = bullet === a ? b : a;
        this.shot(bullet, body.owlet);
      });
    }
  }

  between([least, most]) { return least + (most - least) * Math.random(); }

  // A round into one: it's knocked out, and the round stops in it (a piercing one flies on through).
  shot(bullet, owlet) {
    if (!bullet.active || !owlet || owlet.out) return;
    const { moves } = this.scene;
    if (bullet.ammo?.pierce) {
      if (bullet.hit?.has(owlet)) return;
      bullet.hit?.add(owlet);
    } else if (bullet.ammo?.blast) {
      moves.bulletStops(bullet); // it bursts: its blast knocks out what it reaches (strike)
      return;
    } else {
      moves.shotFx?.hit(bullet.x, bullet.y, bullet.kind);
      bullet.destroy();
    }
    this.knock(owlet, bullet.x);
  }

  // His claws, a blast or his bolt over a box (world px): knocks out each one it reaches, once (`seen`
  // keeps them, for the bolt). Says whether it struck one.
  strike(box, seen = null) {
    const v = this.owl.view;
    let struck = false;
    for (const owlet of this.squad.owlets) {
      if (owlet.out || seen?.has(owlet)) continue;
      const x = v.x + owlet.x, y = v.y + owlet.y, r = OWLET.body;
      if (x + r < box.left || x - r > box.right || y + r < box.top || y - r > box.bottom) continue;
      seen?.add(owlet);
      if (this.knock(owlet, (box.left + box.right) / 2)) struck = true;
    }
    return struck;
  }

  // Knocks one out (fromX: where the blow came from, world px). Says whether it counted.
  knock(owlet, fromX) {
    const v = this.owl.view;
    if (!owlet.hit(fromX - v.x)) return false;
    return true;
  }

  update(s, cat) {
    const v = this.owl.view, size = OWLETS.size, moves = this.scene.moves;
    const r = this.squad.update(s, { catX: cat.x - v.x, catY: cat.body.center.y - v.y });
    // Touching him in its run: it hurts him, or, dashing or raging, he knocks it out.
    const b = cat.body;
    for (const f of r.owlets) {
      if (!f.harmful) continue;
      const nx = Math.max(b.left, Math.min(b.right, v.x + f.x)), ny = Math.max(b.top, Math.min(b.bottom, v.y + f.y));
      if (Math.hypot(nx - (v.x + f.x), ny - (v.y + f.y)) > OWLET.body) continue;
      if (moves?.isDashing || moves?.isRaging) this.knock(f.owlet, cat.x);
      else if (this.owl.hurt(v.x + f.x)) this.onScored();
    }
    this.hear(r.events, v, s);
    this.draw(r.owlets, v, cat, size);
    this.updateFlashes(r.owlets, v, size);
    if (r.events.some((e) => e.type === 'cleared')) this.onCleared();
  }

  // What happened: their voices, sounds and effects.
  hear(events, v, s) {
    const V = OWLETS.voice, audio = this.scene.audio;
    for (const e of events) {
      if (e.type === 'yell') this.voices.play('owlets', 'gang', { rate: V.rate, volume: V.volume });
      if (e.type === 'run' || e.type === 'enter') audio?.playSfx('owlWhoosh', VOLUME.run);
      if (e.type === 'crash') { audio?.playSfx('owlGroundCrash', VOLUME.crash); this.fx('cloud-1', v.x + e.x, v.y + e.y - 20, 0.35, { vx: -60 }); this.fx('cloud-2', v.x + e.x, v.y + e.y - 20, 0.35, { vx: 60 }); }
      if (e.type === 'out') {
        // Knocked out: a punch, a squawk, a flash, a puff and stars.
        audio?.playSfx('owlPunch', VOLUME.punch);
        this.voices.play('owlets', 'gang', { rate: V.rate * V.squawk, volume: V.volume });
        const L = LOOK.hit;
        this.fx('impact', v.x + e.x, v.y + e.y, L.flash, { add: true, life: 250 });
        this.fx('puff-1', v.x + e.x, v.y + e.y, L.puff, { vy: -40, life: 500 });
        for (const [i, star] of ['star-1', 'star-2', 'star-3'].entries()) this.fx(star, v.x + e.x, v.y + e.y - 30, L.star, { vx: (i - 1) * 120, vy: -160, life: 600, spin: 6 });
        this.onOut();
      }
    }
    // Now and then one chatters as they circle (never over another's yell).
    if ((this.untilChatter -= s) <= 0) {
      this.untilChatter = this.between(OWLETS.chatterS);
      if (this.squad.owlets.some((o) => o.state.name === 'circle') && !this.voices.speaking) this.voices.play('owlets', 'gang', { rate: V.rate, volume: V.volume * 0.6 });
    }
  }

  // An effect picture (the owl's own effects), fading as it moves: world px.
  fx(key, x, y, size, { vx = 0, vy = 0, add = false, life = 700, spin = 0 } = {}) {
    if (!this.scene.textures.exists(owlFxKey(key))) return;
    const img = this.scene.add.image(x, y, owlFxKey(key)).setScale(size).setDepth(OWL_CHASE.depth.front).setBlendMode(add ? 'ADD' : 'NORMAL');
    this.scene.tweens.add({ targets: img, x: x + (vx * life) / 1000, y: y + (vy * life) / 1000, angle: spin * life * 0.06, alpha: 0, duration: life, onComplete: () => img.destroy() });
  }

  // Each one drawn: the owl's puppet, its own parts where it has them, at its size, facing its way and
  // turned along its flight; its body placed for his rounds.
  draw(flown, v, cat, size) {
    const D = OWL_CHASE.depth;
    for (const f of flown) {
      let look = this.looks.get(f.owlet);
      if (!look) {
        const body = this.scene.add.zone(0, 0, OWLET.body * 2, OWLET.body * 2);
        this.bodies.add(body);
        body.body.setAllowGravity(false);
        body.owlet = f.owlet;
        look = { images: [], body };
        this.looks.set(f.owlet, look);
      }
      const m = OWL_MOVES[f.move], pose = m.pose(f.moveS % m.loop);
      const lookAt = { x: ((cat.x - v.x - f.x) / size) * f.facing, y: (cat.body.center.y - v.y - f.y) / size };
      const parts = rollParts(facingParts(owlPose(this.parts, pose, undefined, f.moveS, lookAt), f.facing), f.roll);
      parts.forEach((p, i) => {
        const picture = this.parts[p.key], texture = this.own[p.key] && f.colour ? owletPartKey(f.colour, p.key) : owlPartKey(p.key);
        const img = look.images[i] ?? (look.images[i] = this.scene.add.image(0, 0, texture));
        img.setTexture(texture).setDepth(D.owl + 0.01).setPosition(v.x + f.x + p.x * size, v.y + f.y + p.y * size).setRotation(p.rotation)
          .setScale(p.scaleX * size, p.scaleY * size).setOrigin(p.pivot.x / picture.w, p.pivot.y / picture.h).setAlpha(p.alpha ?? 1).setVisible(true);
        const shade = Math.round(255 * (p.shade ?? 1));
        if (shade < 255) img.setTint((shade << 16) | (shade << 8) | shade); else img.clearTint();
      });
      for (let i = parts.length; i < look.images.length; i++) look.images[i].setVisible(false);
      look.body.body.setEnable(!f.owlet.out);
      look.body.body.reset(v.x + f.x, v.y + f.y);
    }
    // The ones gone: their pictures and bodies too.
    for (const [owlet, look] of this.looks) {
      if (flown.some((f) => f.owlet === owlet)) continue;
      for (const img of look.images) img.destroy();
      look.body.destroy();
      this.looks.delete(owlet);
    }
  }

  // The flash in a yelling one's eyes, while it yells.
  updateFlashes(flown, v, size) {
    this.flashImages ??= [];
    const yelling = flown.filter((f) => f.state === 'lock');
    yelling.forEach((f, i) => {
      const img = this.flashImages[i] ?? (this.flashImages[i] = this.scene.add.image(0, 0, owlFxKey('glint')).setBlendMode('ADD'));
      const pulse = 0.7 + 0.3 * Math.sin(f.moveS * 30);
      img.setPosition(v.x + f.x + f.facing * LOOK.eyes.forward * size, v.y + f.y - LOOK.eyes.up * size).setScale(LOOK.flash * pulse)
        .setRotation(f.moveS * 4).setDepth(OWL_CHASE.depth.front).setVisible(true);
    });
    for (let i = yelling.length; i < this.flashImages.length; i++) this.flashImages[i].setVisible(false);
  }

  // All gone (the fight's over, or he lost a heart).
  destroy() {
    for (const look of this.looks.values()) { for (const img of look.images) img.destroy(); look.body.destroy(); }
    this.looks.clear();
    for (const img of this.flashImages ?? []) img.destroy();
    this.overlap?.destroy();
    this.bodies.destroy(true);
    this.voices.hush();
  }
}
