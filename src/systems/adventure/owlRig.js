// The Storm Owl as a cut-out puppet (the owner's boss, images/levels/autumn/boss-design/owl): one drawing
// of each of its parts (tools/cut-storm-owl.mjs cuts them and measures their joints), moved every
// screen frame. The owner's look (2026-11-26): no body, its big round head is the whole owl, with
// small wings beating fast at its sides and its talons hanging under it. Nothing bends, so its parts
// join with no cut showing: its wings turn at the shoulder behind its head, its face (eyes, brows,
// beak) is put on its head and changes with its mood.
// Plain code, no Phaser: owlPose works out where every part goes at a moment of a move; the game and
// the preview page (src/pages/owlPreview.js) draw them.
//
// Its moves: fly (the chase: flapping, bobbing), and its emotions (talk, shout, laugh, shock, dizzy,
// hurt, search: its head moving, the flat owl's mouth moving). More to come from the owner's fight design
// (storm_owl_boss_combat_system.pdf): the dive, the wing gust, the ground slam, the talon grab...

// Where the parts sit, against its head (shares of the head's width and height, from its middle;
// x forwards, the way it faces, y down), and how big each is.
// - headSize: its head against its picture (the owl is its head, so bigger than the sheet drew it on
//   the body: still smaller than it was drawn, as its pictures are cut at half size).
// - wing: the wings' picture (small) and their size against it; shoulders: where each turns
//   (back: the far wing, drawn on the sheet's left; front: the near); talons: each foot's top;
//   talonSize: theirs; crest: the curl on its head, from the head's top middle.
// - face: the eyes in the head's two sockets (tools/cut-storm-owl.mjs finds them in its dark mask),
//   each eyeSize of the bigger socket's height across (big, filling them: the owner's wish); the brow
//   over them, as on the owner's whole owl: its point between the eyes (browForward of the way from
//   their middle towards the front eye), browUp of a socket's height over them, across both eyes
//   (browSize) and thinner than drawn (browThin); the beak under the eyes,
//   towards the front one (the owl is turned to the right, as the owner's whole owl on the parts
//   sheet): beak.front of the way from the face's middle to the front eye; its top tucked under the
//   eyes, beak.tuck of an eye's radius up from their bottom; beak.size: its size against an eye's.
export const OWL_RIG = {
  headSize: 1.6,
  wing: { picture: 'small', size: 1.2 },
  shoulders: { back: { x: -0.36, y: 0.12 }, front: { x: 0.4, y: 0.14 } },
  talons: { back: { x: -0.1, y: 0.44 }, front: { x: 0.16, y: 0.45 } }, talonSize: 1.5,
  crest: { x: 0.03, y: 0.24 },
  face: { eyeSize: 1.1, browUp: 0.48, browSize: 1, browThin: 0.72, browForward: 0.1, beak: { front: 0.5, tuck: 0.4, size: 0.68 } },
  shade: { back: 0.82 }, // the far wing and talon, a little darker
};

// The moves' mouths, as the flat owl's beaks: which picture, and how far open (its height against its
// picture). Talking and laughing open and shut ONE beak drawn from the front (the owner: its beak
// mustn't seem to turn), so the half-open ones are the wide beak, shorter; the sheet's other open
// beaks are drawn turned, so they're not used for it.
const FLAT_BEAKS = {
  'beak-shut': { picture: 'beak-shut', open: 1 },
  'beak-talk': { picture: 'beak-wide', open: 0.55 },
  'beak-open': { picture: 'beak-wide', open: 0.8 },
  'beak-wide': { picture: 'beak-wide', open: 1 },
};

// Its faces: which eyes, brow and beak (the cut's names). A face that looks (pupil: its pupils' size,
// a share of an eye's width) has plain white eyes with the cut's own pupil on them, turned towards
// what it looks at (the cat): the owner's wish. browUp: its brow lower over the eyes (angrier), or
// higher, than the rig's.
export const OWL_FACES = {
  angry: { eyes: 'blank', pupil: 0.42, brow: 'brow-1', browUp: 0.26, beak: 'beak-shut' },
  shout: { eyes: 'blank', pupil: 0.36, brow: 'brow-1', browUp: 0.3, beak: 'beak-wide' },
  squint: { eyes: 'squint', brow: 'brow-2', beak: 'beak-talk' },
  blink: { eyes: 'sleepy', brow: 'brow-1', beak: 'beak-shut' },
  surprised: { eyes: 'blank', pupil: 0.28, brow: 'brow-4', browUp: 0.56, beak: 'beak-open' },
  happy: { eyes: 'happy', brow: 'brow-5', beak: 'beak-open' },
  dizzy: { eyes: 'blank', pupil: 0.3, brow: 'brow-4', browUp: 0.56, beak: 'beak-talk' },
  hurt: { eyes: 'squint', brow: 'brow-2', beak: 'beak-talk' },
};
// How far a pupil may go from its eye's middle: to this share of the room it has (the eye's
// radius less the pupil's), so it never touches the eye's edge. Without anything to look at, it
// looks forwards and a little down (lookAhead).
export const OWL_LOOK = { reach: 0.82, lookAhead: { x: 1, y: 0.25 } };

const rad = (deg) => (deg * Math.PI) / 180;
const turn = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const wave = (t, period, phase = 0) => Math.sin(((t / period) + phase) * Math.PI * 2);

