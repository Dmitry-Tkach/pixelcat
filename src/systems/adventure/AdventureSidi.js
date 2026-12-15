import { SIDI_BODY, SIDI_FOLLOW, SIDI_HELP, SIDI_JOBS, SIDI_LOOK, sidiAnimKey, sidiFrameKey } from '../../data/adventure/sidi.js';
import { TILE } from '../adventureMap.js';
import { AdventureSidiJobs } from './AdventureSidiJobs.js';
import { callSpotNear, decoyGunner, decoyPlace, drawsFire, flightMs, followPlace, followStep, jobPlace, jobTimeline, scenesPlay } from './sidiPlan.js';
import { SIDI_ART } from './sidiStandIns.js';

// Sidi the fox in a level: she flies beside Pix, and does the jobs that open his way (the things she
// works on are AdventureSidiJobs.js; her plans are sidiPlan.js; her settings data/adventure/sidi.js).
// The scene makes her, calls meet(cat) once Pix is there, shots() for its camera (her scene spots),
// targetFor(enemy) for whom each gunner aims at, update() each frame, and shot(bullet) when a
// gunner's round reaches her.
const SIGN_BOB = { px: 6, ms: 600 };
const DIZZY = { stars: 3, rx: 26, ry: 7, turnsPerSecond: 1.2, scale: 0.34, wobbleDeg: 12, wobbleMs: 180 };
const STILL_SPEED = 20; // px a second: slower than this, Pix counts as standing still

export class AdventureSidi {
  /**
   * scene: the level. result: the level's saved result, if it was ever finished (then its scenes
   * don't play, and their jobs are already done).
   */
  constructor(scene, level, result) {
    this.scene = scene;
    this.playScenes = scenesPlay(level, result);
    this.jobs = new AdventureSidiJobs(scene, level.sidi);
    this.sprite = scene.physics.add.sprite(0, 0, sidiFrameKey('Fly', 1))
      .setOrigin(SIDI_LOOK.originX, SIDI_LOOK.originY).setScale(SIDI_LOOK.scale).setDepth(SIDI_LOOK.depth);
    this.sprite.body.setAllowGravity(false).setSize(SIDI_BODY.w, SIDI_BODY.h);
    this.sprite.body.moves = false; // moved by her own steps and tweens; the body follows the picture
    const { frame } = this.sprite;
    this.sprite.body.setOffset(frame.width * SIDI_LOOK.originX - SIDI_BODY.w / 2, frame.height * SIDI_LOOK.originY - SIDI_BODY.offsetUp - SIDI_BODY.h / 2);
    this.busy = null; // what she's doing away from Pix: 'scene', 'call' or 'decoy'
    this.decoy = false;
    this.dizzy = false;
    this.restUntil = 0;
    this.stillMs = 0;
    this.lastCheer = 0;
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
    if (!this.playScenes) for (const job of this.jobs.list) if (job.scene) this.jobs.act(job, true);
  }

  /** Pix is there: she starts beside him, and he can stand on what she makes. canLand: he can land now. */
  meet(cat, canLand) {
    this.cat = cat;
    const place = this.followPlace(0);
    this.sprite.setPosition(place.x, place.y).play(sidiAnimKey('Fly'));
    this.jobs.addColliders(cat, canLand);
  }

  // The scene spots, as camera shots (systems/adventure/AdventureCameraShots.js): the camera glides
  // to the job and holds while she flies there and does it (onStart says how long); skipping does
  // the job at once.
  shots() {
    if (!this.playScenes) return [];
    return this.jobs.list.filter((job) => job.scene).map((job) => ({
      when: job.scene.when,
      look: job.scene.look ?? { col: job.col + 0.5, row: job.row - 1 },
      panMs: SIDI_HELP.scenePanMs,
      holdMs: 0,
      onStart: () => this.playScene(job),
      onSkip: () => this.skipScene(job),
    }));
  }

  // ----- Each frame -----

  update(ms, time) {
    const job = callSpotNear(this.cellOf(this.cat), this.jobs.list);
    this.sign.setVisible(Boolean(job) && !this.busy);
    if (job) this.sign.setPosition(job.at.x, (job.reachRow ?? job.row) * TILE - TILE * 1.5);
    if (!this.busy) this.follow(ms, time);
  }

  cellOf(cat) {
    return { col: Math.floor(cat.x / TILE), row: Math.floor((cat.body.bottom - 1) / TILE) };
  }

  facing() {
    return this.cat.flipX ? -1 : 1;
  }

  followPlace(time) {
    return followPlace({ x: this.cat.x, y: this.cat.body.bottom }, this.facing(), time);
  }

