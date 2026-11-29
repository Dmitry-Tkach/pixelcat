// The Storm Owl's effects (the owner's choice): small touches that make its flight and attacks feel
// alive, from the owner's own effect art (cut by tools/cut-storm-owl.mjs into storm-owl/fx). No warning
// signs in the chase (the owner's wish): its body's wind-ups are its warnings. What it shows:
// - its SHADOW on the ground, bigger and darker as it comes low;
// - a small AIR PUFF under its wings now and then as it hovers, and thin WIND LINES as it glides;
// - SPEED LINES (air swooshes) behind it when it flies fast: a pass, a dive, a ram;
// - its FEATHERS: a flash of light and air as it throws them; each one BURNING (the owner's wish,
//   2026-11-29: every feather wrapped in fire), its fire flickering round it and streaming behind it,
//   sparks and a wisp of smoke trailing off it; where one sticks in the ground, a puff of dust, a pebble
//   or two and a spray of sparks, and it burns on there, dying down as it fades. Its rockets burn too.
//   (Not burning, a
//   feather SHINES instead, a twinkling glint at its tip, with a little WIND TRAIL.)
// - its SWOOP, skimming low: dust trailing along the ground and leaves kicked up;
// - its RAM: a bow wave of wind in front of it;
// - LANDING on its branch and TAKING OFF: a puff and a few leaves shaken down;
// - beaten: knocked out on its back, the same halo and stars round its head, wherever it lies;
// - its weak moments: CRASHING into the ground (a flash, cracks under it, dust clouds both ways, rocks
//   flying, the screen shaking), dust at its feet on each heave as it's STUCK, a burst of dirt as it
//   pulls FREE; crashing into a TREE (a flash on the trunk, leaves raining down, a shake) or a STONE (a flash, chips
//   and dust flying off it, a shake); DIZZY, the
//   halo and stars circling its head; HURT, a flash where it's hit;
// - its GUNS: a sparkle as it draws them, a muzzle flash at each shot, each rocket feather with a
//   flickering flame at its tail and a trail of smoke, a burst (a flash, dust, pebbles, a little shake)
//   where one hits the ground, and smoke as it blows on its guns;
// - FUMING when the cat gets away: steam puffing from its head; ENRAGED (missed again and again), a
//   puff of steam now and then as it flies; EMBARRASSED, a little sigh.
// Plain code, no Phaser: update() is given its flight (OwlFlight's update) each frame and makes the
// effects; list() says what to draw: { key (a picture in fx/), x, y, rotation, scaleX, scaleY, alpha,
// add (drawn glowing, its light added), layer ('back': behind the owl, 'front': in front) }.
// The game and the preview page (src/pages/owlPreview.js) draw them.