// Its moves: a pose at a moment (seconds), and how long one loop takes. A pose:
// - wings: { back, front }: each wing's angle up (degrees: positive lifts its tip), and how much it's
//   squashed along its feathers' depth (foreshortening, 1 none);
// - bob: px up (negative) or down; tilt: the whole owl tipped forward (degrees); talons: their swing
//   (degrees); face: a name in OWL_FACES.
// FLY: its small wings beat fast (the owner's wish): FLAP.loop seconds a beat, the beat down quicker
// than the beat up (FLAP.down of it), as a bird's; up FLAP.up degrees, down FLAP.low; it rises as they
// beat down, by FLAP.bob px; its body stretches as they beat down (stretch) and squashes as they come
// up (squash).
export const FLAP = { loop: 0.16, down: 0.42, up: 35, low: -40, bob: 4, stretch: 0.03, squash: 0.02 };
const ease = (x) => x * x * (3 - 2 * x);
// A value through keys ([[second, value], ...]), eased between them; held past the last.
export function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0)); }
  }
  return keys[keys.length - 1][1];
}
// What steps at a moment from a list ([[second, thing], ...]): the last whose second has come.
const stepAt = (steps, t) => steps.reduce((now, [at, thing]) => (t >= at ? thing : now), steps[0][1]);

// Its flight: the wings beating, the bob, the talons swinging, a blink now and then. Its body
// breathes with its wings (breath): stretched a little as they beat down, squashed as they come up.
function flyPose(t) {
  const k = (t % FLAP.loop) / FLAP.loop;
  const down = k < FLAP.down;
  const s = down ? k / FLAP.down : (k - FLAP.down) / (1 - FLAP.down);
  const span = FLAP.up - FLAP.low;
  const angle = down ? FLAP.up - span * ease(s) : FLAP.low + span * ease(s);
  const squash = 1 - (0.18 * Math.max(0, -angle)) / -FLAP.low; // the wing seen more edge-on as it beats down
  const bob = down ? FLAP.bob - 2 * FLAP.bob * ease(s) : -FLAP.bob + 2 * FLAP.bob * ease(s);
  const breath = Math.sin(s * Math.PI) * (down ? FLAP.stretch : -FLAP.squash);
  return {
    wings: { back: { angle, squash }, front: { angle, squash } },
    bob, breath, tilt: 4, talons: wave(t, FLAP.loop * 2, 0.15) * 6,
    face: (t % 3.2) > 3.05 ? 'blink' : 'angry',
  };
}

