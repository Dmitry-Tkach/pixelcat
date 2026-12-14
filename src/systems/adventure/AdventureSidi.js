import { SIDI_BODY, SIDI_HELP, SIDI_JOBS, SIDI_LOOK, sidiAnimKey, sidiFrameKey } from '../../data/adventure/sidi.js';
import { TILE } from '../adventureMap.js';
import { callSpotNear, decoyGunner, decoyPlace, drawsFire, flightMs, jobPlace, jobTimeline, scenesPlay } from './sidiPlan.js';
import { SIDI_ART, makeSidiStandIns } from './sidiStandIns.js';

// Sidi the fox in a level: she goes ahead of Pix doing jobs that open his way (data/adventure/sidi.js
// tells how, sidiPlan.js holds the plans). A level lists them in `sidi`:
//   gates: [{ name, col, rows: [top, bottom] }]   a wooden gate across the way, shut until a job opens it
//   jobs: [{ kind, col, row, ... }]   kind lever or button: at the cell (col, row) it stands in,
//         `opens` a gate by name. kind ladder: a rolled-up ladder on the island at row `row`, dropped
//         down column `col` to row `bottom`. `side`: -1 puts her on its right, facing left.
//         `scene: { when: { cols, rows } }`: a scene spot, played when Pix stands there (like a camera
//         shot, data/adventure/wood.js). `call: true`: a call spot, for the help key.
// The scene asks shots() for its camera (the scene spots), targetFor(enemy) whom each gunner aims
// at, and calls update() each frame, and shot(bullet) when a gunner's round reaches her.
const SIGN_BOB = { px: 6, ms: 600 };
const DIZZY = { stars: 3, rx: 26, ry: 7, turnsPerSecond: 1.2, scale: 0.34, wobbleDeg: 12, wobbleMs: 180 };
const GATE_OPEN_MS = 700;
const LEVER_TURN = { fromDeg: -40, toDeg: 40, ms: 250 };
const LADDER_ROW_MS = 70; // the dropped ladder unrolls one cell after another

