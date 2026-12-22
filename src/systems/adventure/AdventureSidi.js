import { SIDI_BODY, SIDI_BOMB, SIDI_FOLLOW, SIDI_HELP, SIDI_JOBS, SIDI_LOOK, SIDI_STRIKE, sidiAnimKey, sidiFrameKey, sidiMoveMs, sidiTiming } from '../../data/adventure/sidi.js';
import { TILE } from '../adventureMap.js';
import { AdventureBird } from '../../entities/AdventureBird.js';
import { AdventureSidiBombs } from './AdventureSidiBombs.js';
import { AdventureSidiButton } from '../../ui/AdventureSidiButton.js';
import { AdventureSidiJobs } from './AdventureSidiJobs.js';
import { isFrozen } from './iceBlocks.js';
import { spinStars } from './sidiStars.js';
import { newWander, wanderPlan } from './sidiWander.js';
import { bombLead, bombTarget, callSpotNear, helpChoice, decoyGunner, strikeAim, strikeDiveMs, strikeFits, strikeStart, decoyPlace, drawsFire, flightMs, followPlace, followStep, jobPlace, jobTimeline, scenesPlay } from './sidiPlan.js';
import { SIDI_ART } from './sidiStandIns.js';

// Sidi the fox in a level: she flies beside Pix, and does the jobs that open his way (the things she
// works on are AdventureSidiJobs.js; her plans are sidiPlan.js; her settings data/adventure/sidi.js).
// Her bombs, and the enemies they stun, are AdventureSidiBombs.js; the help button is ui/AdventureSidiButton.js.
// The scene makes her, calls meet(cat) once Pix is there, shots() for its camera (her scene spots),
// targetFor(enemy) for whom each gunner aims at, holds(enemy, ms) and isStunned(enemy) for her
// bombs' stuns, update() each frame, and shot(bullet) when a gunner's round reaches her.
const SIGN_BOB = { px: 6, ms: 600 };
const DIZZY = { wobbleDeg: 12, wobbleMs: 180 };
const STILL_SPEED = 20; // px a second: slower than this, Pix counts as standing still
const LAND_NEAR = 10; // px: this close to her perch, she lands on it
const PERCH_PROBE = 4; // px under his feet' height, where the ground she'd stand on is looked for