// Its emotions (the owner's wish: a moving mouth, head moves, and its body and claws showing the
// feeling too): each flies as it shows its feeling, with a small wind-up before its big moves.
// A pose may add:
// - head: { angle (degrees, forwards positive), x, y (px), squash (taller over 1, squashed under) }:
//   its head's own move (the flat owl, whose head is all of it, moves whole);
// - beak: its mouth at that moment (shut, talk, open, wide);
// - lookDir: { x, y }, where its pupils look (a direction), instead of at the cat (scanning, rolling);
// - puff: its body bigger (puffed up with rage) or smaller (shrinking from a blow) than usual;
// - claws: how it holds its talons (CLAWS: clench, spread, reach, curl, kick, dangle), and kick: how
//   far they kick out (degrees), for a kick;
// - burst: its loose feathers pop off (when it's hurt): on at the moment they do.
// face: a face both owls have (the flat one's OWL_FACES, the feathery one's OWL_FEATHERY_FACES_SET).
// Mouths moving: a beat of MOUTH seconds for each beak.
const MOUTH = 0.11;
// Its laugh: how long it lasts (seconds); its head thrown back: how far it tips (degrees), how far
// back and up it goes (px), how much it stretches, and how long it takes to go back and to come down
// (seconds), after a little lean forwards first (lean: degrees, at leanS seconds); each "ha" (ha
// seconds): its head's jolt up and back (px, degrees) and stretch; its body's shake (px); its legs'
// kick (degrees).
const LAUGH = {
  length: 2.3, ha: 0.18,
  back: { angle: 22, x: 6, up: 10, stretch: 0.04, inS: 0.35, outS: 0.35, lean: 6, leanS: 0.1 },
  jolt: { angle: 5, up: 5, squash: 0.04 }, shake: 4, kick: 16,
};
const talking = (t, beaks) => beaks[Math.floor(t / MOUTH) % beaks.length];
export const OWL_MOVES = {
  fly: { loop: FLAP.loop, pose: flyPose },
  // Grumbling: its mouth flapping, little nods.
  talk: {
    loop: 1.6,
    pose: (t) => ({ ...flyPose(t), face: 'angry', beak: talking(t, ['beak-shut', 'beak-talk', 'beak-open', 'beak-talk']),
      head: { angle: wave(t, 0.44) * 4, x: 0, y: wave(t, 0.22) * 2, squash: 1 + wave(t, 0.22) * 0.02 } }),
  },
  // Shouting: it rears back (its wind-up), then leans in, beak wide, puffed up with rage, its talons
  // clenched, shaking, and settles.
  shout: {
    loop: 1.8,
    pose: (t) => ({ ...flyPose(t), face: 'shout', claws: t > 0.2 && t < 1.4 ? 'clench' : null,
      beak: stepAt([[0, 'beak-open'], [0.3, 'beak-wide'], [1.3, 'beak-open'], [1.5, 'beak-shut']], t),
      puff: keyed([[0, 1], [0.25, 0.97], [0.4, 1.1], [1.25, 1.08], [1.6, 1]], t),
      head: { angle: keyed([[0, 0], [0.25, -10], [0.4, 12], [1.25, 10], [1.6, 0]], t),
        x: keyed([[0, 0], [0.25, -6], [0.4, 14], [1.25, 12], [1.6, 0]], t) + (t > 0.4 && t < 1.25 ? wave(t, 0.06) * 4 : 0),
        y: 0, squash: keyed([[0, 1], [0.25, 1.06], [0.4, 0.94], [1.25, 0.96], [1.6, 1]], t) } }),
  },
  // Laughing: it leans in a little (its wind-up), then throws its head back and laughs up at the sky
  // (the owner's wish): on each "ha" (LAUGH.ha seconds) its beak snaps wide and half shuts again, its
  // head jolts, its body shakes and its legs kick; then its head comes down, chuckling, and its beak
  // shuts.
  laugh: {
    loop: LAUGH.length,
    pose: (t) => {
      const { back, ha, length } = LAUGH;
      const k = (t % ha) / ha; // through this "ha": its beak widest and its head highest at its start
      const jolt = Math.max(0, 1 - k * 2.5); // each "ha" a jolt, fading quickly
      const thrown = keyed([[0, 0], [back.leanS, 0], [back.inS, 1], [length - back.outS, 1], [length, 0]], t); // how far back its head is
      const leaning = keyed([[0, 0], [back.leanS, 1], [back.inS, 0]], t); // its little lean forwards first
      const laughing = t > back.inS * 0.6 && t < length - back.outS * 0.4;
      return {
        ...flyPose(t), face: 'happy', claws: laughing ? 'kick' : null, kick: laughing ? jolt * LAUGH.kick * (Math.floor(t / ha) % 2 ? 1 : -1) : 0,
        beak: laughing ? (k < 0.45 ? 'beak-wide' : 'beak-open') : t < back.inS ? 'beak-talk' : 'beak-shut',
        head: {
          angle: leaning * back.lean - thrown * back.angle - jolt * LAUGH.jolt.angle * thrown,
          x: -thrown * back.x,
          y: -thrown * back.up - jolt * LAUGH.jolt.up * thrown,
          squash: 1 + thrown * back.stretch + jolt * LAUGH.jolt.squash * thrown,
        },
        // Its body shakes with each "ha".
        bob: flyPose(t).bob + jolt * LAUGH.shake * thrown,
      };
    },
  },
  // Shocked: a tiny flinch down first (its wind-up), then it jerks back and up, stretched tall, eyes
  // wide, its talons spread wide open, and slowly settles.
  shock: {
    loop: 1.7,
    pose: (t) => ({ ...flyPose(t), face: 'surprised', claws: t > 0.1 && t < 1.2 ? 'spread' : null,
      beak: stepAt([[0, 'beak-shut'], [0.14, 'beak-open'], [1.4, 'beak-shut']], t),
      puff: keyed([[0, 1], [0.08, 0.96], [0.2, 1.05], [1.5, 1]], t),
      head: { angle: keyed([[0, 0], [0.08, 3], [0.2, -14], [1, -10], [1.5, 0]], t), x: keyed([[0, 0], [0.2, -10], [1.5, 0]], t),
        y: keyed([[0, 0], [0.08, 4], [0.2, -16], [0.6, -10], [1.5, 0]], t), squash: keyed([[0, 1], [0.08, 0.95], [0.2, 1.14], [0.4, 1.06], [1.5, 1]], t) } }),
  },
  // Dizzy: its head wobbling round, its pupils rolling in circles, its wings drooping (beating
  // weakly, low), its body swaying, its legs dangling loose.
  dizzy: {
    loop: 2,
    pose: (t) => {
      const fly = flyPose(t);
      const droop = (w) => ({ ...w, angle: w.angle * 0.45 - 18 });
      return { ...fly, face: 'dizzy', beak: talking(t / 2, ['beak-talk', 'beak-open']), claws: 'dangle',
        wings: { back: droop(fly.wings.back), front: droop(fly.wings.front) }, tilt: fly.tilt + wave(t, 2) * 6,
        head: { angle: wave(t, 1) * 10, x: wave(t, 1, 0.25) * 6, y: wave(t, 1) * 3, squash: 1 },
        lookDir: { x: Math.cos((t / 0.5) * Math.PI * 2), y: Math.sin((t / 0.5) * Math.PI * 2) } };
    },
  },
  // Hurt: struck: it shrinks back from the blow, squashed, a few loose feathers popping off, its
  // talons curling up, a quick shake, wincing.
  hurt: {
    loop: 1.4,
    pose: (t) => ({ ...flyPose(t), face: 'hurt', claws: t < 1 ? 'curl' : null, burst: t < 0.06,
      beak: stepAt([[0, 'beak-talk'], [0.8, 'beak-shut']], t),
      puff: keyed([[0, 1], [0.06, 0.9], [0.35, 1.02], [0.7, 1]], t),
      head: { angle: keyed([[0, 0], [0.06, -8], [0.8, 0]], t), x: Math.max(0, 1 - t / 0.7) * wave(t, 0.08) * 8, y: keyed([[0, 0], [0.06, 6], [0.6, 0]], t),
        squash: keyed([[0, 1], [0.06, 0.84], [0.25, 1.06], [0.5, 1]], t) } }),
  },
  // Searching: its head turning slowly one way and the other, its eyes scanning the ground, its
  // talons reaching, ready to grab.
  search: {
    loop: 2.8,
    pose: (t) => {
      const sweep = keyed([[0, -1], [1.2, 1], [1.6, 1], [2.6, -1], [2.8, -1]], t);
      return { ...flyPose(t), face: 'angry', beak: 'beak-shut', claws: 'reach',
        head: { angle: sweep * 8, x: sweep * 4, y: 0, squash: 1 }, lookDir: { x: sweep, y: 0.6 } };
    },
  },
};