// Its effects' numbers. Sizes are shares of the pictures' drawn size (never bigger than drawn), times
// the owl's own size; seconds; px a second; alpha.
// - shadow: its size right under it, how high above the ground it's still seen (px), how dark;
// - puff: how often under its wings (seconds), its pictures, size, life, how fast it sinks;
// - glide: how often a wind line, its pictures, size, life, alpha;
// - speed: how fast it must fly for its lines (px a second), how often, its pictures, size, life,
//   alpha, how far behind it (px) and how far either side they scatter;
// - shine: its glint's size, how quickly it twinkles (seconds a twinkle), how fast it spins (degrees a
//   second); trail: how often a feather leaves a wind line, its picture, size, life, alpha;
// - throw: its flash's size and life, and its air swooshes' size, speed and life;
// - stick: its dust's size and life, how many pebbles hop, their size, its last glint's size;
// - skim: how low it must be for its swoop to raise dust and leaves (px), how often, the dust's
//   pictures and size, how many leaves, and how hard they fly up;
// - ram: how often a bow wave, its pictures, size, how far ahead of it (px), life;
// - perch: its dust's size, how many leaves fall and their size, and where its feet are.
export const OWL_FX = {
  shadow: { size: 1.1, height: 560, alpha: 0.9 },
  puff: { everyS: 0.75, pictures: ['puff-4', 'puff-1'], size: 0.7, lifeS: 0.6, sink: 50, alpha: 0.55 },
  glide: { everyS: 0.2, pictures: ['curl-4', 'swoosh-3'], size: 0.7, lifeS: 0.5, alpha: 0.5 },
  speed: { min: 480, everyS: 0.05, pictures: ['swoosh-1', 'swoosh-3', 'curl-2'], size: 0.95, lifeS: 0.3, alpha: 0.8, behind: 170, scatter: 70 },
  shine: { size: 0.32, twinkleS: 0.3, spin: 90 },
  trail: { everyS: 0.06, pictures: ['curl-4', 'swoosh-3'], size: 0.4, lifeS: 0.3, alpha: 0.6, behind: 70 },
  // - fire: which of its shots burn (their kind: every feather, its rockets too, the owner's wish: they
  //   keep their engine flame and smoke as well);
  //   its pictures (fire-back-N behind a feather, fire-front-N over it, `frames` of each, drawn by
  //   tools/cut-storm-owl.mjs at the feather's size), shown in turn every flickerS seconds, each
  //   feather at its own moment; how much it wobbles (a share of its size); `behind`: px from the
  //   picture's middle back to the feather's middle (as drawn); stuck in the ground, the size it dies
  //   down to as the feather fades. Its sparks: how often (seconds, each feather), their size, life, how
  //   fast they rise and drift back; its smoke: how often, size, life; on landing, how many sparks fly.
  fire: { kinds: ['feather', 'rocket'], frames: 4, flickerS: 0.08, wobble: 0.08, behind: 35, dying: 0.55,
    emberEveryS: 0.15, ember: 0.7, emberS: 0.5, emberRise: 90, emberBack: 70,
    smokeEveryS: 0.3, smoke: 0.35, smokeS: 0.6, landEmbers: 5 },
  throw: { flash: 0.95, flashS: 0.25, swoosh: 0.45, speed: 260, lifeS: 0.3 },
  stick: { dust: 0.5, dustS: 0.55, pebbles: 2, pebble: 0.45, glint: 0.4 },
  skim: { height: 190, everyS: 0.07, pictures: ['dust-trail-2', 'puff-1', 'puff-2'], size: 0.9, leaves: 1, kick: 380 },
  ram: { everyS: 0.1, pictures: ['wind-3', 'wind-2'], size: 1, ahead: 280, lifeS: 0.2, alpha: 0.85 },
  perch: { dust: 1, leaves: 4, leaf: 0.75, feet: 150 }, // feet: how far under its middle its feet are (px)
  // Its weak moments:
  // - crash: its flash's size and life, its cracks' size, the dust clouds' size, how many rocks fly
  //   (and pebbles), how hard, the screen's shake (px) and how long it lasts;
  // - heave: how often dust rises at its feet while it's stuck; free: how many pebbles burst out;
  // - tree: how many leaves rain down, from how high above it (px);
  // - stone: how many rocks and pebbles chip off it (flying back the way the owl came), the dust's
  //   size, and the screen's shake (px);
  // - dizzy: where the top of its head is from its middle (px: forwards, up), the halo's size, the stars' size, how wide and
  //   high they circle (px), how fast (seconds a round);
  // - hurt: the flash's size.
  crash: { flash: 0.75, flashS: 0.3, cracks: 0.8, cloud: 0.5, rocks: 2, pebbles: 4, kick: 520, shake: 12, shakeS: 0.35 },
  heave: { everyS: 0.55 },
  free: { pebbles: 5 },
  tree: { leaves: 7, above: 220, shake: 9 },
  stone: { rocks: 2, pebbles: 5, dust: 0.55, shake: 11 },
  dizzy: { head: { forward: 45, up: 215 }, halo: 0.6, star: 0.42, wide: 85, high: 22, roundS: 1.1 },
  hurt: { flash: 0.7 },
  // Its guns: the draw's sparkle (size), a shot's flash (size, seconds) and the spark with it; a
  // rocket's engine flame (the owner's wish: yellow, like a rocket's fire; its size, how fast it
  // flickers, how far behind its middle its tail is: a share of its reach; the glow at its base)
  // and smoke (how often, its pictures, size, how long it lasts, how fast it rises); a burst (its flash's
  // size, dust's, pebbles, the shake); the smoke it blows (how many puffs, their size).
  guns: {
    draw: 0.5, flash: 0.32, flashS: 0.12, spark: 0.5,
    flame: 0.55, flickerS: 0.06, behind: 1.0, glow: 0.45,
    smokeEveryS: 0.035, smoke: ['puff-4', 'puff-1'], smokeSize: 0.38, smokeS: 0.55, smokeRise: 40,
    boom: 0.5, boomDust: 0.45, boomPebbles: 3, boomShake: 5, catBoom: 0.75, // catBoom: its burst on the cat, bigger
    blowPuffs: 3, blowSize: 0.4,
  },
  // Fuming: steam puffing up from its head (how often, how big, how fast it rises), while it shakes
  // its head (from and to, seconds into its fume).
  steam: { everyS: 0.11, size: 0.6, rise: 150, fromS: 0.15, toS: 1.45, ragingS: 0.45 }, // ragingS: how often, enraged
  sigh: { atS: 1.7, size: 0.5, drift: 60 }, // embarrassed, its sigh (seconds in): a little puff from its beak
  leaves: ['leaf', 'red-feather-1', 'red-feather-2'],
  gravity: 700, // px a second, a second: for what falls (pebbles, leaves fall slower: leafFall)
  leafFall: 0.35,
  teleport: 200, // px: a jump this big in a frame is it being put somewhere new, not flying
};

