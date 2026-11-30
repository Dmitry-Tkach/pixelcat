// The Storm Owl's little owls (the owner's idea, 2026-11-29): in a fight it calls them to attack the
// cat while it watches from the background, laughing. They're the boss's own design, small, each green,
// yellow or blue (tools/cut-storm-owl.mjs recolours its parts), and they do one thing, the way interceptors fly:
// 1. ENTER: in from the top of the screen to a spot high up, where it CIRCLES, waiting its turn.
// 2. LOCK: its turn: it stops, stares at the cat and yells (its eyes flash): the warning.
// 3. RUN: it flies at him, aiming where he'll be (ahead of him: his speed times how long it'll take,
//    at most `lead` seconds), steering as it goes, but turning slowly, like a plane: a jump or a change
//    of way at the right moment, and it flies past. Within `commit` px it stops steering at all, so a
//    late dodge always works. It speeds up as it goes. Touching it hurts him.
// 4. Then, past him (or too long at it, or off the screen), it CLIMBS back up to its spot, and circles
//    again till its next turn. Diving steeply into the ground it gets STUCK there a moment, and pops out.
// A hit at any time (one is enough: the owner's wish) knocks it OUT: it tumbles down off the screen.
// Plain code, no Phaser: the squad (OwletSquad) flies them all, takes their turns, and says what happened;
// AdventureOwlets.js draws them in the level.

// Their numbers (view px, at the game's size; seconds; px a second):
// - enter: how long it takes to fly in;
// - circle: its spot's height (a share of the view's height), how far it circles across and up and
//   down (px), how fast (turns a second), its rest between runs (at least, at most);
// - lock: how long its yell lasts before it goes;
// - run: its speed at the start and at most, how quickly it speeds up, how fast it can turn (degrees a
//   second), how far ahead it aims (seconds of his speed, at most), where it stops steering (px from
//   him), what counts as past him (it was within `near` px, and is now `away` px further), how long a
//   run may last;
// - climb: its speed back up, and how fast it turns;
// - stuck: how steeply it must dive into the ground to stick (the sine of its angle: 1 straight down),
//   where its feet are under its middle (px), how long it's stuck, how long popping out takes;
// - out: how it's knocked flying (px a second up, across), its fall (px a second each second), its spin;
// - body: how far from its middle it touches (px).
export const OWLET = {
  enter: { s: 1.1 },
  circle: { height: 0.17, across: 110, up: 22, turns: 0.35, restS: [1.1, 2] },
  lock: { s: 0.75 },
  run: { speed: 320, top: 620, accel: 700, turn: 130, lead: 0.7, commit: 170, near: 260, away: 120, maxS: 2.6 },
  climb: { speed: 460, turn: 240 },
  stuck: { steep: 0.55, feet: 34, s: 1.6, freeS: 0.4 },
  out: { up: 380, across: 160, gravity: 1500, spin: 9 },
  body: 25,
};

// The squad's numbers: how many come in all, how many at once, how many may be at the cat at once
// (locking or running), and how long after one goes before another may (seconds).
export const OWLET_SQUAD = { count: 4, together: 2, attacking: 1, gapS: 1.2 }; // one at him at a time (the review, 2026-11-30): their first meeting