export class AdventureSidi {
  /**
   * scene: the level (its solids, ladderCells, cellFeet, audio, effects). result: the level's saved
   * result, if it was ever finished (then its scenes don't play).
   */
  constructor(scene, level, result) {
    this.scene = scene;
    const plan = level.sidi ?? {};
    this.playScenes = scenesPlay(level, result);
    makeSidiStandIns(scene, TILE);
    this.gates = new Map((plan.gates ?? []).map((gate) => [gate.name, this.buildGate(gate)]));
    this.jobs = (plan.jobs ?? []).map((job) => this.buildJob(job));
    this.sprite = scene.physics.add.sprite(0, 0, sidiFrameKey('Fly', 1))
      .setOrigin(SIDI_LOOK.originX, SIDI_LOOK.originY).setScale(SIDI_LOOK.scale).setDepth(SIDI_LOOK.depth).setVisible(false);
    this.sprite.body.setAllowGravity(false).setSize(SIDI_BODY.w, SIDI_BODY.h);
    this.sprite.body.moves = false; // moved by tweens; the body follows the picture
    this.placeBody();
    this.busy = null; // what she's doing: 'scene', 'call' or 'decoy'
    this.decoy = false;
    this.dizzy = false;
    this.restUntil = 0;
    this.timers = [];
    // The call spot's sign: a bubble with the help key's letter, bobbing.
    const bubble = scene.add.image(0, 0, SIDI_ART.sign);
    const letter = scene.add.text(0, -3, SIDI_HELP.key, { fontFamily: 'Fredoka, sans-serif', fontSize: '24px', fontStyle: '700', color: '#1e2a4a' }).setOrigin(0.5);
    this.sign = scene.add.container(0, 0, [bubble, letter]).setDepth(SIDI_LOOK.depth + 1).setVisible(false);
    scene.tweens.add({ targets: [bubble, letter], y: `-=${SIGN_BOB.px}`, duration: SIGN_BOB.ms, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // The help key. Keys outlive a restart of the level, so its listener goes with this level.
    const key = scene.input.keyboard.addKey(SIDI_HELP.key);
    const onHelp = () => this.help();
    key.on('down', onHelp);
    scene.events.once('shutdown', () => key.off('down', onHelp));
    // Already finished once: her scene jobs were done before he got there.
    if (!this.playScenes) for (const job of this.jobs) if (job.scene) this.act(job, true);
  }

  // Her body sits round her middle as she flies (SIDI_BODY), in her frame's pixels.
  placeBody() {
    const frame = this.sprite.frame;
    const feetX = frame.width * SIDI_LOOK.originX;
    const feetY = frame.height * SIDI_LOOK.originY;
    this.sprite.body.setOffset(feetX - SIDI_BODY.w / 2, feetY - SIDI_BODY.offsetUp - SIDI_BODY.h / 2);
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

  buildJob(def) {
    const job = { ...def, done: false };
    const { x, y } = this.scene.cellFeet(def);
    job.at = { x, y };
    if (def.kind === 'lever') {
      this.scene.add.image(x, y, SIDI_ART.leverPost).setOrigin(0.5, 1).setDepth(3);
      job.handle = this.scene.add.image(x, y - 14, SIDI_ART.leverHandle).setOrigin(0.5, 1).setDepth(2.9).setAngle(LEVER_TURN.fromDeg);
    } else if (def.kind === 'button') {
      job.button = this.scene.add.image(x, y, SIDI_ART.button).setOrigin(0.5, 1).setDepth(3);
    } else if (def.kind === 'ladder') {
      // The roll lies on the island's top, at the ladder's column; she stands beside it.
      job.at = { x, y: def.row * TILE };
      job.reachRow = def.bottom; // its call spot is by its foot, where Pix will climb
      job.roll = this.scene.add.image(x, def.row * TILE, SIDI_ART.ladderRoll).setOrigin(0.5, 1).setDepth(3);
    }
    return job;
  }

  // The scene spots, as camera shots (systems/adventure/AdventureCameraShots.js): the camera glides
  // to the job and holds while she does it; skipping does it at once.
  shots() {
    if (!this.playScenes) return [];
    return this.jobs.filter((job) => job.scene).map((job) => {
      const timeline = jobTimeline(job.kind);
      return {
        when: job.scene.when,
        look: job.scene.look ?? { col: job.col + 0.5, row: job.row - 1 },
        panMs: SIDI_HELP.scenePanMs,
        holdMs: timeline.done,
        onStart: () => this.playScene(job),
        onSkip: () => this.skipScene(job),
      };
    });
  }

  // ----- Each frame -----

  update(cat) {
    const job = this.busy ? null : callSpotNear(this.cellOf(cat), this.jobs);
    this.sign.setVisible(Boolean(job));
    if (job) this.sign.setPosition(job.at.x, job.at.y - TILE * 2);
  }

  cellOf(cat) {
    return { col: Math.floor(cat.x / TILE), row: Math.floor((cat.body.bottom - 1) / TILE) };
  }

  /** Whom a gunner shoots at: her while she's drawing its fire, else null (Pix). */
  targetFor(enemy) {
    if (typeof enemy.seesCat !== 'function') return null; // only gunners aim
    return drawsFire(this, enemy, TILE) ? this.sprite : null;
  }

  get x() { return this.sprite.x; }

  get y() { return this.sprite.y; }

  /** Whether a gunner's round can hit her: only while she's drawing their fire. */
  get canBeHit() {
    return this.decoy && !this.dizzy;
  }

  // ----- The help key -----

  help() {
    const { scene } = this;
    if (!scene.playing || scene.shots?.playing || this.busy) return;
    const cat = scene.cat;
    const job = callSpotNear(this.cellOf(cat), this.jobs);
    if (job) {
      this.busy = 'call';
      this.doJob(job, this.edgeAhead(job.at), () => { this.busy = null; });
      return;
    }
    const gunners = scene.enemies.getChildren().filter((e) => typeof e.seesCat === 'function');
    const gunner = decoyGunner(cat, gunners, TILE);
    if (!gunner) {
      scene.showHint('Sidi: "Nothing for me to do here!"', 1400);
      return;
    }
    if (scene.time.now < this.restUntil) {
      scene.showHint('Sidi: "Give me a moment to catch my breath!"', 1400);
      return;
    }
    this.startDecoy(gunner);
  }

  // A point just past the screen's edge ahead of Pix, up in the air, where she flies in from.
  edgeAhead(near) {
    const view = this.scene.cameras.main.worldView;
    const facing = this.scene.cat.flipX ? -1 : 1;
    const x = facing > 0 ? view.right + SIDI_HELP.enterFrom.x : view.left - SIDI_HELP.enterFrom.x;
    return { x, y: Math.min(near.y, this.scene.cat.y) - SIDI_HELP.enterFrom.up };
  }

  // ----- Moving -----

  show(at, move) {
    this.sprite.setPosition(at.x, at.y).setVisible(true).setAngle(0);
    this.play(move);
  }

  play(move) {
    this.sprite.play(sidiAnimKey(move), true);
  }

  face(dir) {
    this.sprite.setFlipX(dir < 0);
  }

  flyTo(to, then) {
    const from = { x: this.sprite.x, y: this.sprite.y };
    this.face(to.x - from.x);
    this.play('Fly');
    this.tween = this.scene.tweens.add({ targets: this.sprite, x: to.x, y: to.y, duration: flightMs(from, to), ease: 'Sine.easeInOut', onComplete: then });
  }

  // Off ahead of the screen, and out of sight; then she's free.
  flyAway(then) {
    const view = this.scene.cameras.main.worldView;
    const ahead = this.sprite.flipX ? -1 : 1;
    const x = ahead > 0 ? view.right + SIDI_HELP.leaveTo.x : view.left - SIDI_HELP.leaveTo.x;
    this.flyTo({ x, y: this.sprite.y - SIDI_HELP.leaveTo.up }, () => {
      this.sprite.setVisible(false);
      then?.();
    });
  }

  after(ms, then) {
    const timer = this.scene.time.delayedCall(ms, then);
    this.timers.push(timer);
    return timer;
  }

  stopAll() {
    this.tween?.stop();
    this.swayTween?.stop();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
  }

  // ----- Jobs -----

  // She flies from `from` to her place at the job, lands, does it, takes off, cheers and flies on.
  doJob(job, from, then) {
    const place = jobPlace(job, job.at);
    this.show(from, 'Fly');
    this.flyTo({ x: place.x, y: place.y + SIDI_HELP.flyLow }, () => this.workAt(job, place, then));
  }

  // At her place: the job's timeline (sidiPlan.js jobTimeline).
  workAt(job, place, then) {
    const timeline = jobTimeline(job.kind);
    this.sprite.setPosition(place.x, place.y);
    this.face(place.facing);
    this.play('Land');
    this.after(timeline.work, () => {
      this.play(SIDI_JOBS[job.kind].move);
      job.roll?.setVisible(false); // she picks up the rolled ladder: it's drawn in her arms
    });
    this.after(timeline.act, () => this.act(job));
    this.after(timeline.takeOff, () => this.play('TakeOff'));
    this.after(timeline.cheer, () => this.play('Cheer'));
    this.after(timeline.done, () => this.flyAway(then));
  }

  // The job happens: a lever turns or a button sinks, and its gate opens; or the ladder drops.
  // `quiet`: at once, with no sound or effect (a scene skipped, or the level replayed).
  act(job, quiet = false) {
    if (job.done) return;
    job.done = true;
    const { scene } = this;
    const ms = quiet ? 0 : 1;
    if (job.handle) scene.tweens.add({ targets: job.handle, angle: LEVER_TURN.toDeg, duration: LEVER_TURN.ms * ms });
    if (job.button) scene.tweens.add({ targets: job.button, scaleY: 0.55, duration: LEVER_TURN.ms * ms });
    if (job.opens) this.openGate(this.gates.get(job.opens), quiet);
    if (job.kind === 'ladder') this.dropLadder(job, quiet);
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

  // ----- Scene spots -----

  // She's already there, hovering by the job, as the camera arrives; then she lands and does it.
  playScene(job) {
    this.busy = 'scene';
    const place = jobPlace(job, job.at);
    this.show({ x: place.x, y: place.y + SIDI_HELP.flyLow }, 'Fly');
    this.face(place.facing);
    this.after(SIDI_HELP.scenePanMs, () => this.workAt(job, place, () => { this.busy = null; }));
  }

  // Skipped: the job is done at once, and she's off ahead.
  skipScene(job) {
    this.stopAll();
    this.act(job, true);
    this.sprite.setVisible(false);
    this.busy = null;
  }

  // ----- The decoy -----

  startDecoy(gunner) {
    this.busy = 'decoy';
    const spot = decoyPlace(gunner, this.scene.cat, TILE);
    this.show(this.edgeAhead(spot), 'Fly');
    this.flyTo(spot, () => {
      this.decoy = true;
      this.face(this.scene.cat.x - spot.x);
      this.play('Cheer');
      const { sway, swayMs, ms } = SIDI_HELP.decoy;
      this.swayTween = this.scene.tweens.add({ targets: this.sprite, x: spot.x + sway, duration: swayMs / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.decoyEnd = this.after(ms, () => this.endDecoy());
    });
  }

  endDecoy() {
    this.stopAll();
    this.decoy = false;
    this.dizzy = false;
    this.sprite.setAngle(0);
    this.restUntil = this.scene.time.now + SIDI_HELP.decoy.restMs;
    this.flyAway(() => { this.busy = null; });
  }

  /** A gunner's round reached her: she's dizzy a moment (never hurt), then flies off. */
  shot(bullet) {
    bullet.destroy();
    if (!this.canBeHit) return;
    const { scene } = this;
    scene.effects.impact(bullet.x, bullet.y, 0.4);
    this.dizzy = true;
    this.stopAll();
    this.play('Fly');
    this.tween = scene.tweens.add({ targets: this.sprite, angle: { from: -DIZZY.wobbleDeg, to: DIZZY.wobbleDeg }, duration: DIZZY.wobbleMs, yoyo: true, repeat: -1 });
    this.spinStars(SIDI_HELP.decoy.dizzyMs);
    this.after(SIDI_HELP.decoy.dizzyMs, () => this.endDecoy());
  }

  // Stars round her head while she's dizzy.
  spinStars(ms) {
    const { scene } = this;
    const stars = Array.from({ length: DIZZY.stars }, () => scene.add.image(0, 0, 'star').setScale(DIZZY.scale).setDepth(SIDI_LOOK.depth + 1));
    // A counting tween, so the stars go with the scene if it ends.
    this.scene.tweens.addCounter({
      from: 0, to: ms, duration: ms,
      onUpdate: (tween) => this.turnStars(stars, tween.getValue()),
      onComplete: () => stars.forEach((star) => star.destroy()),
    });
  }

  // Over her head, round a ring that turns with the time.
  turnStars(stars, elapsed) {
    const head = { x: this.sprite.x, y: this.sprite.y - (SIDI_BODY.offsetUp + SIDI_BODY.h * 0.6) * SIDI_LOOK.scale };
    const angle = (elapsed / 1000) * DIZZY.turnsPerSecond * Math.PI * 2;
    stars.forEach((star, i) => {
      const a = angle + (i / DIZZY.stars) * Math.PI * 2;
      star.setPosition(head.x + Math.cos(a) * DIZZY.rx, head.y + Math.sin(a) * DIZZY.ry);
    });
  }
}