// How it holds its talons for each feeling: for each owl, which picture each foot shows (back,
// front), how far it's turned (degrees: positive swings it forwards), and how squashed (drawn up). A
// kick swings them by the pose's kick, each the other way; dangling swings them far and slowly (DANGLE).
export const CLAWS = {
  clench: { flat: { pictures: ['talons-2', 'talons-2'], angle: [-16, -12], squash: 0.85 }, feathery: { pictures: ['leg-2', 'leg-4'], angle: [-16, -12], squash: 0.85 } },
  spread: { flat: { pictures: ['talons-3', 'talons-3'], angle: [8, 14], squash: 1.05 }, feathery: { pictures: ['grab-4', 'grab-4'], angle: [-6, 6], squash: 1 } },
  reach: { flat: { pictures: ['talons-3', 'talons-3'], angle: [18, 24], squash: 1 }, feathery: { pictures: ['leg-1', 'leg-3'], angle: [0, 6], squash: 1 } },
  curl: { flat: { pictures: ['talons-2', 'talons-2'], angle: [-32, -28], squash: 0.78 }, feathery: { pictures: ['leg-2', 'leg-4'], angle: [-34, -28], squash: 0.78 } },
  kick: { flat: { pictures: ['talons-1', 'talons-1'], angle: [0, 0], squash: 1 }, feathery: { pictures: ['leg-2', 'leg-4'], angle: [0, 0], squash: 1 } },
  dangle: { flat: { pictures: ['talons-1', 'talons-1'], angle: [0, 0], squash: 1 }, feathery: { pictures: ['leg-2', 'leg-4'], angle: [0, 0], squash: 1 } },
};
const DANGLE = { degrees: 18, seconds: 1.3 };
// A foot's look for the pose: its picture, its turn (degrees) and squash; `own`: the owl's usual.
function clawOf(pose, owl, side, own, t) {
  const style = pose.claws && CLAWS[pose.claws]?.[owl];
  const i = side === 'back' ? 0 : 1, sign = side === 'back' ? 1 : -1;
  if (!style) return { picture: own, angle: 0, squash: 1 };
  let angle = style.angle[i];
  if (pose.claws === 'kick') angle += (pose.kick ?? 0) * sign;
  if (pose.claws === 'dangle') angle += wave(t, DANGLE.seconds, side === 'back' ? 0 : 0.35) * DANGLE.degrees;
  return { picture: style.pictures[i], angle, squash: style.squash };
}

// ----- Its body's life between the moves (the owner's wish: its parts interacting naturally):
// - FOLLOW-THROUGH: its loose parts (legs and talons, the curl on its head, its tail) hang on springs:
//   they move a moment after its body, overshoot a little and settle. When it speeds up or slows down
//   its legs swing back or forwards; when it bobs or jolts they flick; when its head turns its curl
//   wobbles; its tail trails behind as it flies.
// - A STEADY HEAD, as real owls keep: its body bobs with its wing beats under its head, which stays
//   still (steady: the share of the bob its head doesn't take). Its head tips a little towards the cat
//   (look), and now and then it gives the curious owl head tilt (curious).
// stepOwlMotion(motion, sense, seconds) every frame, then owlPose / owlFeatheryPose take the motion.
// sense: its bob (px), its place on the screen (x, y, px), its head's own turn (degrees), and where
// the cat is from it (lookAt, px), if anywhere.
export const OWL_MOTION = {
  // Each spring: how stiff (higher swings back sooner) and how quickly it settles (higher stops
  // wobbling sooner); and what moves it: its legs by the owl's speeding up (across, a degree for each
  // `across` px a second each second) and its bobbing (up/down speed); its curl by its head turning
  // and its bobbing; its tail by its speed across (trailing) and its bobbing.
  legs: { stiff: 38, damp: 5, across: 900, bob: 0.9, back: 0.85 },
  crest: { stiff: 70, damp: 6, turn: 0.6, bob: 0.6 },
  tail: { stiff: 45, damp: 5.5, trail: 60, bob: 0.5, most: 14 },
  steady: 0.75,
  // Leaning into its flight: a degree for each `per` px a second it flies, at most `most`, on a spring.
  lean: { per: 30, most: 12, stiff: 20, damp: 6 },
  // Its head's moves on a spring (each move's head move followed a little loosely), so they overshoot
  // a touch and settle, not stop dead.
  head: { stiff: 320, damp: 22 },
  // Its loose feathers popping off (when it's hurt): how many, how fast they fly out (px a second),
  // how quickly they slow and start to fall (px a second each second), how fast at most they drift
  // down (px a second), how much they flutter (degrees), and how long they last (seconds).
  feathers: { count: 3, speed: 160, fall: 480, drift: 70, flutter: 35, lifeS: 1.6, pictures: ['feather-1', 'feather-2', 'feather-3', 'feather-4'] },
  teleport: 200, // px in a frame: it was put somewhere new (not flown there): no speed
  // Its head tipping towards the cat: at most `most` degrees, and how quickly it follows (a share of
  // the way a second).
  look: { most: 9, follow: 4 },
  // The curious tilt: every `every` seconds (and a random share of `vary` more), for `forS` seconds,
  // tipped `angle` degrees.
  curious: { every: 4.5, vary: 2, forS: 1.1, angle: -14 },
};

// A fresh motion: every spring still.
export function owlMotion(random = Math.random) {
  const spring = () => ({ angle: 0, speed: 0 });
  return {
    legs: { back: spring(), front: spring() }, crest: spring(), tail: spring(), lean: spring(),
    head: { angle: spring(), x: spring(), y: spring(), squash: { angle: 1, speed: 0 } },
    feathers: [], bursting: false, look: 0, time: 0, nextCurious: OWL_MOTION.curious.every * random(), random, last: null,
  };
}