const DEG = Math.PI / 180;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => t * t * (3 - 2 * t);
// The way from angle a to b, the short way round (radians, -PI to PI).
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Owlet {
  // view: the screen ({ w, h }); spot: where it circles ({ x, y }); from: where it flies in from;
  // phase: where round its circle it starts (radians); ground(x): the ground's top under x, or none;
  // colour: how it looks.
  constructor({ view, spot, from, phase = 0, ground = null, random = Math.random, colour = null }) {
    this.view = view;
    this.colour = colour;
    this.spot = spot;
    this.ground = ground;
    this.random = random;
    this.x = from.x; this.y = from.y;
    this.from = { ...from };
    this.phase = phase;
    this.heading = 0; // the way it flies (radians)
    this.speed = 0;
    this.facing = from.x < spot.x ? 1 : -1;
    this.state = { name: 'enter', s: 0 };
    this.pending = [];
  }

  get out() { return ['out', 'gone'].includes(this.state.name); }
  get gone() { return this.state.name === 'gone'; }
  get attacking() { return ['lock', 'run'].includes(this.state.name); }
  // Ready for its turn: circling, its rest over.
  get ready() { return this.state.name === 'circle' && this.state.s >= this.state.restS; }

  groundAt(x) { return typeof this.ground === 'function' ? this.ground(x) : this.ground; }

  // Its turn: it locks on to the cat.
  lockOn() {
    this.state = { name: 'lock', s: 0 };
    this.pending.push({ type: 'yell', x: this.x, y: this.y });
  }

  // Hit by the cat (any time: one hit is enough). Says whether it counted.
  hit(fromX = this.x - 1) {
    if (this.out) return false;
    const O = OWLET.out, away = this.x >= fromX ? 1 : -1;
    this.state = { name: 'out', s: 0, vx: away * O.across, vy: -O.up, spin: away * O.spin };
    this.pending.push({ type: 'out', x: this.x, y: this.y });
    return true;
  }

  // The view moved by (dx, dy) px (a fight's camera sliding with the cat): it, and the places its moves
  // keep, stay where they are in the world (so running from it gets him away); its spot to circle
  // round stays in the view, high up.
  pan(dx, dy) {
    this.x -= dx; this.y -= dy;
    this.from.x -= dx; this.from.y -= dy;
    if (Number.isFinite(this.state.y)) this.state.y -= dy;
  }

  // Its spot on its circle now (it goes round it as it waits).
  circleAt(time) {
    const C = OWLET.circle, a = this.phase + time * C.turns * Math.PI * 2;
    return { x: this.spot.x + Math.cos(a) * C.across, y: this.spot.y + Math.sin(a * 2) * C.up };
  }

  // Steers its heading towards `want` (radians) at no more than `turn` degrees a second.
  steer(want, turn, dt) {
    const most = turn * DEG * dt, d = turnTo(this.heading, want);
    this.heading += Math.max(-most, Math.min(most, d));
  }

  // On by dt seconds; the cat at (catX, catY), moving at (catVx, catVy) px a second. Returns how it is:
  // { x, y, facing, heading, move (OWL_MOVES), moveS, roll (its body turned along its flight), state,
  // harmful, events }.
  update(dt, { catX, catY, catVx = 0, catVy = 0, time = 0 }) {
    const st = this.state, { w, h } = this.view, events = this.pending;
    this.pending = [];
    st.s += dt;
    let move = 'fly', moveS = time, harmful = false, roll = 0;
    const R = OWLET.run;
    if (st.name === 'enter') {
      const k = ease(clamp01(st.s / OWLET.enter.s)), to = this.circleAt(time);
      this.x = this.from.x + (to.x - this.from.x) * k;
      this.y = this.from.y + (to.y - this.from.y) * k;
      this.facing = to.x >= this.from.x ? 1 : -1;
      if (k >= 1) this.circle();
    } else if (st.name === 'circle') {
      const to = this.circleAt(time);
      this.x += (to.x - this.x) * Math.min(1, 4 * dt);
      this.y += (to.y - this.y) * Math.min(1, 4 * dt);
      this.facing = catX < this.x ? -1 : 1;
    } else if (st.name === 'lock') {
      // Staring at him, yelling, shaking a little.
      this.facing = catX < this.x ? -1 : 1;
      this.x += Math.sin(st.s * 50) * 1.2;
      move = 'shout'; moveS = st.s;
      if (st.s >= OWLET.lock.s) {
        this.state = { name: 'run', s: 0, closest: Infinity, committed: false };
        this.speed = R.speed;
        this.heading = Math.atan2(catY - this.y, catX - this.x);
        events.push({ type: 'run', x: this.x, y: this.y });
      }
    } else if (st.name === 'run') {
      const d = Math.hypot(catX - this.x, catY - this.y);
      // Where he'll be when it gets there (his speed times its time to reach him, at most `lead`).
      if (!st.committed && d < R.commit) st.committed = true;
      if (!st.committed) {
        const lead = Math.min(R.lead, d / Math.max(1, this.speed));
        this.steer(Math.atan2(catY + catVy * lead - this.y, catX + catVx * lead - this.x), R.turn, dt);
      }
      this.speed = Math.min(R.top, this.speed + R.accel * dt);
      this.x += Math.cos(this.heading) * this.speed * dt;
      this.y += Math.sin(this.heading) * this.speed * dt;
      this.facing = Math.cos(this.heading) < 0 ? -1 : 1;
      harmful = true;
      move = 'swoopDive'; moveS = st.s;
      st.closest = Math.min(st.closest, d);
      const floor = this.groundAt(this.x);
      if (floor != null && this.y >= floor - OWLET.stuck.feet) {
        this.y = floor - OWLET.stuck.feet;
        if (Math.sin(this.heading) >= OWLET.stuck.steep) {
          this.state = { name: 'stuck', s: 0 };
          events.push({ type: 'crash', x: this.x, y: floor });
        } else this.climb();
      } else if ((st.closest < R.near && d > st.closest + R.away) || st.s >= R.maxS || this.x < -80 || this.x > w + 80 || this.y > h + 80) this.climb();
    } else if (st.name === 'climb') {
      // Back up to its spot, harmless, turning round as a plane does.
      const to = this.circleAt(time), C = OWLET.climb;
      this.speed += (C.speed - this.speed) * Math.min(1, 3 * dt);
      this.steer(Math.atan2(to.y - this.y, to.x - this.x), C.turn, dt);
      this.x += Math.cos(this.heading) * this.speed * dt;
      this.y += Math.sin(this.heading) * this.speed * dt;
      this.facing = Math.cos(this.heading) < 0 ? -1 : 1;
      if (Math.hypot(to.x - this.x, to.y - this.y) < 40 || st.s > 3) this.circle();
    } else if (st.name === 'stuck') {
      move = 'stuck'; moveS = st.s;
      if (st.s >= OWLET.stuck.s) { this.state = { name: 'free', s: 0, y: this.y }; events.push({ type: 'free', x: this.x, y: this.y + OWLET.stuck.feet }); }
    } else if (st.name === 'free') {
      move = 'free'; moveS = st.s;
      this.y = st.y - 120 * ease(clamp01(st.s / OWLET.stuck.freeS));
      if (st.s >= OWLET.stuck.freeS) { this.heading = -Math.PI / 2; this.speed = OWLET.climb.speed * 0.5; this.climb(); }
    } else if (st.name === 'out') {
      // Knocked flying, tumbling down off the screen.
      st.vy += OWLET.out.gravity * dt;
      this.x += st.vx * dt; this.y += st.vy * dt;
      roll = st.spin * st.s;
      move = 'koFall'; moveS = st.s;
      if (this.y > h + 200) { this.state = { name: 'gone', s: 0 }; events.push({ type: 'gone' }); }
    }
    harmful = harmful && this.state.name === 'run'; // landed stuck, or climbing away: no longer
    // Its body turned along its flight as it runs and climbs (as drawn facing its way): never upside down.
    if (['run', 'climb'].includes(this.state.name)) {
      const along = this.facing > 0 ? this.heading : Math.PI - this.heading;
      roll = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(along), Math.cos(along)))) * this.facing;
    }
    return { x: this.x, y: this.y, colour: this.colour, facing: this.facing, heading: this.heading, move, moveS: Math.max(0, moveS), roll, state: this.state.name, harmful, events };
  }

  circle() {
    const [least, most] = OWLET.circle.restS;
    this.state = { name: 'circle', s: 0, restS: least + (most - least) * this.random() };
  }

  climb() {
    this.state = { name: 'climb', s: 0 };
  }
}