const DEG = Math.PI / 180;
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class OwlEffects {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.bits = []; // { key, x, y, vx, vy, fall, rotation, spin, size, grow, flipX, flipY, alpha, add, layer, age, life }
    this.timers = {};
    this.last = null;
    this.time = 0;
    this.shadow = null;
    this.glints = [];
    this.fires = [];
    this.stars = [];
    this.shaking = { left: 0, size: 0 };
    this.offset = { x: 0, y: 0 }; // the screen's shake now (px): the game moves its camera by it
  }

  // The view moved by (dx, dy) px (a level's camera): its effects stay where they are in the world.
  pan(dx, dy) {
    for (const b of this.bits) { b.x -= dx; b.y -= dy; }
  }

  // Shakes the screen: `size` px, for `seconds`.
  shake(size, seconds) {
    if (size >= this.shaking.size * (this.shaking.left / (this.shaking.total || 1))) this.shaking = { left: seconds, total: seconds, size };
  }

  // A timer: true once every `seconds` (its first at once).
  every(name, seconds, dt) {
    this.timers[name] = (this.timers[name] ?? seconds) + dt;
    if (this.timers[name] < seconds) return false;
    this.timers[name] = 0;
    return true;
  }

  pick(list) { return list[Math.floor(this.random() * list.length) % list.length]; }

  add(bit) { this.bits.push({ vx: 0, vy: 0, fall: 0, rotation: 0, spin: 0, grow: 0, flipX: false, flipY: false, alpha: 1, add: false, layer: 'back', age: 0, ...bit }); }

  // A line of air along a direction (angle, radians): its picture points right, so it's turned that
  // way, and flipped upside down when going left, so its curl stays below.
  line(key, x, y, angle, more) {
    this.add({ key, x, y, rotation: angle, flipY: Math.cos(angle) < 0, ...more });
  }

  // On by `seconds`. f: the flight's update. ground: where the ground is (screen px, y: a number, or a
  // function of x); scale: how big
  // the owl is drawn (its size, as the pictures').
  update(seconds, f, { ground = null, scale = 1 } = {}) {
    const groundAt = (x) => (typeof ground === 'function' ? ground(x) : ground); // ground: a number, or a function of x
    const under = groundAt(f.x); // the ground under it
    const dt = Math.min(seconds, 0.1);
    this.time += dt;
    const X = OWL_FX, r = () => this.random();
    const k = scale * f.size, see = 1; // far away: smaller (never fainter: the owner's wish)
    // Its speed, from where it was.
    let vx = 0, vy = 0;
    if (this.last && dt > 0) {
      const dx = f.x - this.last.x, dy = f.y - this.last.y;
      if (Math.hypot(dx, dy) < X.teleport) { vx = dx / dt; vy = dy / dt; }
    }
    this.last = { x: f.x, y: f.y };
    const speed = Math.hypot(vx, vy), heading = Math.atan2(vy, vx);
    const way = f.facing < 0 ? -1 : 1;

    // Its shadow.
    this.shadow = null;
    if (under != null && !f.far) { // far away in the background, it casts none on the level's ground
      const near = clamp01(1 - (under - f.y) / X.shadow.height);
      if (near > 0) this.shadow = { key: 'shadow', x: f.x, y: under, rotation: 0, scaleX: X.shadow.size * k * (0.45 + 0.55 * near), scaleY: X.shadow.size * k * (0.45 + 0.55 * near), alpha: X.shadow.alpha * near * see, add: false, layer: 'back' };
    }
    // Hovering: a little puff under its wings now and then.
    if (f.move === 'fly' && f.state === 'hover' && this.every('puff', X.puff.everyS, dt)) {
      const P = X.puff;
      this.add({ key: this.pick(P.pictures), x: f.x + (r() - 0.5) * 90 * k, y: f.y + 60 * k, vy: P.sink, size: P.size * k, grow: 0.8, alpha: P.alpha * see, life: P.lifeS });
    }
    // Gliding: thin wind lines streaming off it.
    if (f.move === 'glide' && this.every('glide', X.glide.everyS, dt)) {
      const G = X.glide, back = Math.PI * (way < 0 ? 0 : 1); // behind it
      this.line(this.pick(G.pictures), f.x + Math.cos(back) * 70 * k, f.y + (r() - 0.5) * 70 * k, way > 0 ? 0 : Math.PI, { size: G.size * k, alpha: G.alpha * see, life: G.lifeS });
    }
    // Flying fast: speed lines behind it.
    if (speed > X.speed.min && this.every('speed', X.speed.everyS, dt)) {
      const S = X.speed, side = (r() - 0.5) * 2 * S.scatter * k;
      const bx = f.x - Math.cos(heading) * S.behind * k - Math.sin(heading) * side, by = f.y - Math.sin(heading) * S.behind * k + Math.cos(heading) * side;
      this.line(this.pick(S.pictures), bx, by, heading, { size: S.size * k * (0.7 + 0.3 * r()), alpha: S.alpha * see, life: S.lifeS });
    }
    // Its swoop skimming the ground: dust along it and leaves kicked up.
    if (under != null && f.move === 'swoopDive' && under - f.y < X.skim.height && this.every('skim', X.skim.everyS, dt)) {
      const K = X.skim;
      this.add({ key: this.pick(K.pictures), x: f.x - Math.sign(vx || way) * 30 * k, y: under - 18 * k, vx: vx * 0.15, vy: -20, size: K.size * k, grow: 0.6, flipX: vx < 0, alpha: 0.85 * see, life: 0.55 });
      for (let i = 0; i < K.leaves; i++) this.leaf(f.x, under - 8, { vx: vx * 0.35 + (r() - 0.5) * 120, vy: -K.kick * (0.6 + 0.4 * r()), size: 0.7 * k, layer: r() < 0.5 ? 'front' : 'back' });
    }
    // Its ram: a bow wave of wind in front of it.
    if (f.move === 'ram' && this.every('ram', X.ram.everyS, dt)) {
      const R = X.ram;
      this.add({ key: this.pick(R.pictures), x: f.x + way * R.ahead * k, y: f.y + (r() - 0.5) * 40 * k, vx, size: R.size * k, flipX: way < 0, alpha: R.alpha * see, life: R.lifeS, layer: 'front' });
    }
    for (const e of f.events) {
      if (e.type === 'feathers') {
        // Its throw: a flash of light, and air swooshing out along each feather.
        const T = X.throw;
        this.add({ key: 'glint', x: f.x, y: f.y, size: T.flash * k, grow: -T.flash * k * 2, add: true, layer: 'front', life: T.flashS, spin: 180 * DEG });
        for (const s of f.shots.filter((s) => !s.stuck)) this.line('curl-1', f.x, f.y, s.angle, { vx: Math.cos(s.angle) * T.speed, vy: Math.sin(s.angle) * T.speed, size: T.swoosh * k, alpha: 0.7, life: T.lifeS, layer: 'front' });
      }
      if (e.type === 'stick') {
        // A feather into the ground: a puff of dust, a pebble or two hopping, a last glint.
        const S = X.stick;
        this.add({ key: 'puff-1', x: e.x, y: e.y - 8, vy: -30, size: S.dust * scale, grow: 1.2, alpha: 0.8, life: S.dustS });
        for (let i = 0; i < S.pebbles; i++) this.add({ key: 'pebble', x: e.x, y: e.y - 4, vx: (r() - 0.5) * 220, vy: -160 - r() * 120, fall: X.gravity, spin: (r() - 0.5) * 12, size: S.pebble * scale, life: 0.6 });
        this.add({ key: 'glint', x: e.x, y: e.y - 10, size: S.glint * scale, grow: -S.glint * scale * 2.5, add: true, layer: 'front', life: 0.35 });
        // Burning, a spray of sparks.
        if (X.fire.kinds.includes('feather')) {
          const Fi = X.fire;
          for (let i = 0; i < Fi.landEmbers; i++) this.add({ key: 'ember', x: e.x + (r() - 0.5) * 20, y: e.y - 6, vx: (r() - 0.5) * 260, vy: -120 - r() * 160, fall: X.gravity * 0.6, size: Fi.ember * scale * (0.6 + 0.4 * r()), add: true, layer: 'front', life: Fi.emberS });
        }
      }
      if (e.type === 'crash' && e.into === 'ground') {
        // Talons first into the ground: a flash, cracks, dust both ways, rocks flying, a shake.
        const C = X.crash;
        this.add({ key: 'impact', x: e.x, y: e.y - 141 * C.flash * k * 0.45, size: C.flash * k, grow: 0.6, add: true, layer: 'front', life: C.flashS });
        this.add({ key: 'cracks', x: e.x, y: e.y + 6, size: C.cracks * k, alpha: 0.9, life: 3.2 });
        for (const side of [-1, 1]) this.add({ key: side < 0 ? 'cloud-1' : 'cloud-2', x: e.x + side * 60 * k, y: e.y - 40 * k, vx: side * 140, vy: -20, size: C.cloud * k, grow: 0.7, flipX: side < 0, alpha: 0.9, life: 0.8, layer: 'front' });
        this.rocks(e.x, e.y, C.rocks, C.pebbles, C.kick, k);
        this.shake(C.shake, C.shakeS);
      }
      if (e.type === 'free') {
        // Pulled free: a burst of dirt.
        this.add({ key: 'puff-3', x: e.x, y: e.y - 30 * k, vy: -40, size: 0.6 * k, grow: 0.8, alpha: 0.85, life: 0.6, layer: 'front' });
        this.rocks(e.x, e.y, 0, X.free.pebbles, X.crash.kick * 0.7, k);
      }
      if (e.type === 'crash' && e.into === 'tree') {
        // Head first into a trunk: a flash on it, leaves raining down, a shake.
        const T = X.tree, side = Math.sign(e.x - f.x) || 1;
        this.add({ key: 'impact', x: e.x - side * 30 * k, y: e.y, rotation: -side * Math.PI / 2, size: X.crash.flash * k, grow: 0.6, add: true, layer: 'front', life: X.crash.flashS });
        for (let i = 0; i < T.leaves; i++) this.leaf(e.x + (r() - 0.5) * 200 * k, e.y - T.above * k * (0.5 + r()), { vx: (r() - 0.5) * 80, vy: 30 * r(), size: 0.6 * k, life: 2.2, layer: r() < 0.6 ? 'front' : 'back' });
        this.shake(T.shake, X.crash.shakeS);
      }
      if (e.type === 'crash' && e.into === 'stone') {
        // Head first into a stone: a flash on its face, chips flying back off it, dust, a shake.
        const T = X.stone, side = Math.sign(e.x - f.x) || 1;
        this.add({ key: 'impact', x: e.x - side * 30 * k, y: e.y, rotation: -side * Math.PI / 2, size: X.crash.flash * k, grow: 0.6, add: true, layer: 'front', life: X.crash.flashS });
        this.add({ key: 'puff-3', x: e.x - side * 20 * k, y: e.y, vx: -side * 90, vy: -30, size: T.dust * k, grow: 0.8, flipX: side > 0, alpha: 0.85, life: 0.7, layer: 'front' });
        this.rocks(e.x - side * 10 * k, e.y, T.rocks, T.pebbles, X.crash.kick * 0.8, k);
        this.shake(T.shake, X.crash.shakeS);
      }
      if (e.type === 'draw') {
        // Drawing its guns: a sparkle off each wing.
        for (const side of [-1, 1]) this.add({ key: 'glint', x: f.x + way * 120 * k, y: f.y + side * 30 * k, size: X.guns.draw * k, grow: -X.guns.draw * k * 1.5, spin: 6, add: true, layer: 'front', life: 0.4 });
      }
      if (e.type === 'fire') {
        // A shot: a flash at its muzzle, pointing the way it fires, a spark, a puff.
        const G = X.guns;
        this.add({ key: 'impact', x: e.x, y: e.y, rotation: e.angle + Math.PI / 2, size: G.flash * k, grow: 1, add: true, layer: 'front', life: G.flashS });
        this.add({ key: 'glint', x: e.x, y: e.y, size: G.spark * k, grow: -G.spark * k * 5, add: true, layer: 'front', life: G.flashS });
        this.add({ key: 'puff-4', x: e.x, y: e.y, vx: Math.cos(e.angle) * 60, vy: -30, size: G.smokeSize * k, grow: 1.2, alpha: 0.7, life: 0.4, layer: 'front' });
      }
      if (e.type === 'boom' && e.on === 'cat') {
        // A rocket exploding on the cat: a burst all round where it hit, smoke, a shake.
        const G = X.guns;
        for (const turn of [0, Math.PI]) this.add({ key: 'impact', x: e.x, y: e.y, rotation: turn, size: G.catBoom * scale, grow: 0.8, add: true, layer: 'front', life: 0.32 });
        this.add({ key: 'glint', x: e.x, y: e.y, size: G.catBoom * scale * 1.6, grow: -G.catBoom * scale * 4, add: true, layer: 'front', life: 0.25 });
        for (const side of [-1, 1]) this.add({ key: 'puff-3', x: e.x + side * 35 * scale, y: e.y, vx: side * 110, vy: -50, size: G.boomDust * scale * 1.3, grow: 0.7, flipX: side < 0, alpha: 0.9, life: 0.7, layer: 'front' });
        this.shake(G.boomShake * 1.5, 0.22);
      } else if (e.type === 'boom') {
        // A rocket into the ground: a burst, dust, pebbles, a little shake.
        const G = X.guns;
        this.add({ key: 'impact', x: e.x, y: e.y - 141 * G.boom * scale * 0.45, size: G.boom * scale, grow: 0.8, add: true, layer: 'front', life: 0.3 });
        for (const side of [-1, 1]) this.add({ key: side < 0 ? 'cloud-1' : 'cloud-2', x: e.x + side * 30 * scale, y: e.y - 30 * scale, vx: side * 90, vy: -25, size: G.boomDust * scale, grow: 0.6, flipX: side < 0, alpha: 0.85, life: 0.6, layer: 'front' });
        this.rocks(e.x, e.y, 0, G.boomPebbles, 380, scale);
        this.shake(G.boomShake, 0.18);
      }
      if (e.type === 'blow') {
        // Blowing the smoke off its guns: a few slow puffs rising from them.
        for (let i = 0; i < X.guns.blowPuffs; i++) this.add({ key: 'puff-4', x: e.x + way * (150 + i * 12) * k, y: e.y - (110 + i * 18) * k, vx: way * 20, vy: -50, size: X.guns.blowSize * k, grow: 1, alpha: 0.75, life: 0.9, layer: 'front' });
      }
      if (e.type === 'hurt') {
        this.add({ key: 'glint', x: e.x, y: e.y - 40 * k, size: X.hurt.flash * k, grow: -X.hurt.flash * k * 3, spin: 4, add: true, layer: 'front', life: 0.25 });
        this.add({ key: 'impact', x: e.x, y: e.y, rotation: r() * Math.PI * 2, size: 0.45 * k, grow: 0.8, add: true, layer: 'front', life: 0.2 });
        this.shake(6, 0.2);
      }
      if (e.type === 'land' || e.type === 'takeoff') {
        // On its branch: a puff and a few leaves shaken down.
        const P = X.perch;
        this.add({ key: 'puff-2', x: e.x, y: e.y + P.feet * k, vy: -20, size: P.dust * k, grow: 0.8, alpha: 0.8, life: 0.6, layer: 'front' });
        for (let i = 0; i < P.leaves; i++) this.leaf(e.x + (r() - 0.5) * 220 * k, e.y + P.feet * k, { vx: (r() - 0.5) * 60, vy: -60 * r(), size: P.leaf * k, layer: 'front' });
      }
    }
    // Stuck: dust at its feet on every heave.
    if (f.move === 'stuck' && under != null && this.every('heave', X.heave.everyS, dt)) {
      this.add({ key: 'puff-1', x: f.x + (r() - 0.5) * 60 * k, y: under - 12, vy: -50, size: 0.5 * k, grow: 0.9, alpha: 0.8, life: 0.5, layer: 'front' });
      this.rocks(f.x, under, 0, 1, 260, k);
    }
    // Fuming: steam puffing up from its head, either side.
    if (f.move === 'fume' && f.moveS > X.steam.fromS && f.moveS < X.steam.toS && this.every('steam', X.steam.everyS, dt)) {
      const St = X.steam, side = r() < 0.5 ? -1 : 1, D = X.dizzy;
      this.add({ key: 'puff-1', x: f.x + way * D.head.forward * k + side * 70 * k, y: f.y - (D.head.up - 40) * k, vx: side * 50, vy: -St.rise, size: St.size * k, grow: 1.2, alpha: 0.85 * see, life: 0.5, layer: 'front' });
    }
    // Furious after a hit: steam puffing from its head as it shouts.
    if (f.move === 'hurtRage' && this.every('steam', X.steam.everyS, dt)) {
      const St = X.steam, side = r() < 0.5 ? -1 : 1, D = X.dizzy;
      this.add({ key: 'puff-1', x: f.x + way * D.head.forward * k + side * 70 * k, y: f.y - (D.head.up - 40) * k, vx: side * 50, vy: -St.rise, size: St.size * k, grow: 1.2, alpha: 0.85 * see, life: 0.5, layer: 'front' });
    }
    // Enraged: a puff of steam now and then, whatever it's doing.
    if (f.enraged && f.move !== 'fume' && this.every('raging', X.steam.ragingS, dt)) {
      const side = r() < 0.5 ? -1 : 1, D = X.dizzy;
      this.add({ key: 'puff-4', x: f.x + way * D.head.forward * k + side * 70 * k, y: f.y - (D.head.up - 40) * k, vx: side * 40, vy: -X.steam.rise * 0.8, size: X.steam.size * k, grow: 1, alpha: 0.7 * see, life: 0.45, layer: 'front' });
    }
    // Embarrassed: a little sigh from its beak.
    if (f.move === 'embarrassed' && f.moveS > X.sigh.atS && !this.sighed) {
      this.sighed = true;
      this.add({ key: 'puff-1', x: f.x + way * 95 * k, y: f.y - 95 * k, vx: way * X.sigh.drift, vy: 10, size: X.sigh.size * k, grow: 0.8, alpha: 0.75 * see, life: 0.7, layer: 'front' });
    }
    if (f.move !== 'embarrassed') this.sighed = false;
    // Dizzy: the halo and stars circling its head (in front of it as they come round, behind as they go).
    this.stars = [];
    if (f.move === 'dizzy' || f.move === 'ko') {
      // Round its head, wherever its head is: turned with it, lying on its back beaten (its roll).
      const D = X.dizzy, r = f.roll ?? 0, ox = way * D.head.forward * k, oy = -D.head.up * k;
      const hx = f.x + ox * Math.cos(r) - oy * Math.sin(r), hy = f.y + ox * Math.sin(r) + oy * Math.cos(r);
      this.stars.push({ key: 'halo', x: hx, y: hy - 10 * k, rotation: Math.sin(this.time * 3) * 0.1, scaleX: D.halo * k, scaleY: D.halo * k, alpha: see, add: false, layer: 'front' });
      for (let i = 0; i < 3; i++) {
        const a = (this.time / D.roundS + i / 3) * Math.PI * 2;
        this.stars.push({ key: `star-${i + 1}`, x: hx + Math.cos(a) * D.wide * k, y: hy + Math.sin(a) * D.high * k, rotation: a * 0.5, scaleX: D.star * k, scaleY: D.star * k, alpha: see, add: false, layer: Math.sin(a) > 0 ? 'front' : 'back' });
      }
    }
    // The screen's shake, dying away.
    const sh = this.shaking;
    if (sh.left > 0) {
      sh.left = Math.max(0, sh.left - dt);
      const amount = sh.size * (sh.left / sh.total);
      this.offset = { x: (r() - 0.5) * 2 * amount, y: (r() - 0.5) * 2 * amount };
    } else this.offset = { x: 0, y: 0 };
    // Its feathers: each with a little wind trail behind it.
    if (this.every('trail', X.trail.everyS, dt)) for (const s of f.shots) {
      if (s.stuck || s.kind === 'rocket' || this.burns(s)) continue;
      const T = X.trail;
      this.line(this.pick(T.pictures), s.x - Math.cos(s.angle) * T.behind * scale, s.y - Math.sin(s.angle) * T.behind * scale, s.angle, { size: T.size * scale, alpha: T.alpha, life: T.lifeS });
    }
    // ...and shining: a twinkling glint at its tip, fading with it.
    const Sh = X.shine, reach = 55 * scale;
    // Its rockets: smoke streaming from their tails.
    if (this.every('smoke', X.guns.smokeEveryS, dt)) for (const s of f.shots) {
      if (s.kind !== 'rocket') continue;
      const G = X.guns, back = s.reach * G.behind;
      this.add({ key: this.pick(G.smoke), x: s.x - Math.cos(s.angle) * back + (r() - 0.5) * 8, y: s.y - Math.sin(s.angle) * back + (r() - 0.5) * 8, vy: -G.smokeRise, size: G.smokeSize * scale * (0.7 + 0.5 * r()), grow: 1.4, alpha: 0.7, life: G.smokeS });
    }
    this.flames = f.shots.filter((s) => s.kind === 'rocket').map((s, i) => {
      // ...and a flickering engine flame streaming from each one's tail, a glow where it leaves it.
      const G = X.guns, back = s.reach * G.behind, flicker = 0.8 + 0.2 * Math.sin((this.time / G.flickerS + i * 1.7) * Math.PI * 2);
      const long = G.flame * scale * (0.75 + 0.35 * flicker), half = (170 * long) / 2; // the flame picture is 170 px long
      const tail = { x: s.x - Math.cos(s.angle) * back, y: s.y - Math.sin(s.angle) * back };
      return [
        { key: 'flame', x: tail.x - Math.cos(s.angle) * half, y: tail.y - Math.sin(s.angle) * half, rotation: s.angle + Math.PI / 2, scaleX: G.flame * scale * flicker, scaleY: long, alpha: 1, add: false, layer: 'front' },
        { key: 'glint', x: tail.x, y: tail.y, rotation: this.time * 6, scaleX: G.glow * scale * flicker, scaleY: G.glow * scale * flicker, alpha: 0.9, add: true, layer: 'front' },
      ];
    }).flat();
    // Its burning feathers: their fire, sparks and smoke.
    this.fires = this.burn(f.shots, scale, dt);
    this.glints = f.shots.filter((s) => !s.stuck && s.kind !== 'rocket' && !this.burns(s)).map((s, i) => {
      const twinkle = 0.7 + 0.3 * Math.sin(((this.time / Sh.twinkleS) + i * 0.37) * Math.PI * 2);
      return { key: 'glint', x: s.x + Math.cos(s.angle) * reach * 0.6, y: s.y + Math.sin(s.angle) * reach * 0.6, rotation: (this.time * Sh.spin + i * 40) * DEG, scaleX: Sh.size * scale * twinkle, scaleY: Sh.size * scale * twinkle, alpha: s.alpha, add: true, layer: 'front' };
    });

    // Everything moves on, falls, grows, spins, and goes when its life is over.
    for (const b of this.bits) {
      b.age += dt;
      b.vy += b.fall * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.rotation += b.spin * dt;
      // Growing, never past its drawn size (the owner's rule: art is never shown bigger than drawn).
      b.size = Math.min(1, Math.max(0, b.size + b.grow * dt * (b.grow > 0 ? b.size : 1)));
      if (b.sway) b.x += Math.sin((b.age + b.sway) * 3) * 40 * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life && b.size > 0);
  }

  // Whether a shot burns (OWL_FX.fire.kinds).
  burns(s) { return OWL_FX.fire.kinds.includes(s.kind ?? 'feather'); }

  // Its burning shots' fire (what to draw: behind each and over it), and their sparks and smoke,
  // moved on by dt. Flying, the fire streams back from it, the way it flies; stuck in the ground, it
  // rises straight up and dies down as the feather fades.
  burn(shots, scale, dt) {
    const Fi = OWL_FX.fire, r = () => this.random(), out = [];
    const sparks = this.every('embers', Fi.emberEveryS, dt), smoke = this.every('fireSmoke', Fi.smokeEveryS, dt);
    shots.forEach((s, i) => {
      if (!this.burns(s) || s.alpha <= 0) return;
      const size = scale * s.scale * (s.stuck ? Fi.dying + (1 - Fi.dying) * s.alpha : 1);
      const rotation = s.stuck ? 0 : s.angle - Math.PI / 2; // its picture drawn falling: tip down, flames up
      const frame = 1 + (Math.floor(this.time / Fi.flickerS + i * 1.7) % Fi.frames);
      const wob = 1 + Fi.wobble * Math.sin((this.time / Fi.flickerS + i) * 2.1);
      // Its picture's middle: `behind` px back from the feather's middle (up, in the picture).
      const x = s.x + Math.sin(rotation) * Fi.behind * size, y = s.y - Math.cos(rotation) * Fi.behind * size;
      const piece = (key, layer) => ({ key, x, y, rotation, scaleX: size * (2 - wob), scaleY: size * wob, alpha: s.alpha, add: false, layer });
      out.push(piece(`fire-back-${frame}`, 'back'), piece(`fire-front-${frame}`, 'front'));
      if (s.stuck) return;
      // Flying: sparks and a wisp of smoke streaming off its back.
      const bx = -Math.cos(s.angle), by = -Math.sin(s.angle);
      if (sparks) this.add({ key: 'ember', x: s.x + bx * 30 * size + (r() - 0.5) * 30 * size, y: s.y + by * 30 * size, vx: bx * Fi.emberBack + (r() - 0.5) * 60, vy: by * Fi.emberBack - Fi.emberRise, size: Fi.ember * scale * (0.5 + 0.5 * r()), add: true, layer: 'front', life: Fi.emberS });
      if (smoke) this.add({ key: 'puff-4', x: s.x + bx * 70 * size, y: s.y + by * 70 * size, vy: -40, size: Fi.smoke * scale, grow: 1.4, alpha: 0.35, life: Fi.smokeS });
    });
    return out;
  }

  // Rocks and pebbles flying out of the ground at (x, y): up and outwards, spinning, falling back.
  rocks(x, y, rocks, pebbles, kick, k) {
    const r = this.random;
    const pieces = [...Array(rocks).fill('rock'), ...Array(pebbles).fill('pebble')];
    for (const kind of pieces) {
      const key = kind === 'rock' ? (r() < 0.5 ? 'rock-2' : 'rock-3') : 'pebble';
      this.add({ key, x: x + (r() - 0.5) * 50 * k, y: y - 10, vx: (r() - 0.5) * kick, vy: -kick * (0.5 + 0.5 * r()), fall: OWL_FX.gravity * 1.4, spin: (r() - 0.5) * 14, size: (kind === 'rock' ? 0.45 : 0.55) * k, life: 0.9, layer: 'front' });
    }
  }

  // A leaf (or loose feather) fluttering down: slow, swaying, spinning.
  leaf(x, y, more) {
    const r = this.random;
    this.add({ key: this.pick(OWL_FX.leaves), x, y, fall: OWL_FX.gravity * OWL_FX.leafFall, spin: (r() - 0.5) * 6, sway: r() * 3, rotation: r() * Math.PI * 2, life: 1.6, ...more });
  }

  // What to draw now, in the order to draw it.
  list() {
    const out = [];
    if (this.shadow) out.push(this.shadow);
    for (const b of this.bits) {
      // Fading out over the last third of its life (a quick fade in, for what pops).
      const left = 1 - b.age / b.life, alpha = b.alpha * Math.min(1, left * 3, b.age / 0.05 + 0.3);
      out.push({ key: b.key, x: b.x, y: b.y, rotation: b.rotation, scaleX: b.size * (b.flipX ? -1 : 1), scaleY: b.size * (b.flipY ? -1 : 1), alpha, add: b.add, layer: b.layer });
    }
    return out.concat(this.fires ?? [], this.glints, this.flames ?? [], this.stars);
  }
}
