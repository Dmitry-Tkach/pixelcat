// The Storm Owl's flight (the owner's choice, after Rayman Legends' flying bosses): how it moves round
// the screen between its attacks, never just hanging still. Six behaviours:
// 1. HOVER: flapping, watching the cat, keeping near a spot ahead of and above him.
// 2. GLIDE: its wings spread and still, sinking slowly and drifting: a calm moment.
// 3. PASS: a fly-by: it speeds off one side of the screen, waits a moment unseen, and comes back from
//    the other side (turned round), so it's never where it was.
// 4. DEPTH: it flies towards the camera, growing, then off into the distance, shrinking (misty), and
//    back to its usual size.
// 5. TURN: whenever it changes direction it banks round: its picture flips through thin (a squash),
//    with a quick lean.
// 6. PERCH: it lands on a branch (if the place has one), folds its wings, taunts the cat (a laugh), and
//    takes off again: its slow, open moment.
// Plain code, no Phaser: update() says where it is (screen px), how big (depth), which way it faces,
// how far through a turn, and which move its body plays (OWL_MOVES: fly, glide, perch, laugh).
// The game and the preview page (src/pages/owlPreview.js) draw it there.

// Its behaviours' numbers (seconds, px a second, shares of the screen):
// - order: the behaviours it goes through, round and round (a perch is skipped where there's no branch);
// - hover: how long (at least, at most), where (ahead of the cat: a share of the screen's width; how
//   high: a share of its height), how quickly it follows (a share of the way a second), its bob;
// - glide: how long, how far it sinks (px), how fast it drifts forwards (px a second);
// - pass: how fast it flies (px a second), how high it flies across (shares of the screen's height:
//   start, lowest), how long it waits off-screen;
// - depth: how long, its nearest size (towards the camera) and farthest (into the distance);
// - turn: how long a turn takes;
// - perch: how fast it flies to its branch, how long it sits (taunting for tauntS of it), and how it
//   takes off (up, px).
export const FLIGHT = {
  order: ['hover', 'glide', 'hover', 'pass', 'hover', 'depth', 'perch'],
  hover: { minS: 2.2, maxS: 3.4, ahead: 0.22, height: 0.3, follow: 1.6, bob: 10 },
  glide: { s: 2.4, sink: 70, drift: 90 },
  pass: { speed: 620, from: 0.28, low: 0.42, waitS: 0.7 },
  depth: { s: 3.2, near: 1.35, far: 0.55 },
  turn: { s: 0.32 },
  perch: { speed: 420, sitS: 3.2, tauntS: 2.3, takeOff: 120 },
  margin: 260, // px off the screen's edge it goes, unseen, on a pass
};

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class OwlFlight {
  // view: the screen's size ({ w, h }); branch: where its perch is ({ x, y }, screen px), or none.
  // random: picks (tests pass their own).
  constructor({ view, branch = null, random = Math.random, start = null } = {}) {
    this.view = view;
    this.branch = branch;
    this.random = random;
    this.x = start?.x ?? view.w * 0.65;
    this.y = start?.y ?? view.h * FLIGHT.hover.height;
    this.facing = 1; // 1: facing right; -1: left
    this.turning = null; // { s, from }
    this.depth = 1;
    this.step = -1;
    this.time = 0;
    this.next();
  }

  // On to its next behaviour.
  next() {
    const { order } = FLIGHT;
    do this.step = (this.step + 1) % order.length; while (order[this.step] === 'perch' && !this.branch);
    const name = order[this.step];
    this.state = { name, s: 0 };
    if (name === 'hover') this.state.forS = FLIGHT.hover.minS + (FLIGHT.hover.maxS - FLIGHT.hover.minS) * this.random();
    if (name === 'glide') this.state.from = { x: this.x, y: this.y };
    if (name === 'pass') {
      // Off the side it faces, then back from the other.
      this.state.phase = 'out';
      this.state.dir = this.facing;
    }
    if (name === 'depth') this.state.from = { x: this.x, y: this.y };
    if (name === 'perch') this.state.phase = 'to';
  }

  // Turns it round (to face `dir`), banking through thin.
  face(dir) {
    if (dir === this.facing || this.turning) return;
    this.turning = { s: 0, to: dir };
  }

  // Moves it on by `seconds`, the cat at (catX, catY) on the screen. Returns where and how it is:
  // { x, y, size, facing (1 or -1, its picture's width: through 0 as it turns), haze (0 clear to 1
  // misty, far away), move (which OWL_MOVES its body plays), moveS (seconds into that move), state }.
  update(seconds, { catX = this.view.w * 0.3 } = {}) {
    const dt = Math.min(seconds, 0.1);
    this.time += dt;
    const st = this.state;
    st.s += dt;
    const { w, h } = this.view;
    const H = FLIGHT.hover;
    let move = 'fly', moveS = this.time;
    if (st.name === 'hover') {
      // Near a spot ahead of the cat, facing him, bobbing gently.
      const spot = { x: Math.max(w * 0.12, Math.min(w * 0.88, catX + H.ahead * w)), y: h * H.height + Math.sin(this.time * 1.7) * H.bob };
      this.x += (spot.x - this.x) * Math.min(1, H.follow * dt);
      this.y += (spot.y - this.y) * Math.min(1, H.follow * dt);
      this.face(catX < this.x ? -1 : 1);
      if (st.s >= st.forS) this.next();
    } else if (st.name === 'glide') {
      // Wings still, sinking and drifting the way it faces.
      const G = FLIGHT.glide, k = clamp01(st.s / G.s);
      this.x += G.drift * this.facing * dt;
      this.y = st.from.y + G.sink * ease(k);
      move = 'glide'; moveS = st.s;
      if (st.s >= G.s) this.next();
    } else if (st.name === 'pass') {
      const P = FLIGHT.pass;
      if (st.phase === 'out') {
        // Speeding off the side it faces, dipping as it goes.
        this.face(st.dir);
        this.x += P.speed * st.dir * dt;
        this.y += ((h * P.low) - this.y) * Math.min(1, 1.5 * dt);
        if (this.x < -FLIGHT.margin || this.x > w + FLIGHT.margin) { st.phase = 'wait'; st.s = 0; }
      } else if (st.phase === 'wait') {
        // Unseen, it comes round to the other side.
        if (st.s >= P.waitS) {
          st.phase = 'in';
          st.dir = -st.dir;
          this.x = st.dir > 0 ? -FLIGHT.margin : w + FLIGHT.margin;
          this.y = h * P.from;
          this.facing = st.dir;
          this.turning = null;
        }
      } else {
        // Back across, swooping down and up again, slowing as it reaches the middle.
        const target = w * (st.dir > 0 ? 0.35 : 0.65);
        this.x += P.speed * st.dir * dt * Math.max(0.25, clamp01(Math.abs(target - this.x) / (w * 0.4)));
        this.y += ((h * H.height) - this.y) * Math.min(1, 1.2 * dt);
        if ((st.dir > 0 && this.x >= target) || (st.dir < 0 && this.x <= target)) this.next();
      }
    } else if (st.name === 'depth') {
      // Towards the camera (growing), then far away (shrinking, misty), then back.
      const D = FLIGHT.depth, k = clamp01(st.s / D.s);
      const keys = k < 0.35 ? 1 + (D.near - 1) * ease(k / 0.35) : k < 0.7 ? D.near + (D.far - D.near) * ease((k - 0.35) / 0.35) : D.far + (1 - D.far) * ease((k - 0.7) / 0.3);
      this.depth = keys;
      // It drifts lower as it comes close, higher as it goes far (the horizon).
      this.y = st.from.y + (this.depth - 1) * h * 0.25;
      this.x = st.from.x + Math.sin(k * Math.PI * 2) * w * 0.08;
      if (st.s >= D.s) { this.depth = 1; this.next(); }
    } else if (st.name === 'perch') {
      const R = FLIGHT.perch, b = this.branch;
      if (st.phase === 'to') {
        // Flying to its branch, landing on it.
        const dx = b.x - this.x, dy = b.y - this.y, d = Math.hypot(dx, dy);
        this.face(dx < 0 ? -1 : 1);
        if (d < 6) { this.x = b.x; this.y = b.y; st.phase = 'sit'; st.s = 0; } else {
          const go = Math.min(d, R.speed * dt * Math.max(0.3, Math.min(1, d / 200)));
          this.x += (dx / d) * go; this.y += (dy / d) * go;
        }
      } else if (st.phase === 'sit') {
        // Sitting: it faces the cat and taunts him, then rests.
        this.face(catX < this.x ? -1 : 1);
        move = st.s < R.tauntS ? 'perchLaugh' : 'perch'; moveS = st.s;
        if (st.s >= R.sitS) { st.phase = 'off'; st.s = 0; }
      } else {
        // Taking off: up from the branch.
        this.y -= R.takeOff * dt * 2;
        if (st.s >= 0.5) this.next();
      }
    }
    // Its turn: its picture's width through 0 as it flips round.
    let facing = this.facing;
    if (this.turning) {
      const tr = this.turning;
      tr.s += dt;
      const k = clamp01(tr.s / FLIGHT.turn.s);
      facing = tr.to * -Math.cos(k * Math.PI); // from its old way (-to) through 0 to its new (to)
      if (k >= 1) { this.facing = tr.to; this.turning = null; facing = this.facing; }
    }
    return { x: this.x, y: this.y, size: this.depth, facing, haze: clamp01((1 - this.depth) / (1 - FLIGHT.depth.far)), move, moveS, state: st.name };
  }
}

// A pose's parts turned to face left (its picture mirrored about its middle), or squashed thin as it
// turns: facing is its width (1 right, -1 left, between as it turns).
export function facingParts(list, facing) {
  if (facing === 1) return list;
  return list.map((p) => ({ ...p, x: p.x * facing, rotation: facing < 0 ? -p.rotation : p.rotation, scaleX: p.scaleX * facing }));
}