// Moves its springs on by `seconds`; returns how its parts are now: { legs: { back, front }, crest,
// tail, headTurn, lean } (degrees), steady, head (its head's move, sprung), and feathers (its loose
// feathers flying: { key, x, y, rotation, alpha }, px from it). sense also takes its pose's head move
// (head) and whether its feathers are bursting (burst).
export function stepOwlMotion(m, { bob = 0, x = 0, y = 0, headAngle = 0, lookAt = null, head = null, burst = false }, seconds, cfg = OWL_MOTION) {
  const dt = Math.min(seconds, 1 / 30);
  m.time += seconds;
  if (dt > 0) {
    // A jump in its place (it was moved somewhere new, not flown there) isn't a speed.
    const moved = m.last && Math.hypot(x - m.last.x, y - m.last.y) > cfg.teleport;
    const last = m.last && !moved ? m.last : { bob, x, y, headAngle, vx: 0 };
    const vx = (x - last.x) / dt, vBob = (bob - last.bob + (y - last.y)) / dt, ax = (vx - last.vx) / dt, turnSpeed = (headAngle - last.headAngle) / dt;
    const spring = (s, push, { stiff, damp }, target = 0) => { s.speed += ((target - s.angle) * stiff - s.speed * damp + push) * dt; s.angle += s.speed * dt; };
    const L = cfg.legs;
    spring(m.legs.front, -ax / L.across * 60 - vBob * L.bob, L);
    spring(m.legs.back, (-ax / L.across * 60 - vBob * L.bob) * L.back, L);
    spring(m.crest, -turnSpeed * cfg.crest.turn * 10 - vBob * cfg.crest.bob, cfg.crest);
    const T = cfg.tail;
    spring(m.tail, -vBob * T.bob, T, Math.max(-T.most, Math.min(T.most, -vx / T.trail)));
    // Leaning into its flight.
    spring(m.lean, 0, cfg.lean, Math.max(-cfg.lean.most, Math.min(cfg.lean.most, vx / cfg.lean.per)));
    // Its head's move, sprung.
    const goal = head ?? { angle: 0, x: 0, y: 0, squash: 1 };
    for (const k of ['angle', 'x', 'y', 'squash']) spring(m.head[k], 0, cfg.head, goal[k] ?? (k === 'squash' ? 1 : 0));
    // Its feathers: a few pop off as it's hurt, and drift down where they are (not moving with it).
    const F = cfg.feathers;
    if (burst && !m.bursting) for (let i = 0; i < F.count; i++) {
      const a = -Math.PI / 2 + (m.random() - 0.5) * 2.4;
      m.feathers.push({ key: F.pictures[Math.floor(m.random() * F.pictures.length)], x: (m.random() - 0.5) * 40, y: (m.random() - 0.5) * 30, vx: Math.cos(a) * F.speed, vy: Math.sin(a) * F.speed, age: 0, spin: m.random() * 6 });
    }
    m.bursting = burst;
    for (const f of m.feathers) {
      f.age += dt; f.vy = Math.min(f.vy + F.fall * dt, F.drift); f.vx *= 1 - 1.5 * dt;
      f.x += f.vx * dt - (x - last.x); f.y += f.vy * dt - (y - last.y);
    }
    m.feathers = m.feathers.filter((f) => f.age < F.lifeS);
    // Its head tipping towards the cat.
    const want = lookAt ? Math.max(-1, Math.min(1, lookAt.y / (Math.hypot(lookAt.x, lookAt.y) || 1))) * cfg.look.most : 0;
    m.look += (want - m.look) * Math.min(1, cfg.look.follow * dt);
    m.last = { bob, x, y, headAngle, vx };
  }
  // The curious tilt now and then.
  const C = cfg.curious;
  if (m.time > m.nextCurious + C.forS) m.nextCurious = m.time + C.every + C.vary * m.random();
  const into = (m.time - m.nextCurious) / C.forS;
  const curious = into > 0 && into < 1 ? Math.sin(into * Math.PI) * C.angle : 0;
  const F = cfg.feathers;
  return {
    legs: { back: m.legs.back.angle, front: m.legs.front.angle }, crest: m.crest.angle, tail: m.tail.angle, headTurn: m.look + curious,
    lean: m.lean.angle, steady: cfg.steady,
    head: m.last ? { angle: m.head.angle.angle, x: m.head.x.angle, y: m.head.y.angle, squash: m.head.squash.angle } : head,
    feathers: m.feathers.map((f) => ({ key: f.key, x: f.x, y: f.y, rotation: Math.sin(f.age * f.spin) * rad(F.flutter), alpha: Math.min(1, (F.lifeS - f.age) / 0.4) })),
  };
}

// A pose's head move with the motion's head turn added (its head tipping towards the cat, its curious
// tilt).
// (Its head's move is the motion's sprung one, if it has one: overshooting a touch and settling.)
const withTurn = (head, motion) => {
  const own = motion?.head ?? head;
  return motion?.headTurn ? { x: 0, y: 0, squash: 1, ...own, angle: (own?.angle ?? 0) + motion.headTurn } : own;
};

// Scales parts of a pose about `origin`: its body puffing up or shrinking (sx, sy), and breathing.
function scaleParts(list, origin, sx, sy, only = () => true) {
  if (sx === 1 && sy === 1) return list;
  return list.map((p) => (only(p) ? { ...p, x: origin.x + (p.x - origin.x) * sx, y: origin.y + (p.y - origin.y) * sy, scaleX: p.scaleX * sx, scaleY: p.scaleY * sy } : p));
}

// Its loose feathers, flying, as pictures to draw (in front of it).
const feathersOf = (motion, parts, size) => (motion?.feathers ?? []).filter((f) => parts[f.key]).map((f) => ({
  key: f.key, x: f.x, y: f.y, rotation: f.rotation, scaleX: size, scaleY: size, pivot: parts[f.key].pivots.middle, shade: 1, alpha: f.alpha,
}));

// Moves the parts of a pose that belong to its head (or all, for the flat owl) by its own head move:
// turned by angle about `origin`, shifted, squashed (taller or wider, its size kept).
function moveHead(list, head, origin, only = () => true) {
  if (!head) return list;
  const a = rad(head.angle ?? 0), sy = head.squash ?? 1, sx = 1 / Math.sqrt(sy);
  return list.map((p) => {
    if (!only(p)) return p;
    const v = turn((p.x - origin.x) * sx, (p.y - origin.y) * sy, a);
    // Its pupils stay round, and its beak doesn't turn (the owner's wish): they move with the head only.
    const turns = p.key !== 'pupil' && !p.key.startsWith('beak-');
    return { ...p, x: origin.x + v.x + (head.x ?? 0), y: origin.y + v.y + (head.y ?? 0), rotation: p.rotation + (turns ? a : 0), scaleX: p.scaleX * sx, scaleY: p.scaleY * sy };
  });
}