export class OwletSquad {
  // view: the screen ({ w, h }); ground(x): the ground's top under x; count, together: OWLET_SQUAD's;
  // colours: their looks, given in turn from a random one, so those in together always differ.
  // attacking, gapS: how many may be at him at once, and the wait between (OWLET_SQUAD's, or a fight's
  // own: fewer and slower beside the owl in its last stand).
  constructor({ view, ground = null, random = Math.random, count = OWLET_SQUAD.count, together = OWLET_SQUAD.together, colours = [null],
    attacking = OWLET_SQUAD.attacking, gapS = OWLET_SQUAD.gapS }) {
    this.attacking = attacking;
    this.gapS = gapS;
    this.colours = colours;
    this.firstColour = Math.floor(random() * colours.length) % colours.length;
    this.view = view;
    this.ground = ground;
    this.random = random;
    this.count = count;
    this.together = together;
    this.owlets = [];
    this.sent = 0;
    this.time = 0;
    this.sinceGo = Infinity; // since the last one locked on
    this.cleared = false;
    this.last = null; // the cat's last place, for his speed
    this.pending = [];
    this.send();
  }

  // In they come, up to `together` at once, while there are more to come: from the top corners, each
  // to its own spot high up (left and right of the middle).
  send() {
    const { w, h } = this.view, C = OWLET.circle;
    while (this.sent < this.count && this.owlets.filter((o) => !o.gone).length < this.together) {
      const side = this.sent % 2 ? -1 : 1, n = this.sent++;
      const spot = { x: w * (0.5 + side * 0.2), y: h * C.height };
      const from = { x: side > 0 ? w + 120 : -120, y: -80 };
      const colour = this.colours[(this.firstColour + n) % this.colours.length];
      this.owlets.push(new Owlet({ view: this.view, spot, from, phase: n * 1.7, ground: this.ground, random: this.random, colour }));
      this.pending.push({ type: 'enter', side });
    }
  }