  // Beside Pix: a soft catch-up to her place, facing his way, fading in with him at the start gate.
  // Now and then, while he stands still, she cheers a moment.
  follow(ms, time) {
    const { sprite, cat } = this;
    const at = followStep(sprite, this.followPlace(time), ms);
    sprite.setPosition(at.x, at.y).setFlipX(this.facing() < 0).setAlpha(this.scene.gates.catAlpha);
    const still = Math.abs(cat.body.velocity.x) < STILL_SPEED && cat.onGround;
    this.stillMs = still ? this.stillMs + ms : 0;
    if (this.stillMs > SIDI_FOLLOW.idleMs && time - this.lastCheer > SIDI_FOLLOW.cheerEveryMs) {
      this.lastCheer = time;
      this.play('Cheer');
      this.after(SIDI_HELP.cheerMs * 2, () => { if (!this.busy) this.play('Fly'); });
    }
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
    const job = callSpotNear(this.cellOf(this.cat), this.jobs.list);
    if (job) {
      this.busy = 'call';
      this.goDo(job);
      return;
    }
    const gunners = scene.enemies.getChildren().filter((e) => typeof e.seesCat === 'function');
    const gunner = decoyGunner(this.cat, gunners, TILE);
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

  // ----- Moving -----

  play(move) {
    this.sprite.play(sidiAnimKey(move), true);
  }

  face(dir) {
    this.sprite.setFlipX(dir < 0);
  }

  /** Flies to a point; returns how long it takes (ms). */
  flyTo(to, then) {
    const from = { x: this.sprite.x, y: this.sprite.y };
    const ms = flightMs(from, to);
    this.face(to.x - from.x);
    this.play('Fly');
    this.sprite.setAlpha(1);
    this.tween = this.scene.tweens.add({ targets: this.sprite, x: to.x, y: to.y, duration: ms, ease: 'Sine.easeInOut', onComplete: then });
    return ms;
  }

  // Back to Pix: she follows him again (her catch-up brings her to her place).
  rejoin() {
    this.busy = null;
    this.play('Fly');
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

  /** She flies from where she is to her place at the job, and does it. Returns how long it all takes (ms). */
  goDo(job) {
    const place = jobPlace(job, job.at);
    const arrive = place.air ? place : { x: place.x, y: place.y + SIDI_HELP.flyLow };
    const ms = this.flyTo(arrive, () => this.workAt(job, place));
    return ms + jobTimeline(job.kind).done;
  }

  // At her place: the job's timeline (sidiPlan.js jobTimeline), then back to Pix.
  workAt(job, place) {
    const timeline = jobTimeline(job.kind);
    const { move } = SIDI_JOBS[job.kind];
    this.sprite.setPosition(place.x, place.y);
    this.face(place.facing);
    if (place.air) {
      this.play(move);
    } else {
      this.play('Land');
      this.after(timeline.work, () => {
        this.play(move);
        job.roll?.setVisible(false); // she picks up the rolled ladder: it's drawn in her arms
      });
      this.after(timeline.takeOff, () => this.play('TakeOff'));
    }
    this.after(timeline.act, () => this.jobs.act(job));
    this.after(timeline.cheer, () => this.play('Cheer'));
    this.after(timeline.done, () => this.rejoin());
  }

  // ----- Scene spots -----

  // She flies ahead from Pix to the job, the camera following, and does it. Returns how long the
  // scene needs (ms), for the camera to hold.
  playScene(job) {
    this.busy = 'scene';
    return this.goDo(job);
  }

  // Skipped: the job is done at once, and she's back with Pix.
  skipScene(job) {
    this.stopAll();
    this.jobs.act(job, true);
    this.rejoin();
  }

  // ----- The decoy -----

  startDecoy(gunner) {
    this.busy = 'decoy';
    const spot = decoyPlace(gunner, this.cat, TILE);
    this.flyTo(spot, () => {
      this.decoy = true;
      this.face(gunner.x - spot.x);
      this.play('Cheer');
      const { sway, swayMs, ms } = SIDI_HELP.decoy;
      this.swayTween = this.scene.tweens.add({ targets: this.sprite, x: spot.x + sway, duration: swayMs / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.after(ms, () => this.endDecoy());
    });
  }

  endDecoy() {
    this.stopAll();
    this.decoy = false;
    this.dizzy = false;
    this.sprite.setAngle(0);
    this.restUntil = this.scene.time.now + SIDI_HELP.decoy.restMs;
    this.rejoin();
  }

  /** A gunner's round reached her: she's dizzy a moment (never hurt), then flies back to Pix. */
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

  // Stars round her head while she's dizzy, on a counting tween, so they go with the scene if it ends.
  spinStars(ms) {
    const { scene } = this;
    const stars = Array.from({ length: DIZZY.stars }, () => scene.add.image(0, 0, 'star').setScale(DIZZY.scale).setDepth(SIDI_LOOK.depth + 1));
    scene.tweens.addCounter({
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