export class AdventureSidi {
  /**
   * scene: the level. result: the level's saved result, if it was ever finished (then its scenes
   * don't play, and their jobs are already done; except while developing, when they always play).
   */
  constructor(scene, level, result) {
    this.scene = scene;
    // While developing, her scenes play every time, even in a finished level, for testing them.
    this.playScenes = scenesPlay(level, result, { always: import.meta.env.DEV });
    this.jobs = new AdventureSidiJobs(scene, level.sidi);
    this.bombs = new AdventureSidiBombs(scene);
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
    this.wander = newWander(); // her free flight near Pix (sidiWander.js)
    this.pose = null; // a move playing out that her flight mustn't cut: 'land', 'stand', 'takeOff' or 'cheer'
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
    // The help button: it shows when the help key would send her to do something, and works as the key.
    this.button = new AdventureSidiButton(scene, () => this.helpNow()?.choice ?? null, onHelp);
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
    this.bombs.updateEnergy(ms);
    this.button.update(ms);
    if (this.held) this.holdBomb();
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

  // Near Pix, free: she wanders round him, flies over to look at things, keeps up when he runs, and
  // lands beside him when he stands still a long time (sidiWander.js decides; this flies her and
  // plays her moves). She fades in with him at the start gate. Now and then, while he stands still,
  // she cheers a moment.
  follow(ms, time) {
    const { sprite, cat } = this;
    const still = Math.abs(cat.body.velocity.x) < STILL_SPEED && cat.onGround;
    const was = this.wander.mode;
    const plan = wanderPlan(this.wander, {
      cat: { x: cat.x, feet: cat.body.bottom, facing: this.facing(), speed: cat.body.velocity.x, still },
      sidi: { x: sprite.x, y: sprite.y },
      time,
      things: () => this.thingsNear(),
      perchAt: (x, feet) => this.perchAt(x, feet),
    }, ms);
    if (was === 'rest' && plan.mode !== 'rest') this.takeOff();
    if (this.pose !== 'land' && this.pose !== 'stand') {
      const at = followStep(sprite, plan.target, ms, { ...SIDI_FOLLOW, ...plan.pace });
      sprite.setPosition(at.x, at.y);
    }
    sprite.setFlipX(plan.face < 0).setAlpha(this.scene.gates.catAlpha);
    if (plan.mode === 'rest') {
      if (!this.pose && Math.hypot(sprite.x - plan.target.x, sprite.y - plan.target.y) < LAND_NEAR) this.land(plan.target);
      return;
    }
    if (!this.pose) this.play('Fly');
    this.stillMs = still ? this.stillMs + ms : 0;
    if (!this.pose && this.stillMs > SIDI_FOLLOW.idleMs && time - this.lastCheer > SIDI_FOLLOW.cheerEveryMs) {
      this.lastCheer = time;
      this.pose = 'cheer';
      this.play('Cheer');
      this.after(SIDI_HELP.cheerMs * 2, () => { if (this.pose === 'cheer') this.pose = null; });
    }
  }

  // She comes down on the ground beside him, and stands.
  land(perch) {
    this.pose = 'land';
    this.sprite.setPosition(perch.x, perch.y);
    this.play('Land');
    this.after(sidiMoveMs('Land'), () => {
      if (this.pose !== 'land') return;
      this.pose = 'stand';
      this.play('Stand');
    });
  }

  // He moved: up she goes.
  takeOff() {
    this.pose = 'takeOff';
    this.play('TakeOff');
    this.after(sidiMoveMs('TakeOff'), () => { if (this.pose === 'takeOff') this.pose = null; });
  }

  // What's near to fly over and look at: coins and pickups not taken, chests not opened, enemies
  // awake, and her jobs not done.
  thingsNear() {
    const { scene } = this;
    const things = [];
    for (const item of scene.pickups) if (item.active && item.visible) things.push({ id: item, x: item.x, y: item.y, kind: item.kind === 'coin' ? 'coin' : 'item' });
    for (const chest of scene.chests) if (!chest.opened) things.push({ id: chest, x: chest.x, y: chest.y - TILE / 2, kind: 'chest' });
    for (const enemy of scene.enemies.getChildren()) if (!enemy.dead && enemy.body) things.push({ id: enemy, x: enemy.x, y: enemy.body.top, kind: 'enemy' });
    for (const job of this.jobs.list) if (!job.done) things.push({ id: job, x: job.at.x, y: job.at.y, kind: 'job' });
    return things;
  }

  // The ground to stand on at x, at his feet's height: solid ground under, open air over it.
  perchAt(x, feet) {
    const layer = this.scene.groundLayer;
    const under = layer.getTileAtWorldXY(x, feet + PERCH_PROBE);
    const over = layer.getTileAtWorldXY(x, feet - TILE / 2);
    return under?.collides && !over?.collides ? { x, y: under.pixelY } : null;
  }

  /** Whom a gunner shoots at: her while she's drawing its fire, else null (Pix). */
  targetFor(enemy) {
    if (typeof enemy.seesCat !== 'function') return null; // only gunners aim
    return drawsFire(this, enemy, TILE) ? this.sprite : null;
  }

  get x() { return this.sprite.x; }

  get y() { return this.sprite.y; }

  /** Whether an enemy is stunned by her bomb, and so stays still this frame. */
  holds(enemy, ms) {
    return this.bombs.holds(enemy, ms);
  }

  /** Whether an enemy is stunned by her bomb (then it can't hurt Pix). */
  isStunned(enemy) {
    return this.bombs.isStunned(enemy);
  }

  /** Whether a gunner's round can hit her: only while she's drawing their fire. */
  get canBeHit() {
    return this.decoy && !this.dizzy;
  }

  // ----- The help key -----

  help() {
    const now = this.helpNow();
    if (!now) return; // busy, or the level isn't playing
    if (now.choice === 'job') {
      this.busy = 'call';
      this.goDo(now.job);
    } else if (now.choice === 'bomb') {
      this.startBomb(now.target);
    } else if (now.choice === 'strike') {
      this.startStrike(now.target);
    } else if (now.choice === 'decoy') {
      this.startDecoy(now.gunner);
    } else if (now.gunner) {
      this.scene.showHint('Sidi: "Give me a moment to catch my breath!"', 1400);
    } else {
      const seconds = this.bombs.secondsLeft;
      this.scene.showHint(now.target ? `Sidi: "I'm ready to fight in ${seconds} second${seconds === 1 ? '' : 's'}!"` : 'Sidi: "Nothing for me to do here!"', 1400);
    }
  }

  /**
   * What the help key would do now (sidiPlan.js helpChoice), with what it would do it to: { choice,
   * job, target, gunner }; null while she's busy or the level isn't playing.
   */
  helpNow() {
    const { scene } = this;
    if (!scene.playing || scene.shots?.playing || this.busy) return null;
    const job = callSpotNear(this.cellOf(this.cat), this.jobs.list);
    // Enemies on the ground or on a gun, awake (not the birds, nor frozen ones).
    const enemies = scene.enemies.getChildren().filter((e) => !(e instanceof AdventureBird) && !isFrozen(e));
    const target = bombTarget(this.cat, enemies, TILE);
    const gunner = decoyGunner(this.cat, enemies.filter((e) => typeof e.seesCat === 'function'), TILE);
    const strike = strikeFits(target, enemies, TILE);
    const choice = helpChoice({ job, target, bombReady: this.bombs.full, strike, gunner, resting: scene.time.now < this.restUntil });
    return { choice, job, target, gunner };
  }

  // ----- Moving -----

  play(move) {
    this.sprite.play(sidiAnimKey(move), true);
  }

  face(dir) {
    this.sprite.setFlipX(dir < 0);
  }

  /** Flies to a point (playing `move`, her flight unless she's carrying); returns how long it takes (ms). */
  flyTo(to, then, move = 'Fly') {
    const from = { x: this.sprite.x, y: this.sprite.y };
    const ms = flightMs(from, to);
    this.face(to.x - from.x);
    this.play(move);
    this.sprite.setAlpha(1);
    this.tween = this.scene.tweens.add({ targets: this.sprite, x: to.x, y: to.y, duration: ms, ease: 'Sine.easeInOut', onComplete: then });
    return ms;
  }

  // Back to Pix: she follows him again (her catch-up brings her to her place).
  rejoin() {
    this.busy = null;
    this.pose = null;
    this.wander.mode = 'wander'; // back to wandering near him, after a job or a bomb
    this.wander.offset = null;
    this.play('Fly');
  }

  after(ms, then) {
    const timer = this.scene.time.delayedCall(ms, then);
    this.timers.push(timer);
    return timer;
  }

  stopAll() {
    this.pose = null;
    this.tween?.stop();
    this.swayTween?.stop();
    for (const timer of this.timers) timer.remove();
    this.timers = [];
    this.held?.destroy(); // a bomb still in her paws goes, unspent
    this.held = null;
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

  // ----- Bombs -----

  // Up over the enemy with a bomb in her paws, aiming a little ahead if it's walking; she drops it,
  // cheers, and comes back. Her energy is spent as she lets go.
  startBomb(target) {
    this.busy = 'bomb';
    this.held = this.bombs.carry();
    const height = SIDI_BOMB.above * TILE;
    const lead = bombLead(target.body.velocity.x, height);
    const over = { x: target.x + lead, y: target.body.top - height };
    this.holdBomb();
    this.flyTo(over, () => {
      this.play('Drop');
      const releaseMs = ((SIDI_BOMB.releaseAt - 1) / sidiTiming('Drop').fps) * 1000;
      this.after(releaseMs, () => {
        this.bombs.drop(this.held);
        this.held = null;
        this.bombs.spend();
      });
      this.after(releaseMs + SIDI_BOMB.cheerMs, () => this.play('Cheer'));
      this.after(releaseMs + SIDI_BOMB.cheerMs * 2, () => this.rejoin());
    }, 'Carry');
  }

  // The bomb she carries sits in her paws.
  holdBomb() {
    const dir = this.sprite.flipX ? -1 : 1;
    this.held.setPosition(this.sprite.x + dir * SIDI_BOMB.paws.x, this.sprite.y - SIDI_BOMB.paws.up);
  }

  // ----- Her air strike -----

  // Up over the enemy and behind it, then a dive at it, fist first (her Lunge), following it as it
  // moves; her fist lands on her Lunge's hit frame and knocks it out. She's thrown back by the
  // punch, cheers, and flies back to Pix. Her energy is spent as she dives.
  startStrike(target) {
    this.busy = 'strike';
    const spot = (e) => ({ x: e.x, top: e.body.top, middle: e.body.center.y });
    const start = strikeStart(this.sprite.x, spot(target), TILE);
    this.flyTo(start, () => {
      this.bombs.spend();
      this.face(start.dir);
      this.play('Lunge');
      let aim = strikeAim(spot(target), start.dir);
      const dive = { t: 0 };
      this.tween = this.scene.tweens.add({
        targets: dive, t: 1, duration: strikeDiveMs(), ease: 'Quad.easeIn',
        onUpdate: () => {
          if (!target.dead && target.active && target.body) aim = strikeAim(spot(target), start.dir); // it moved
          this.sprite.setPosition(start.x + (aim.x - start.x) * dive.t, start.y + (aim.y - start.y) * dive.t);
        },
        onComplete: () => this.punch(target, start.dir),
      });
    });
  }

  // Her fist lands: the enemy is knocked out (unless Pix got it first), and she's thrown back.
  punch(target, dir) {
    const { scene } = this;
    const { recoil, shake, sound, cheerMs } = SIDI_STRIKE;
    if (!target.dead && target.active && target.body) {
      scene.knockOut(target);
      scene.audio.playSfx(sound);
      scene.cameras.main.shake(shake.ms, shake.strength);
    }
    this.tween = scene.tweens.add({ targets: this.sprite, x: this.sprite.x - dir * recoil.x, y: this.sprite.y - recoil.y, duration: recoil.ms, ease: 'Sine.easeOut' });
    const rest = sidiMoveMs('Lunge') - strikeDiveMs();
    this.after(rest, () => this.play('Cheer'));
    this.after(rest + cheerMs, () => this.rejoin());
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
    spinStars(scene, () => this.headPoint(), SIDI_HELP.decoy.dizzyMs, SIDI_LOOK.depth + 1);
    this.after(SIDI_HELP.decoy.dizzyMs, () => this.endDecoy());
  }

  // Over her head.
  headPoint() {
    return { x: this.sprite.x, y: this.sprite.y - (SIDI_BODY.offsetUp + SIDI_BODY.h * 0.6) * SIDI_LOOK.scale };
  }
}