  get left() { return this.count - this.sent + this.owlets.filter((o) => !o.out).length; }

  // The view moved by (dx, dy) px: they stay in the world, and so does where it saw the cat last (so
  // his speed is his own, not the camera's).
  pan(dx, dy) {
    for (const o of this.owlets) o.pan(dx, dy);
    if (this.last) { this.last.x -= dx; this.last.y -= dy; }
  }

  // A hit at (x, y) within `pad` px of an owlet's body (any time): it's knocked out. Says which, or none.
  hitAt(x, y, pad = 0, fromX = x) {
    const owlet = this.owlets.find((o) => !o.out && Math.hypot(o.x - x, o.y - y) <= OWLET.body + pad && o.hit(fromX));
    return owlet ?? null;
  }

  // On by dt; the cat at (catX, catY). Returns { owlets: each one's update (with `owlet`, itself), events: what happened
  // (each one's, and the squad's: 'enter', 'cleared' once they're all out) }.
  update(dt, { catX, catY }) {
    this.time += dt;
    this.sinceGo += dt;
    const vx = this.last && dt > 0 ? (catX - this.last.x) / dt : 0, vy = this.last && dt > 0 ? (catY - this.last.y) / dt : 0;
    this.last = { x: catX, y: catY };
    // Its next one's turn: when few enough are at him, and long enough after the last went.
    const at = this.owlets.filter((o) => o.attacking).length, next = this.owlets.find((o) => o.ready);
    if (next && at < this.attacking && this.sinceGo >= this.gapS) { next.lockOn(); this.sinceGo = 0; }
    const flown = this.owlets.map((o) => ({ ...o.update(dt, { catX, catY, catVx: vx, catVy: vy, time: this.time }), owlet: o }));
    const events = [...this.pending, ...flown.flatMap((f) => f.events)];
    this.pending = [];
    // The ones gone make room for the rest.
    this.owlets = this.owlets.filter((o) => !o.gone);
    this.send();
    if (!this.cleared && this.sent >= this.count && this.owlets.length === 0) { this.cleared = true; events.push({ type: 'cleared' }); }
    return { owlets: flown.filter((f) => f.state !== 'gone'), events };
  }
}