// Where every part goes for a pose: a list, back to front, of { key, x, y, rotation, scaleX, scaleY,
// pivot, shade } (px from its head's middle, radians; draw the picture turned by rotation about its
// pivot, which is put on (x, y)). parts: owl.json's parts. lookAt: where what it looks at (the cat)
// is, in the same px from its head's middle (the game divides by the owl's size), or none. motion: its
// body's life (stepOwlMotion), or none.
export function owlPose(parts, pose, rig = OWL_RIG, lookAt = null, motion = null, t = 0) {
  const head = parts.head;
  const hs = rig.headSize;
  const tilt = rad((pose.tilt ?? 0) + (motion?.lean ?? 0));
  const bob = pose.bob ?? 0;
  // Its head steady as its wings and talons bob (it's all head, so they bob round it).
  const headLift = bob * (1 - (motion?.steady ?? 0));
  // A place on its head's picture (px), turned with its tilt, raised by its (head's) bob.
  const onHead = (px, py, lift = headLift) => { const v = turn((px - head.pivots.middle.x) * hs, (py - head.pivots.middle.y) * hs, tilt); return { x: v.x, y: v.y + lift }; };
  // A place by shares of its head's size, from its middle: its head's (steady), or its body's (bobbing).
  const at = ({ x, y }, lift = headLift) => onHead(head.pivots.middle.x + x * head.w, head.pivots.middle.y + y * head.h, lift);
  const list = [];
  const put = (key, place, rotation, pivot, more = {}) => list.push({ key, x: place.x, y: place.y, rotation, scaleX: 1, scaleY: 1, pivot, shade: 1, ...more });
  // Its wings behind its head: the far one (drawn reaching left) lifts its tip by turning clockwise,
  // the near one the other way.
  for (const side of ['back', 'front']) {
    const w = pose.wings[side];
    const key = `wing-${rig.wing.picture}-${side === 'back' ? 'left' : 'right'}`;
    const angle = side === 'back' ? rad(w.angle) : -rad(w.angle);
    put(key, at(rig.shoulders[side], bob), tilt + angle, parts[key].pivots.shoulder, { scaleX: rig.wing.size, scaleY: rig.wing.size * (w.squash ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its talons under it, swinging, hanging on their springs, held as its feeling says (CLAWS).
  for (const side of ['back', 'front']) {
    const claw = clawOf(pose, 'flat', side, 'talons-1', t);
    const swing = (side === 'back' ? 1 : -1) * (pose.talons ?? 0) + claw.angle + (motion?.legs[side] ?? 0);
    put(claw.picture, at(rig.talons[side], bob), tilt + rad(swing), parts[claw.picture].pivots.top, { scaleX: rig.talonSize, scaleY: rig.talonSize * claw.squash, shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its head, the curl on it, its face.
  put('head', onHead(head.pivots.middle.x, head.pivots.middle.y), tilt, head.pivots.middle, { scaleX: hs, scaleY: hs });
  const crest = parts.crest;
  put('crest', onHead(head.w / 2 + rig.crest.x * head.w, rig.crest.y * head.h), tilt + rad(motion?.crest ?? 0), { x: crest.w / 2, y: crest.h * 0.85 }, { scaleX: hs, scaleY: hs });
  const face = OWL_FACES[pose.face ?? 'angry'];
  const f = rig.face, { eyeBack, eyeFront, face: mid } = head.pivots;
  const socket = Math.max(eyeBack.h, eyeFront.h);
  const eyeR = (f.eyeSize * socket * hs) / 2;
  for (const [side, place] of [['back', eyeBack], ['front', eyeFront]]) {
    const key = `eye-${face.eyes}-${side}`;
    const size = (eyeR * 2) / parts[key].w;
    const eye = onHead(place.x, place.y);
    put(key, eye, tilt, parts[key].pivots.middle, { scaleX: size, scaleY: size });
    if (!face.pupil) continue;
    // Its pupil, turned towards what it looks at, as far as the eye lets it.
    const pupilR = eyeR * face.pupil;
    const dir = pose.lookDir ?? (lookAt ? { x: lookAt.x - eye.x, y: lookAt.y - eye.y } : OWL_LOOK.lookAhead);
    const dx = dir.x, dy = dir.y;
    const d = Math.hypot(dx, dy) || 1;
    const room = (eyeR - pupilR) * OWL_LOOK.reach;
    const pupil = parts.pupil, ps = (pupilR * 2) / pupil.w;
    put('pupil', { x: eye.x + (dx / d) * room, y: eye.y + (dy / d) * room }, 0, pupil.pivots.middle, { scaleX: ps, scaleY: ps });
  }
  // Its brow: its point between the eyes, a little towards the front one; across both eyes; thinner.
  const brow = parts[face.brow], browSize = (f.browSize * (eyeFront.x - eyeBack.x + socket) * hs) / brow.w;
  const between = { x: (eyeBack.x + eyeFront.x) / 2, y: (eyeBack.y + eyeFront.y) / 2 };
  const browAt = onHead(between.x + f.browForward * (eyeFront.x - between.x), between.y - (face.browUp ?? f.browUp) * socket);
  put(face.brow, browAt, tilt, brow.pivots.middle, { scaleX: browSize, scaleY: browSize * f.browThin });
  // The beak, as big against the eyes as on the owner's owl, its top just under them.
  const mouth = pose.beak ? FLAT_BEAKS[pose.beak] : { picture: face.beak, open: 1 };
  const beak = parts[mouth.picture];
  const bs = (f.beak.size * eyeR * 2) / beak.w;
  const beakTop = onHead(mid.x + f.beak.front * (eyeFront.x - mid.x), mid.y + (eyeR / hs) * (1 - f.beak.tuck));
  put(mouth.picture, beakTop, tilt, { x: beak.w / 2, y: 0 }, { scaleX: bs, scaleY: bs * mouth.open });
  // Its body breathing with its wings and puffing up or shrinking with its feeling (it's all head,
  // so all of it), about its talons' height; then its head's own move, the same way.
  const base = at({ x: 0, y: 0.45 });
  const puff = pose.puff ?? 1, breath = pose.breath ?? 0;
  const moved = moveHead(scaleParts(list, base, puff * (1 - breath / 2), puff * (1 + breath)), withTurn(pose.head, motion), base);
  return [...moved, ...feathersOf(motion, parts, hs * 0.5)];
}

// ----- The feathery version (the owner's owl-detailed-parts.png, cut to storm-owl-feathery): built
// from parts as the flat one is: its round feathery body, its head with no face on it, and the face
// put on that head: its eyes (plain, with the game's pupils looking at the cat, or the sheet's own:
// dizzy, sleepy, glancing), its brows, its beak (its mouth moving with the moves). Its feathery wings
// hang from their shoulder (top left) behind its body, flapped up and down from there; its fluffy legs
// with talons hang under it, swinging slowly (the owner: not as fast as its wings).
// Places are shares of its body's size (as shown), from its body's middle, except its face's, which
// are in its head's own px.
// - body: its size against its picture; headBottom: where its head's bottom middle sits on its body.
// - wing: its picture and size; shoulders: where each turns; hang: its angle as drawn, hanging
//   (degrees); a wing beat's angle (FLAP: -40 to 35) turns it from hanging (beat down) to lifted (beat
//   up), by lift degrees in all.
// - legs: each leg's picture and top, their size; legSwing: how far they swing (degrees), how long one
//   swing takes (seconds).
// - face: where its eyes sit (eyes.back, eyes.front: their middles), how wide each eye's white is
//   (eyes.size px); its brows over them (brows.up: a share of an eye's size above its middle; size:
//   against their picture); its beak (beak: the middle of its top, and its size against an eye's).
export const OWL_FEATHERY_RIG = {
  body: { size: 0.8 },
  headBottom: { x: 0.06, y: -0.12 },
  wing: { picture: 'wing-1', size: 0.75 },
  shoulders: { back: { x: -0.38, y: -0.06 }, front: { x: 0.34, y: -0.04 } },
  hang: 10, lift: 75,
  legs: { back: { picture: 'leg-2', x: -0.1, y: 0.4 }, front: { picture: 'leg-4', x: 0.14, y: 0.42 } }, legSize: 0.6,
  legSwing: { degrees: 4, seconds: 1.4 },
  // No tail: the sheet's tail fan is drawn from the front, and under an owl turned to the right only a
  // pale sliver of it showed behind its back claw, like a mistake (the owner saw it).
  tail: null,
  face: {
    eyes: { back: { x: 152, y: 156 }, front: { x: 237, y: 153 }, size: 70 },
    brows: { up: 0.62, size: 0.95 },
    beak: { x: 197, y: 158, size: 0.9 },
  },
  shade: { back: 0.82 },
};
// Its faces: which eyes (plain: the game's pupils on them; or the sheet's own), which brows (a pair),
// how low they sit (browUp, against the rig's), and its beak when the move doesn't move its mouth.
// pupil: its pupils' size (a share of an eye's).
export const OWL_FEATHERY_FACES_SET = {
  angry: { eyes: 'plain', pupil: 0.36, brows: 'brow-1', browUp: 0.48, beak: 'beak-half' },
  shout: { eyes: 'plain', pupil: 0.32, brows: 'brow-1', browUp: 0.5, beak: 'beak-wide' },
  surprised: { eyes: 'plain', pupil: 0.24, brows: 'brow-3', browUp: 0.8, beak: 'beak-half' },
  squint: { eyes: 'side', brows: 'brow-2', beak: 'beak-half' },
  blink: { eyes: 'sleepy', brows: 'brow-1', browUp: 0.5, beak: 'beak-half' },
  happy: { eyes: 'happy', brows: 'brow-4', browUp: 0.7, beak: 'beak-tongue' }, // the flat owl's ^ ^ eyes (the owner's choice)
  dizzy: { eyes: 'dizzy', brows: 'brow-5', browUp: 0.8, beak: 'beak-tongue' },
  hurt: { eyes: 'angry', brows: 'brow-2', beak: 'beak-grimace' },
  tired: { eyes: 'sleepy', brows: 'brow-6', beak: 'beak-tongue-small' },
  asleep: { eyes: 'sleepy', brows: 'brow-7', beak: 'beak-shut' },
};
// The faces the feathery owl has.
export const OWL_FEATHERY_FACES = Object.keys(OWL_FEATHERY_FACES_SET);
// The moves' mouths, as the feathery owl's beaks: which picture, and how far open (its height against
// its picture: a half-open beak is the wide one, shorter). All drawn from the front, so its beak never
// seems to turn as it talks (the owner's wish): shut is the sheet's nearly shut front beak (beak-half),
// not its shut one drawn from the side.
const FEATHERY_BEAKS = {
  'beak-shut': { picture: 'beak-half', open: 1 },
  'beak-talk': { picture: 'beak-wide', open: 0.55 },
  'beak-open': { picture: 'beak-wide', open: 0.8 },
  'beak-wide': { picture: 'beak-wide', open: 1 },
};
// Faces whose mouth stays its own (a tongue out, gritted teeth), whatever the move's mouth. (Laughing,
// its mouth moves.)
const OWN_MOUTH = ['dizzy', 'hurt', 'tired'];

// Where every part of the feathery owl goes for a pose, as owlPose lists them (px from its body's
// middle). t: the moment (seconds), for its legs' slow swing. lookAt: where what it looks at (the cat)
// is, in the same px, or none.
export function owlFeatheryPose(parts, pose, rig = OWL_FEATHERY_RIG, t = 0, lookAt = null, motion = null) {
  const body = parts.body;
  const puff = pose.puff ?? 1, breath = pose.breath ?? 0;
  // Its body: its size, puffed up or shrunk with its feeling.
  const bw = body.w * rig.body.size * puff, bh = body.h * rig.body.size * puff;
  const tilt = rad((pose.tilt ?? 0) + (motion?.lean ?? 0));
  const lift = pose.bob ?? 0;
  // A place by shares of its body's size, from its middle, turned with its tilt, bobbing.
  const at = ({ x, y }) => { const v = turn(x * bw, y * bh, tilt); return { x: v.x, y: v.y + lift }; };
  const list = [];
  const put = (key, place, rotation, pivot, more = {}) => list.push({ key, x: place.x, y: place.y, rotation, scaleX: 1, scaleY: 1, pivot, shade: 1, ...more });
  // Its wings behind its body: the near one drawn as it is, hanging down from its top left; the far
  // one mirrored. A beat lifts each from hanging.
  const lifted = (angle) => rig.hang - ((angle - FLAP.low) / (FLAP.up - FLAP.low)) * rig.lift;
  const wing = parts[rig.wing.picture];
  for (const side of ['back', 'front']) {
    const w = pose.wings[side];
    const angle = rad(lifted(w.angle));
    const mirror = side === 'back' ? -1 : 1;
    put(rig.wing.picture, at(rig.shoulders[side]), tilt + angle * mirror, wing.pivots.shoulder, { scaleX: rig.wing.size * puff * mirror, scaleY: rig.wing.size * puff * (w.squash ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its tail under its body, trailing on its spring.
  if (rig.tail) put('tail', at(rig.tail), tilt + rad(motion?.tail ?? 0), parts.tail.pivots.top, { scaleX: rig.tail.size, scaleY: rig.tail.size, shade: rig.shade.back });
  // Its legs under it, swinging slowly, each the other way, hanging on their springs, held as its
  // feeling says (CLAWS).
  const swing = wave(t, rig.legSwing.seconds) * rig.legSwing.degrees;
  for (const side of ['back', 'front']) {
    const l = rig.legs[side];
    const claw = clawOf(pose, 'feathery', side, l.picture, t);
    const leg = parts[claw.picture];
    put(claw.picture, at(l), tilt + rad((side === 'back' ? swing : -swing) + claw.angle + (motion?.legs[side] ?? 0)), leg.pivots.top, { scaleX: rig.legSize, scaleY: rig.legSize * claw.squash, shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its body, breathing with its wings: a little taller as they beat down, a little wider as they rise.
  put('body', at({ x: 0, y: 0 }), tilt, body.pivots.middle, { scaleX: rig.body.size * puff * (1 - breath / 2), scaleY: rig.body.size * puff * (1 + breath) });
  // Its head on its body, and its face on its head (all moved by its head's own move).
  const bodyParts = list.length;
  const head = parts.head;
  // Its head steady as its body bobs under it.
  const headAt = at(rig.headBottom);
  headAt.y -= (pose.bob ?? 0) * (motion?.steady ?? 0);
  const bottom = { x: head.w / 2, y: head.h };
  put('head', headAt, tilt, bottom);
  const onHead = (x, y) => { const v = turn(x - bottom.x, y - bottom.y, tilt); return { x: headAt.x + v.x, y: headAt.y + v.y }; };
  const name = pose.face ?? 'angry';
  const face = OWL_FEATHERY_FACES_SET[name] ?? OWL_FEATHERY_FACES_SET.angry;
  const f = rig.face;
  for (const side of ['back', 'front']) {
    const key = face.eyes === 'plain' ? `eye-plain-${side}-blank` : `eye-${face.eyes}-${side}`;
    const pic = parts[key], white = pic.pivots.white ?? { x: pic.w / 2, y: pic.h / 2, w: pic.w * 0.75, h: pic.h * 0.75 };
    const size = f.eyes.size / white.w;
    const c = onHead(f.eyes[side].x, f.eyes[side].y);
    put(key, c, tilt, white, { scaleX: size, scaleY: size });
    if (face.eyes !== 'plain') continue;
    // Its pupil, towards what it looks at, as far as the eye lets it.
    const eyeR = (f.eyes.size / 2) * (white.h / white.w);
    const pupilR = (f.eyes.size / 2) * face.pupil;
    const dir = pose.lookDir ?? (lookAt ? { x: lookAt.x - c.x, y: lookAt.y - c.y } : OWL_LOOK.lookAhead);
    const d = Math.hypot(dir.x, dir.y) || 1;
    const room = (eyeR - pupilR) * OWL_LOOK.reach;
    const ps = (pupilR * 2) / parts.pupil.w;
    put('pupil', { x: c.x + (dir.x / d) * room, y: c.y + (dir.y / d) * room }, 0, parts.pupil.pivots.middle, { scaleX: ps, scaleY: ps });
  }
  for (const side of ['back', 'front']) {
    const key = `${face.brows}-${side}`, pic = parts[key];
    const e = f.eyes[side];
    put(key, onHead(e.x, e.y - (face.browUp ?? f.brows.up) * f.eyes.size), tilt, pic.pivots.middle, { scaleX: f.brows.size, scaleY: f.brows.size });
  }
  // Its beak: the move's mouth, unless the face has its own (a tongue out, gritted teeth).
  const mouth = !OWN_MOUTH.includes(name) && pose.beak ? FEATHERY_BEAKS[pose.beak] : { picture: face.beak, open: 1 };
  const beak = parts[mouth.picture];
  const bs = (f.beak.size * f.eyes.size) / beak.w;
  put(mouth.picture, onHead(f.beak.x, f.beak.y), tilt, { x: beak.w / 2, y: beak.h * 0.12 }, { scaleX: bs, scaleY: bs * mouth.open });
  return [...moveHead(list, withTurn(pose.head, motion), headAt, (p) => list.indexOf(p) >= bodyParts), ...feathersOf(motion, parts, 0.55)];
}
