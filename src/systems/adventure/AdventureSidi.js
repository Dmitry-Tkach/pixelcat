import { SIDI_BODY, SIDI_BOMB, SIDI_FOLLOW, SIDI_HELP, SIDI_JOBS, SIDI_LOOK, SIDI_STRIKE, sidiAnimKey, sidiFrameKey, sidiMoveMs, sidiTiming } from '../../data/adventure/sidi.js';
import { TILE } from '../adventureMap.js';
import { AdventureBird } from '../../entities/AdventureBird.js';
import { AdventureSidiBombs } from './AdventureSidiBombs.js';
import { AdventureSidiButton } from '../../ui/AdventureSidiButton.js';
import { AdventureSidiJobs } from './AdventureSidiJobs.js';
import { isFrozen } from './iceBlocks.js';
import { spinStars } from './sidiStars.js';
import { newWander, wanderPlan } from './sidiWander.js';
import { bombLead, callSpotNear, strikeAim, strikeDiveMs, strikeStart, decoyPlace, drawsFire, flightMs, followPlace, followStep, jobPlace, jobTimeline, scenesPlay } from './sidiPlan.js';
import { SIDI_ART } from './sidiStandIns.js';
import { AdventureSidiPropeller } from './AdventureSidiPropeller.js';
import { SIDI_ACTIONS, SIDI_SENSES } from '../../data/adventure/sidiBrain.js';
import { chooseAction } from './brain/utilityBrain.js';
import { SIDI_CONSIDERATIONS, senseTargets } from './brain/sidiSenses.js';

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
const SIDI_WATCH_HEIGHT = 120; // px from her feet (her place) up to over her head and propeller, kept in view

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
    this.propeller = new AdventureSidiPropeller(scene, this.sprite); // her propeller, spinning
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
    this.button = new AdventureSidiButton(scene, () => this.helpNow()?.label ?? null, onHelp);
    // Already finished once: her scene jobs were done before he got there; but one that starts
    // something (the Rising Shaft's water) waits for him, and she does it by herself as he gets there.
    if (!this.playScenes) {
      for (const job of this.jobs.list) {
        if (!job.scene) continue;
        if (job.starts) job.auto = { when: job.scene.when };
        else this.jobs.act(job, true);
      }
    }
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
    if (!this.busy) this.doAuto();
    if (!this.busy) this.follow(ms, time);
    this.propeller.update(ms);
  }

  // Her jobs she does by herself (auto): as he reaches its spot, she flies off and does it, the game
  // going on, as for a call.
  doAuto() {
    if (!this.cat.onGround) return;
    const { col, row } = this.cellOf(this.cat);
    const job = this.jobs.list.find(({ auto, done }) => auto && !done
      && col >= auto.when.cols[0] && col <= auto.when.cols[1] && row >= auto.when.rows[0] && row <= auto.when.rows[1]);
    if (!job) return;
    this.busy = 'auto';
    this.goDo(job);
  }

  /**
   * While she's off doing a job by herself (auto), the top of her (px), for the camera to keep in
   * view along with Pix; else null.
   */
  watched() {
    return this.busy === 'auto' ? this.sprite.y - SIDI_WATCH_HEIGHT : null;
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

  // Her brain chose (helpNow); she does it, and its cost comes off her bar as she sets off. With
  // nothing to do, or not the energy for what's wanted, she says so.
  help() {
    const now = this.helpNow();
    if (!now) return; // busy, or the level isn't playing
    const { best, wanted } = now;
    if (best) {
      this.bombs.spend(best.action.cost ?? 0);
      this.perform[best.action.id](best.target.ref);
    } else if (wanted) {
      const seconds = this.bombs.secondsLeft(wanted.action.cost);
      this.scene.say('sidi', this.sprite, `I'm ready in ${seconds} second${seconds === 1 ? '' : 's'}!`, 1400);
    } else {
      this.scene.say('sidi', this.sprite, this.restUntil > this.scene.time.now ? 'Give me a moment to catch my breath!' : 'Nothing for me to do here!', 1400);
    }
  }

  /**
   * What her brain would do now (brain/utilityBrain.js, her actions data/adventure/sidiBrain.js):
   * { best, wanted, choice } (choice: best's action id, for the help button); null while she's busy
   * or the level isn't playing.
   */
  helpNow() {
    const { scene } = this;
    if (!scene.playing || scene.shots?.playing || this.busy) return null;
    const targets = senseTargets({ x: this.cat.x, y: this.cat.y }, this.sense(), { tile: TILE, ...SIDI_SENSES });
    const context = { energy: this.bombs.energy, resting: scene.time.now < this.restUntil };
    const { best, wanted } = chooseAction(SIDI_ACTIONS, targets, context, SIDI_CONSIDERATIONS);
    return { best, wanted, choice: best?.action.id ?? null, label: best?.action.label ?? null };
  }

  // What she sees, described plainly for her senses: enemies awake (walkers, gunners, birds), and
  // the call spot near Pix, if any.
  sense() {
    const { scene } = this;
    const things = [];
    for (const enemy of scene.enemies.getChildren()) {
      if (enemy.dead || !enemy.active || !enemy.body || isFrozen(enemy)) continue;
      const type = enemy instanceof AdventureBird ? 'bird' : typeof enemy.seesCat === 'function' ? 'gunner' : 'walker';
      things.push({ ref: enemy, type, info: enemy.info, x: enemy.x, y: enemy.y, stunned: this.bombs.isStunned(enemy) });
    }
    const job = callSpotNear(this.cellOf(this.cat), this.jobs.list);
    if (job) things.push({ ref: job, type: 'job', x: this.cat.x, y: this.cat.y });
    // A set piece's thrower she can draw off (the Rising Shaft's Rocco): in view however far up.
    const thrower = scene.shaft?.decoyTarget();
    if (thrower) things.push({ ref: scene.shaft, type: 'thrower', x: thrower.x, y: thrower.y, always: true });
    return things;
  }

  // What each of her actions does (data/adventure/sidiBrain.js ids), given its target.
  get perform() {
    return {
      job: (job) => { this.busy = 'call'; this.goDo(job); },
      strike: (enemy) => this.startStrike(enemy),
      bomb: (enemy) => this.startBomb(enemy),
      decoy: (gunner) => this.startDecoy(gunner),
      distract: (piece) => this.startDistract(piece),
    };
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
  /** Pix has gone through a door (AdventureDoors): she's beside him at once, whatever she was doing. */
  warp() {
    this.stopAll();
    this.busy = null;
    const place = this.followPlace(this.scene.time.now);
    this.sprite.setPosition(place.x, place.y).setAngle(0);
    this.rejoin();
  }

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

  /**
   * She flies from where she is to her place at the job (through its `via` cells first, if it has
   * them: round a wall), and does it. Returns how long it all takes (ms).
   */
  goDo(job) {
    const place = jobPlace(job, job.at);
    const arrive = place.air ? place : { x: place.x, y: place.y + SIDI_HELP.flyLow };
    const ms = this.flyThrough([...this.viaPoints(job), arrive], () => this.workAt(job, place));
    return ms + jobTimeline(job.kind).done;
  }

  // A job's `via` cells, as the points she flies through (their middles).
  viaPoints(job) {
    return (job.via ?? []).map(({ col, row }) => ({ x: (col + 0.5) * TILE, y: (row + 0.5) * TILE }));
  }

  // Flies from point to point, then `then`; returns how long it takes (ms).
  flyThrough(points, then) {
    if (points.length === 1) return this.flyTo(points[0], then);
    let ms = flightMs({ x: this.sprite.x, y: this.sprite.y }, points[0]);
    for (let i = 1; i < points.length; i++) ms += flightMs(points[i - 1], points[i]);
    this.flyTo(points[0], () => this.flyThrough(points.slice(1), then));
    return ms;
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
    // Back to Pix: the way she came, if it was round a wall.
    const back = this.viaPoints(job).reverse();
    this.after(timeline.done, () => (back.length ? this.flyThrough(back, () => this.rejoin()) : this.rejoin()));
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
  // cheers, and comes back.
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

  // Up over a target and behind it, then a dive at it, fist first (her Lunge), following it as it
  // moves (`spot()` says where it is now: { x, top, middle }, or null once it's gone); her fist
  // lands on her Lunge's hit frame, and `onHit()` says what it does. She's thrown back by the punch,
  // cheers, and flies back to Pix.
  dive(spot, onHit) {
    const first = spot();
    const start = strikeStart(this.sprite.x, first, TILE);
    this.flyTo(start, () => {
      this.face(start.dir);
      this.play('Lunge');
      let aim = strikeAim(spot() ?? first, start.dir);
      const dive = { t: 0 };
      this.tween = this.scene.tweens.add({
        targets: dive, t: 1, duration: strikeDiveMs(), ease: 'Quad.easeIn',
        onUpdate: () => {
          const now = spot();
          if (now) aim = strikeAim(now, start.dir); // it moved
          this.sprite.setPosition(start.x + (aim.x - start.x) * dive.t, start.y + (aim.y - start.y) * dive.t);
        },
        onComplete: () => this.punch(onHit, start.dir),
      });
    });
  }

  // Her fist lands: what it does (onHit: true if it hit something), and she's thrown back.
  punch(onHit, dir) {
    const { scene } = this;
    const { recoil, shake, sound, cheerMs } = SIDI_STRIKE;
    if (onHit()) {
      scene.audio.playSfx(sound);
      scene.cameras.main.shake(shake.ms, shake.strength);
    }
    this.tween = scene.tweens.add({ targets: this.sprite, x: this.sprite.x - dir * recoil.x, y: this.sprite.y - recoil.y, duration: recoil.ms, ease: 'Sine.easeOut' });
    const rest = sidiMoveMs('Lunge') - strikeDiveMs();
    this.after(rest, () => this.play('Cheer'));
    this.after(rest + cheerMs, () => this.rejoin());
  }

  // The air strike: the punch knocks the enemy out, as Pix's stomp would (a bird tumbles out of the
  // sky), unless Pix got it first.
  startStrike(enemy) {
    this.busy = 'strike';
    const gone = () => enemy.dead || !enemy.active || !enemy.body;
    this.dive(() => (gone() ? null : { x: enemy.x, top: enemy.body.top, middle: enemy.body.center.y }), () => {
      if (gone()) return false;
      this.scene.knockOut(enemy);
      return true;
    });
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

  /**
   * Draws a set piece's thrower off (the Rising Shaft's Rocco: piece.decoyPlan): she flies to its
   * spot by his head and buzzes there, teasing, for its time; while she does (decoy, decoyFor),
   * he shoos her and starts no stone. Then she rests, as after any decoy.
   */
  startDistract(piece) {
    this.busy = 'decoy';
    const plan = piece.decoyPlan(this.cat);
    this.flyTo(plan, () => {
      this.decoy = true;
      this.decoyFor = piece;
      this.face(plan.faceX - plan.x);
      this.play('Cheer');
      this.swayTween = this.scene.tweens.add({ targets: this.sprite, x: plan.x + plan.sway, duration: plan.swayMs / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.after(plan.ms, () => this.endDecoy(plan.restMs));
    });
  }

  endDecoy(restMs = SIDI_HELP.decoy.restMs) {
    this.stopAll();
    this.decoy = false;
    this.decoyFor = null;
    this.dizzy = false;
    this.sprite.setAngle(0);
    this.restUntil = this.scene.time.now + restMs;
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
