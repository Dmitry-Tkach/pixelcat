// The Storm Owl as a cut-out puppet (the owner's boss, images/levels/autumn/boss-design/owl, its parts
// sheet owl-detailed-parts.png): one drawing of each of its parts (tools/cut-storm-owl.mjs cuts them and
// measures their joints), moved every screen frame. Its round feathery body; its head with no face on
// it, and its face put on that head: its eyes (plain, with the game's pupils looking at the cat, or the
// sheet's own: dizzy, sleepy, glancing), its brows, its beak (its mouth moving with the moves). Its
// feathery wings hang from their shoulder (top left) behind its body, flapped up and down from there;
// its fluffy legs with talons hang under it. Nothing bends, so its parts join with no cut showing.
// Plain code, no Phaser: owlPose works out where every part goes at a moment of a move; the game and
// the preview page (src/pages/owlPreview.js) draw them. Between the moves its body lives on its own
// (owlMotion / stepOwlMotion): its loose parts on springs, its steady head, its lean.
//
// Its moves: fly (the chase: flapping, bobbing), and its emotions (talk, shout, laugh, shock, dizzy,
// hurt, search). More to come from the owner's fight design (storm_owl_boss_combat_system.pdf): the
// dive, the wing gust, the ground slam, the talon grab...

// Where the parts sit: shares of its body's size (as shown), from its body's middle (x forwards, the
// way it faces; y down), except its face's, which are in its head's own px.
// - body: its size against its picture; headBottom: where its head's bottom middle sits on its body.
// - wing: its picture and size; shoulders: where each turns (back: the far wing, mirrored; front: the
//   near); hang: its angle as drawn, hanging (degrees); a wing beat's angle (FLAP: -40 to 35) turns it
//   from hanging (beat down) to lifted (beat up), by lift degrees in all.
// - legs: each leg's top, and their size; legSwing: how far they swing on their own (degrees), how
//   long one swing takes (seconds). Which picture each leg shows, and how it's turned, is its claws'
//   (CLAWS): reaching, ready to grab, unless its feeling says otherwise (the owner's choice).
// - face: where its eyes sit (eyes.back, eyes.front: their middles), how wide each eye's white is
//   (eyes.size px); its brows over them (brows.up: a share of an eye's size above its middle; size:
//   against their picture); its beak (beak: the middle of its top, and its size against an eye's).
// - shade: how dark its far wing and leg are.
import { FLIGHT } from './owlFlight.js';
export const OWL_RIG = {
  body: { size: 0.8 },
  headBottom: { x: 0.06, y: -0.12 },
  wing: { picture: 'wing-1', size: 0.75 },
  shoulders: { back: { x: -0.38, y: -0.06 }, front: { x: 0.34, y: -0.04 } },
  hang: 10, lift: 75,
  legs: { back: { x: -0.1, y: 0.4 }, front: { x: 0.14, y: 0.42 } }, legSize: 0.6,
  legSwing: { degrees: 4, seconds: 1.4 },
  claws: 'reach',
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
export const OWL_FACES = {
  angry: { eyes: 'plain', pupil: 0.36, brows: 'brow-1', browUp: 0.48, beak: 'beak-half' },
  shout: { eyes: 'plain', pupil: 0.32, brows: 'brow-1', browUp: 0.5, beak: 'beak-wide' },
  surprised: { eyes: 'plain', pupil: 0.24, brows: 'brow-3', browUp: 0.8, beak: 'beak-half' },
  squint: { eyes: 'side', brows: 'brow-2', beak: 'beak-half' },
  blink: { eyes: 'sleepy', brows: 'brow-1', browUp: 0.5, beak: 'beak-half' },
  happy: { eyes: 'happy', brows: 'brow-4', browUp: 0.7, beak: 'beak-tongue' }, // ^ ^ eyes, from the owner's other owl sheet
  dizzy: { eyes: 'dizzy', brows: 'brow-5', browUp: 0.8, beak: 'beak-tongue' },
  hurt: { eyes: 'angry', brows: 'brow-2', beak: 'beak-grimace' },
  tired: { eyes: 'sleepy', brows: 'brow-6', beak: 'beak-tongue-small' },
  asleep: { eyes: 'sleepy', brows: 'brow-7', beak: 'beak-shut' },
};
// The moves' mouths, as its beaks: which picture, and how far open (its height against its picture: a
// half-open beak is the wide one, shorter). All drawn from the front, so its beak never seems to turn
// as it talks (the owner's wish): shut is the sheet's nearly shut front beak (beak-half), not its shut
// one drawn from the side.
const BEAKS = {
  'beak-shut': { picture: 'beak-half', open: 1 },
  'beak-talk': { picture: 'beak-wide', open: 0.55 },
  'beak-open': { picture: 'beak-wide', open: 0.8 },
  'beak-wide': { picture: 'beak-wide', open: 1 },
  'beak-grit': { picture: 'beak-grimace', open: 1 }, // teeth gritted, straining
};
// Faces whose mouth stays its own (a tongue out, gritted teeth), whatever the move's mouth. (Laughing,
// its mouth moves.)
const OWN_MOUTH = ['dizzy', 'hurt', 'tired'];
// How far a pupil may go from its eye's middle: to this share of the room it has (the eye's radius
// less the pupil's), so it never touches the eye's edge. Without anything to look at, it looks
// forwards and a little down (lookAhead).
export const OWL_LOOK = { reach: 0.82, lookAhead: { x: 1, y: 0.25 } };

const rad = (deg) => (deg * Math.PI) / 180;
const turn = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const wave = (t, period, phase = 0) => Math.sin(((t / period) + phase) * Math.PI * 2);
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

// Its moves: a pose at a moment (seconds), and how long one loop takes. A pose:
// - wings: { back, front }: each wing's angle up (degrees: positive lifts its tip), and how much it's
//   squashed along its feathers' depth (foreshortening, 1 none);
// - bob: px up (negative) or down; breath: its body stretched (taller) or squashed; tilt: the whole owl
//   tipped forward (degrees); face: a name in OWL_FACES.
// FLY: its wings beat fast (the owner's wish): FLAP.loop seconds a beat, the beat down quicker than the
// beat up (FLAP.down of it), as a bird's; up FLAP.up degrees, down FLAP.low; it rises as they beat
// down, by FLAP.bob px; its body stretches as they beat down (stretch) and squashes as they come up
// (squash).
export const FLAP = { loop: 0.16, down: 0.42, up: 35, low: -40, bob: 4, stretch: 0.03, squash: 0.02 };

// Its flight: the wings beating, the bob, its body breathing with its wings, a blink now and then.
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
    bob, breath, tilt: 4,
    face: (t % 3.2) > 3.05 ? 'blink' : 'angry',
  };
}

// Its emotions (the owner's wish: a moving mouth, head moves, and its body and claws showing the
// feeling too): each flies as it shows its feeling, with a small wind-up before its big moves.
// A pose may add:
// - head: { angle (degrees, forwards positive), x, y (px), squash (taller over 1, squashed under) }:
//   its head's own move;
// - beak: its mouth at that moment (shut, talk, open, wide);
// - lookDir: { x, y }, where its pupils look (a direction), instead of at the cat (scanning, rolling);
// - puff: its body bigger (puffed up with rage) or smaller (shrinking from a blow) than usual;
// - claws: how it holds its talons (CLAWS), and kick: how far they kick out (degrees), for a kick;
// - burst: its loose feathers pop off (when it's hurt): on at the moment they do.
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
// Its attacks' poses: its wings raised high (the feathers' wind-up), swept back (diving and ramming),
// and how far it leans into a dive or a ram (degrees).
const ATTACK = { raised: 55, swept: -55, lean: 24, strikeS: 0.25 }; // strikeS: into its dive, its talons thrust out
// Fuming: how long it lasts, its hunch (seconds), its "hmph!" (at seconds), each head shake (seconds),
// how far its head turns (degrees) and sways (px) as it shakes, and how fast its wings beat (times its
// flight).
const FUME = { length: 1.8, hunchS: 0.15, hmphS: 1.15, shakeS: 0.16, angle: 9, sway: 6, flap: 1.3 };
// Embarrassed: how long it lasts, how slowly its wings beat (times its flight), how low they droop
// (degrees), how much it shrinks, how far its head turns away (degrees, down), when it blinks
// (seconds). (Its sigh is an effect: owlEffects.js.)
const SHY = { length: 2.2, flap: 0.7, droop: 14, shrink: 0.06, turn: 10, blinkS: 1.3 };
// Its wings as guns (the owner's idea: a cowboy, shooting rocket feathers one by one): each wing held
// straight out (turned `forward` degrees from hanging: its tip, measured on the picture, at `tip`, is
// then level in front of its shoulder), aimed at the cat (`aim` degrees down at most `aimMax`, up at
// most `aimMin`), a big feather in its tip as its gun: `picture`, held by its quill (`grip`, px on the
// picture), its tip `featherTip` degrees up from its quill as drawn, `size` (in its own px: shown at
// most at its drawn size in the game, at 0.6). Each shot kicks its wing up (`kick` degrees, for
// `kickS` seconds). Its draw twirls its guns round `twirls` times. A gun in each wing, both pointing
// forwards at the cat, both held in front of its body (the owner's wish): its far wing reaches across
// in front of it from its other side, its gun a little lower (`farLower` degrees) than the near one's.
// Its feather attack aims its wings the same way, bare (held: false: no feather in its tip).
// The wing picture's tip is `wingDir` degrees from its shoulder as drawn, the feather's tip `featherTip`.
const GUNS = { farLower: 10, wingDir: 83, forward: -83, tip: { x: 50, y: 178 }, aimMin: -25, aimMax: 45, picture: 'feather-3', grip: { x: 14, y: 125 }, featherTip: -46, size: 0.95, kick: 22, kickS: 0.14, twirls: 2 };
// Stuck in the ground: how long each heave takes (seconds), how fast its wings beat (times its flight),
// how far each heave lifts its body (px) and stretches its legs (a share).
const STUCK = { heaveS: 0.55, flap: 1.6, pull: 10, stretch: 0.16 };
// Cackling: the middle of its laugh (its head right back), played round and round: a whole number
// of "ha"s, so it loops without a jump.
const CACKLE = Math.floor((LAUGH.length - LAUGH.back.inS - LAUGH.back.outS) / LAUGH.ha) * LAUGH.ha;
// Gliding: its wings held up this far (degrees, as a beat's), trembling this much, its nose down.
const GLIDE = { angle: 20, tremble: 2, tilt: 8 };
// Perched: how slowly it breathes (seconds), how much, and how often its wings ruffle (seconds).
const PERCH = { breathS: 2.4, breath: 0.015, ruffleEveryS: 4, ruffleS: 0.3 };
// A pose made a perched one: wings folded down (ruffling now and then), talons gripping, no bob,
// breathing slowly. Its head's own move and its face stay the pose's.
function perched(t, pose) {
  const into = t % PERCH.ruffleEveryS;
  const ruffle = into < PERCH.ruffleS ? Math.sin((into / PERCH.ruffleS) * Math.PI * 4) * 8 : 0;
  const wing = { angle: FLAP.low + 6 + ruffle, squash: 1 };
  return { ...pose, wings: { back: wing, front: wing }, claws: 'grip', bob: 0, tilt: 0, breath: Math.sin((t / PERCH.breathS) * Math.PI * 2) * PERCH.breath };
}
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
  // Cackling like crazy (its background showing off, flying and looping): its laugh held at its
  // height, head thrown back, every "ha" jolting it, on and on; an evil laugh, with its angry eyes
  // (the owner's choice: angry is its face in the chase; its happy eyes are for hitting the cat).
  cackle: {
    loop: CACKLE,
    pose: (t) => ({ ...OWL_MOVES.laugh.pose(LAUGH.back.inS + (t % CACKLE)), face: 'angry' }),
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
  // Beaten (owlFlight.js, defeat): falling limp, knocked out, its wings flung up and flopping, its
  // eyes spinning, its legs dangling.
  koFall: {
    loop: 0.6,
    pose: (t) => {
      const flop = (k) => ({ angle: FLAP.up - 10 + wave(t + k, 0.3) * 8, squash: 1 });
      return { ...flyPose(0), face: 'dizzy', beak: 'beak-open', claws: 'dangle', bob: 0, breath: 0,
        wings: { back: flop(0.1), front: flop(0) }, puff: 0.98,
        head: { angle: -12 + wave(t, 0.3) * 4, x: 0, y: 0, squash: 1 },
        lookDir: { x: Math.cos((t / 0.5) * Math.PI * 2), y: Math.sin((t / 0.5) * Math.PI * 2) } };
    },
  },
  // ...lying on its back, out cold: its wings spread out flat, its eyes spinning, its tongue out,
  // its legs up and twitching now and then.
  ko: {
    loop: 2,
    pose: (t) => {
      const twitch = t % 0.9 < 0.12;
      const flat = { angle: FLAP.low + 25, squash: 1 };
      return { ...flyPose(0), face: 'dizzy', beak: 'beak-tongue', claws: twitch ? 'spread' : 'curl', bob: 0, breath: wave(t, 1.6) * 0.02,
        wings: { back: flat, front: flat }, puff: 1,
        head: { angle: wave(t, 2) * 3, x: 0, y: 0, squash: 1 },
        lookDir: { x: Math.cos((t / 0.5) * Math.PI * 2), y: Math.sin((t / 0.5) * Math.PI * 2) } };
    },
  },
  // ...and flapping away beaten: tired, slow, droopy beats, its nose down.
  weakFly: {
    loop: 1,
    pose: (t) => {
      const fly = flyPose(t * 0.55);
      const droop = (w) => ({ ...w, angle: w.angle * 0.7 - 10 });
      return { ...fly, face: 'tired', claws: 'dangle', wings: { back: droop(fly.wings.back), front: droop(fly.wings.front) },
        tilt: (fly.tilt ?? 0) + 10, bob: (fly.bob ?? 0) * 1.6 };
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
  // Furious after a hit (the owner's wish, 2026-11-29): it puffs up and shouts at the cat, beak wide,
  // its head thrust at him, talons clenched (its shout from its loudest moment), shaking all over (its
  // flight shakes it: owlFlight.js, hurt).
  hurtRage: {
    loop: 1.2,
    pose: (t) => ({ ...OWL_MOVES.shout.pose(0.4 + t * 0.85), claws: 'clench' }),
  },
  // Gliding: its wings spread and still (a little tremble), no bob, its nose a little down: a calm
  // moment in its flight (systems/adventure/owlFlight.js).
  glide: {
    loop: 2,
    pose: (t) => {
      const wing = { angle: GLIDE.angle + wave(t, 0.5) * GLIDE.tremble, squash: 1 };
      return { ...flyPose(0), wings: { back: wing, front: wing }, bob: 0, breath: 0, tilt: GLIDE.tilt, face: 'angry' };
    },
  },
  // Perched on a branch: its wings folded down, its talons gripping, breathing slowly, its feathers
  // ruffling now and then (a little shake of its wings).
  perch: {
    loop: 4,
    pose: (t) => perched(t, { ...flyPose(0), face: (t % 4) > 3.85 ? 'blink' : 'angry' }),
  },
  // Taunting from its branch: its laugh, sitting.
  perchLaugh: {
    loop: LAUGH.length,
    pose: (t) => perched(t, OWL_MOVES.laugh.pose(t)),
  },
  // Its attacks (systems/adventure/owlFlight.js), each with a clear wind-up the cat can read:
  // The feathers' wind-up: it puffs up and brings both wings round in front of it, aiming them at the
  // cat (the owner's wish, 2026-11-29: as its guns aim, but bare, no feather held), trembling with
  // effort, glaring, its beak open, its talons clenched.
  featherWindup: {
    loop: 0.7,
    pose: (t) => {
      const raise = keyed([[0, 0], [0.3, 1]], t), tremble = wave(t, 0.07) * 3;
      const aimed = { raise, kick: -tremble, held: false };
      return { ...flyPose(0), bob: wave(t, 0.07) * 1.5, breath: 0.02, tilt: -4, face: 'shout',
        beak: 'beak-open', claws: 'clench', puff: keyed([[0, 1], [0.3, 1.1]], t), guns: { back: aimed, front: aimed },
        head: { angle: keyed([[0, 0], [0.3, -6]], t), x: 0, y: 0, squash: keyed([[0, 1], [0.3, 1.04]], t) } };
    },
  },
  // ...then, still aimed at the cat, its wings kick as it flings the feathers at him, beak wide, and
  // they settle back down to its sides.
  featherThrow: {
    loop: 0.35,
    pose: (t) => {
      const aimed = { raise: keyed([[0, 1], [0.2, 1], [0.35, 0]], t), kick: keyed([[0, 0], [0.05, GUNS.kick * 1.4], [0.2, 0]], t), held: false };
      return { ...flyPose(0), bob: keyed([[0, 0], [0.08, -6], [0.35, 0]], t), tilt: keyed([[0, -4], [0.08, 6], [0.35, 2]], t), face: 'shout',
        beak: 'beak-wide', claws: 'spread', puff: keyed([[0, 1.1], [0.35, 1]], t), guns: { back: aimed, front: aimed },
        head: { angle: keyed([[0, -6], [0.08, 10], [0.35, 2]], t), x: keyed([[0, 0], [0.08, 8], [0.35, 0]], t), y: 0, squash: 1 } };
    },
  },
  // The swoop's wind-up: it rises with its wings tucked tight against it, head low, eyes on the cat.
  swoopTuck: {
    loop: 0.6,
    pose: (t) => {
      const wing = { angle: FLAP.low + 2 + wave(t, 0.1) * 2, squash: 0.9 };
      return { ...flyPose(0), wings: { back: wing, front: wing }, bob: 0, breath: -0.01, tilt: keyed([[0, 4], [0.5, 14]], t), face: 'angry',
        beak: 'beak-shut', claws: 'curl', puff: 0.96, head: { angle: 6, x: 4, y: 2, squash: 0.98 } };
    },
  },
  // The dive: its wings swept back, leaning hard into it, beak open; its talons tucked at first, then
  // thrust forwards and open, like an eagle's, as it nears the cat.
  swoopDive: {
    loop: 1.2,
    pose: (t) => {
      const wing = { angle: ATTACK.swept + wave(t, 0.09) * 4, squash: 0.85 };
      return { ...flyPose(0), wings: { back: wing, front: wing }, bob: 0, tilt: ATTACK.lean, face: 'shout',
        beak: 'beak-open', claws: t < ATTACK.strikeS ? 'curl' : 'strike', head: { angle: -6, x: 6, y: 0, squash: 1 } };
    },
  },
  // The ram's wind-up: hovering, it shakes, puffs up and shouts, its talons clenched.
  ramWindup: {
    loop: 0.8,
    pose: (t) => ({ ...OWL_MOVES.shout.pose(Math.min(t * 1.3, 1)), claws: 'clench' }),
  },
  // The ram: head first, wings swept back, leaning hard, beak wide, roaring across.
  ram: {
    loop: 2,
    pose: (t) => {
      const wing = { angle: ATTACK.swept + wave(t, 0.06) * 6, squash: 0.85 };
      return { ...flyPose(0), wings: { back: wing, front: wing }, bob: wave(t, 0.12) * 2, tilt: ATTACK.lean, face: 'shout',
        beak: 'beak-wide', claws: 'curl', puff: 1.04, head: { angle: 10, x: 12, y: 2, squash: 0.96 } };
    },
  },
  // Fuming (the owner's wish: its reaction when the cat gets away from an attack): a little hunch
  // first, then it shakes its head "no!" hard, teeth gritted, puffed up with rage, talons clenched,
  // its wings beating harder; then a short angry "hmph!" and it settles.
  fume: {
    loop: FUME.length,
    pose: (t) => {
      const shaking = t > FUME.hunchS && t < FUME.hmphS;
      return { ...flyPose(t * FUME.flap), face: 'angry', claws: t > FUME.hunchS ? 'clench' : null,
        beak: stepAt([[0, 'beak-grit'], [FUME.hmphS, 'beak-open'], [FUME.hmphS + 0.3, 'beak-shut']], t),
        puff: keyed([[0, 1], [FUME.hunchS, 0.96], [FUME.hunchS + 0.15, 1.08], [FUME.hmphS + 0.3, 1.06], [FUME.length, 1]], t),
        tilt: 6 + (shaking ? wave(t, FUME.shakeS * 2) * 2 : 0),
        head: {
          angle: shaking ? wave(t, FUME.shakeS) * FUME.angle : keyed([[0, 0], [FUME.hunchS, 6], [FUME.hmphS, 0], [FUME.hmphS + 0.1, 10], [FUME.length, 0]], t),
          x: shaking ? wave(t, FUME.shakeS, 0.25) * FUME.sway : keyed([[FUME.hmphS, 0], [FUME.hmphS + 0.1, 8], [FUME.length, 0]], t),
          y: keyed([[0, 0], [FUME.hunchS, 5], [FUME.hunchS + 0.15, 0]], t),
          squash: keyed([[0, 1], [FUME.hunchS, 0.95], [FUME.hunchS + 0.15, 1.03], [FUME.length, 1]], t),
        },
      };
    },
  },
  // Embarrassed (the owner's choice: when the cat has got away again and again): it shrinks a little,
  // turns its head away and glances down, its wings drooping and beating slowly, its talons tucked up,
  // a sheepish mumble, a slow blink, and a sigh as it pulls itself together.
  embarrassed: {
    loop: SHY.length,
    pose: (t) => {
      const fly = flyPose(t * SHY.flap);
      const droop = (w) => ({ ...w, angle: w.angle * 0.6 - SHY.droop });
      const away = keyed([[0, 0], [0.25, 1], [SHY.length - 0.45, 1], [SHY.length, 0]], t);
      return { ...fly, wings: { back: droop(fly.wings.back), front: droop(fly.wings.front) },
        face: t > SHY.blinkS && t < SHY.blinkS + 0.25 ? 'blink' : 'surprised', claws: 'curl',
        beak: t > 0.5 && t < 1.2 ? (Math.floor(t / 0.16) % 2 ? 'beak-talk' : 'beak-shut') : 'beak-shut',
        puff: 1 - away * SHY.shrink,
        lookDir: { x: -0.7 * away + 0.3 * (1 - away), y: 0.7 * away },
        head: { angle: away * SHY.turn, x: -away * 6, y: away * 5, squash: 1 - away * 0.03 } };
    },
  },
  // Its guns (systems/adventure/owlFlight.js, its attack 'guns'): DRAWING them, its wings swinging up
  // to aim and the feathers twirling in its wing tips with a grin; FIRING, one wing then the other,
  // each shot kicking its wing up, yelling; BLOWING the smoke off their tips, smug, wings raised.
  gunsDraw: {
    loop: FLIGHT.guns.drawS,
    pose: (t) => {
      const k = Math.min(1, t / (FLIGHT.guns.drawS * 0.6));
      const twirl = Math.max(0, 1 - t / FLIGHT.guns.drawS) * GUNS.twirls * Math.PI * 2;
      return { ...flyPose(0), bob: 0, tilt: -2, face: 'angry', beak: 'beak-shut', claws: 'clench', puff: 1 + 0.05 * k,
        guns: { back: { raise: k, kick: 0, twirl }, front: { raise: k, kick: 0, twirl } } };
    },
  },
  gunsFire: {
    loop: FLIGHT.guns.everyS * 2,
    pose: (t) => {
      const E = FLIGHT.guns.everyS, since = t % E, side = Math.floor(t / E) % 2 ? 'front' : 'back';
      const kick = Math.max(0, 1 - since / GUNS.kickS) * GUNS.kick;
      const guns = { back: { raise: 1, kick: side === 'back' ? kick : 0 }, front: { raise: 1, kick: side === 'front' ? kick : 0 } };
      return { ...flyPose(0), bob: -kick * 0.15, tilt: -2 - kick * 0.15, face: 'shout', beak: since < 0.12 ? 'beak-wide' : 'beak-grit', claws: 'clench', puff: 1.05, guns,
        head: { angle: -kick * 0.2, x: -kick * 0.2, y: 0, squash: 1 } };
    },
  },
  gunsBlow: {
    loop: FLIGHT.guns.blowS,
    pose: (t) => {
      const up = Math.min(1, t / 0.25);
      return { ...flyPose(0), bob: 0, tilt: -4, face: 'squint', beak: t > 0.25 && t < 0.7 ? 'beak-talk' : 'beak-shut', claws: 'clench',
        guns: { back: { raise: 1, kick: 0, aim: -40 * up }, front: { raise: 1, kick: 0, aim: -40 * up } },
        head: { angle: -4 * up, x: 0, y: 0, squash: 1 } };
    },
  },
  // Its weak moments (systems/adventure/owlFlight.js), when the cat can hit it:
  // Stuck: its talons caught in the ground after a missed swoop. It heaves to pull free: wings
  // beating hard and wide, leaning back, teeth gritted, legs stretched taut on each pull, wincing.
  stuck: {
    loop: STUCK.heaveS * 2,
    pose: (t) => {
      const fly = flyPose(t * STUCK.flap);
      const heave = Math.max(0, Math.sin((t / STUCK.heaveS) * Math.PI)); // each pull, 0 to 1 and back
      const wide = (w) => ({ ...w, angle: w.angle * 1.2 + 10 });
      return { ...fly, wings: { back: wide(fly.wings.back), front: wide(fly.wings.front) },
        bob: -heave * STUCK.pull, tilt: -8 - heave * 6, face: heave > 0.6 ? 'hurt' : 'angry', beak: 'beak-grit',
        claws: 'pull', stretch: 1 + heave * STUCK.stretch, puff: 1 + heave * 0.05,
        head: { angle: -heave * 8, x: -heave * 4, y: 0, squash: 1 + heave * 0.05 } };
    },
  },
  // Pulling free: it pops out of the ground, surprised, and flies up.
  free: {
    loop: 0.6,
    pose: (t) => ({ ...OWL_MOVES.shock.pose(Math.min(t, 0.5) + 0.1), claws: 'dangle' }),
  },
  // Searching: its head turning slowly one way and the other, its eyes scanning the ground, its
  // talons reaching, ready to grab (as always).
  search: {
    loop: 2.8,
    pose: (t) => {
      const sweep = keyed([[0, -1], [1.2, 1], [1.6, 1], [2.6, -1], [2.8, -1]], t);
      return { ...flyPose(t), face: 'angry', beak: 'beak-shut', claws: 'reach',
        head: { angle: sweep * 8, x: sweep * 4, y: 0, squash: 1 }, lookDir: { x: sweep, y: 0.6 } };
    },
  },
};

// How it holds its talons: which picture each foot shows (back, front), how far it's turned (degrees:
// positive swings it forwards), and how squashed (drawn up). Reaching, ready to grab, is how it holds
// them unless its feeling says otherwise (OWL_RIG.claws, the owner's choice). A kick swings them by the
// pose's kick, each the other way; dangling swings them far and slowly (DANGLE).
export const CLAWS = {
  reach: { pictures: ['leg-1', 'leg-3'], angle: [0, 6], squash: 1 },
  grip: { pictures: ['leg-2', 'leg-4'], angle: [0, 0], squash: 1 }, // standing on a branch
  pull: { pictures: ['leg-2', 'leg-4'], angle: [4, -4], squash: 1 }, // caught in the ground, pulling (stretched by the pose)
  clench: { pictures: ['leg-2', 'leg-4'], angle: [-16, -12], squash: 0.85 },
  spread: { pictures: ['grab-4', 'grab-4'], angle: [-6, 6], squash: 1 },
  // An eagle's strike (the owner's wish): its legs thrust forwards, talons open, reaching for the cat.
  // The open foot seen from the side (grab-2) is drawn with its ankle low and its toes up, so it hangs
  // from its ankle (ankle: where, a share of the picture) and turns to point its toes forwards and down;
  // its legs stretch out from under its body (reach: forwards and down, shares of its body; its far
  // leg, then its near one, reaching further), as an eagle's do.
  strike: { pictures: ['grab-2', 'grab-2'], angle: [34, 16], squash: 1.1, ankle: { x: 0.2, y: 0.8 }, reach: [{ x: 0.02, y: 0.16 }, { x: 0.2, y: 0.1 }] },
  curl: { pictures: ['leg-2', 'leg-4'], angle: [-34, -28], squash: 0.78 },
  kick: { pictures: ['leg-2', 'leg-4'], angle: [0, 0], squash: 1 },
  dangle: { pictures: ['leg-2', 'leg-4'], angle: [0, 0], squash: 1 },
};
const DANGLE = { degrees: 18, seconds: 1.3 };
// A foot's look for the pose: its picture, its turn (degrees) and squash.
function clawOf(pose, side, t, rig = OWL_RIG) {
  const name = pose.claws ?? rig.claws;
  const style = CLAWS[name];
  const i = side === 'back' ? 0 : 1, sign = side === 'back' ? 1 : -1;
  let angle = style.angle[i];
  if (name === 'kick') angle += (pose.kick ?? 0) * sign;
  if (name === 'dangle') angle += wave(t, DANGLE.seconds, side === 'back' ? 0 : 0.35) * DANGLE.degrees;
  return { picture: style.pictures[i], angle, squash: style.squash, ankle: style.ankle, reach: style.reach?.[i] };
}

// ----- Its body's life between the moves (the owner's wish: its parts interacting naturally):
// - FOLLOW-THROUGH: its legs and talons hang on springs: they move a moment after its body, overshoot
//   a little and settle. When it speeds up or slows down they swing back or forwards; when it bobs or
//   jolts they flick.
// - A STEADY HEAD, as real owls keep: its body bobs with its wing beats under its head, which stays
//   still (steady: the share of the bob its head doesn't take). Its head tips a little towards the cat
//   (look), and now and then it gives the curious owl head tilt (curious).
// - It leans into its flight, its head's moves overshoot a touch and settle, and its loose feathers
//   drift down when they pop off.
// stepOwlMotion(motion, sense, seconds) every frame, then owlPose takes the motion. sense: its bob
// (px), its place on the screen (x, y, px), its head's own turn (headAngle, degrees) and move (head),
// where the cat is from it (lookAt, px) if anywhere, whether its feathers are bursting (burst), and
// which way it's drawn (way: 1 or -1). Its place and lookAt are in its own px, mirrored with it.
// When its picture swaps sides (way changes, in a turn), its springs are mirrored too, so it goes on
// leaning and swinging the same way on the screen, with no kick.
export const OWL_MOTION = {
  // Its legs' springs: how stiff (higher swings back sooner) and how quickly they settle (higher stops
  // wobbling sooner); what moves them: its speeding up (a degree for each `across` px a second each
  // second) and its bobbing (up/down speed); the back leg a little less (back).
  legs: { stiff: 38, damp: 5, across: 900, bob: 0.9, back: 0.85 },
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
    legs: { back: spring(), front: spring() }, lean: spring(),
    head: { angle: spring(), x: spring(), y: spring(), squash: { angle: 1, speed: 0 } },
    feathers: [], bursting: false, look: 0, time: 0, nextCurious: OWL_MOTION.curious.every * random(), random, last: null,
  };
}

// Moves its springs on by `seconds`; returns how its parts are now: { legs: { back, front }, headTurn,
// lean } (degrees), steady, head (its head's move, sprung), and feathers (its loose feathers flying:
// { key, x, y, rotation, alpha }, px from it).
export function stepOwlMotion(m, { bob = 0, x = 0, y = 0, headAngle = 0, lookAt = null, head = null, burst = false, way = 1 }, seconds, cfg = OWL_MOTION) {
  const dt = Math.min(seconds, 1 / 30);
  m.time += seconds;
  if (m.way != null && way !== m.way) mirrorMotion(m);
  m.way = way;
  if (dt > 0) {
    // A jump in its place (it was moved somewhere new, not flown there) isn't a speed.
    const moved = m.last && Math.hypot(x - m.last.x, y - m.last.y) > cfg.teleport;
    const last = m.last && !moved ? m.last : { bob, x, y, headAngle, vx: 0 };
    const vx = (x - last.x) / dt, vBob = (bob - last.bob + (y - last.y)) / dt, ax = (vx - last.vx) / dt;
    const spring = (s, push, { stiff, damp }, target = 0) => { s.speed += ((target - s.angle) * stiff - s.speed * damp + push) * dt; s.angle += s.speed * dt; };
    const L = cfg.legs;
    spring(m.legs.front, -ax / L.across * 60 - vBob * L.bob, L);
    spring(m.legs.back, (-ax / L.across * 60 - vBob * L.bob) * L.back, L);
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
    legs: { back: m.legs.back.angle, front: m.legs.front.angle }, headTurn: m.look + curious,
    lean: m.lean.angle, steady: cfg.steady,
    head: m.last ? { angle: m.head.angle.angle, x: m.head.x.angle, y: m.head.y.angle, squash: m.head.squash.angle } : head,
    feathers: m.feathers.map((f) => ({ key: f.key, x: f.x, y: f.y, rotation: Math.sin(f.age * f.spin) * rad(F.flutter), alpha: Math.min(1, (F.lifeS - f.age) / 0.4) })),
  };
}

// Its springs mirrored, as its picture swaps sides: what tips one way in its own px tips the other,
// so on the screen nothing moves. Its loose feathers stay where they are.
function mirrorMotion(m) {
  for (const s of [m.lean, m.legs.back, m.legs.front]) { s.angle = -s.angle; s.speed = -s.speed; }
  for (const f of m.feathers) { f.x = -f.x; f.vx = -f.vx; }
  if (m.last) { m.last.x = -m.last.x; m.last.vx = -m.last.vx; }
}

// A pose's head move with the motion's head turn added (its head tipping towards the cat, its curious
// tilt). Its head's move is the motion's sprung one, if it has one: overshooting a touch and settling.
const withTurn = (head, motion) => {
  const own = motion?.head ?? head;
  return motion?.headTurn ? { x: 0, y: 0, squash: 1, ...own, angle: (own?.angle ?? 0) + motion.headTurn } : own;
};

// Its loose feathers, flying, as pictures to draw (in front of it).
const feathersOf = (motion, parts, size) => (motion?.feathers ?? []).filter((f) => parts[f.key]).map((f) => ({
  key: f.key, x: f.x, y: f.y, rotation: f.rotation, scaleX: size, scaleY: size, pivot: parts[f.key].pivots.middle, shade: 1, alpha: f.alpha,
}));
const FEATHER_SIZE = 0.55; // its loose feathers against their pictures

// Moves the parts of a pose that belong to its head by its own head move: turned by angle about
// `origin`, shifted, squashed (taller or wider, its size kept).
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
// pivot, shade, alpha? } (px from its body's middle, radians; draw the picture turned by rotation
// about its pivot, which is put on (x, y)). parts: owl.json's parts. t: the moment (seconds), for its
// legs' slow swing. lookAt: where what it looks at (the cat) is, in the same px (the game divides by
// the owl's size), or none. motion: its body's life (stepOwlMotion), or none.
export function owlPose(parts, pose, rig = OWL_RIG, t = 0, lookAt = null, motion = null) {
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
  const inFront = []; // parts drawn over its body (its wings, held out as guns)
  const wing = parts[rig.wing.picture];
  for (const side of ['back', 'front']) {
    const w = pose.wings[side];
    const gun = pose.guns?.[side];
    if (gun) {
      // A wing as a gun (raise: from hanging to aiming), aimed forwards at the cat (or at the pose's
      // own aim), the far one a little lower; each kicks up as it fires, the big feather in its tip
      // pointing where it does. Both are held in front of its body, like a pair of hands.
      const back = side === 'back';
      const toCat = lookAt ? Math.atan2(lookAt.y, Math.max(1, lookAt.x)) * (180 / Math.PI) : 10;
      const aim = Math.max(GUNS.aimMin, Math.min(GUNS.aimMax, gun.aim ?? toCat)) + (back ? GUNS.farLower : 0);
      const pointing = aim - gun.kick; // degrees: 0 forwards, down positive
      const hanging = lifted(w.angle);
      const rotation = tilt + rad(hanging + ((pointing - GUNS.wingDir) - hanging) * gun.raise);
      const sx = rig.wing.size * puff, sy = rig.wing.size * puff;
      const shoulder = at(rig.shoulders[side]);
      const tip = turn((GUNS.tip.x - wing.pivots.shoulder.x) * sx, (GUNS.tip.y - wing.pivots.shoulder.y) * sy, rotation);
      const barrel = tilt + rad(pointing - GUNS.featherTip) + (gun.twirl ?? 0);
      const shade = back ? rig.shade.back : 1;
      inFront.push({ key: rig.wing.picture, x: shoulder.x, y: shoulder.y, rotation, scaleX: sx, scaleY: sy, pivot: wing.pivots.shoulder, shade });
      if (gun.raise > 0.2 && gun.held !== false) inFront.push({ key: GUNS.picture, x: shoulder.x + tip.x, y: shoulder.y + tip.y, rotation: barrel, scaleX: GUNS.size, scaleY: GUNS.size, pivot: GUNS.grip, shade });
      continue;
    }
    const angle = rad(lifted(w.angle));
    const mirror = side === 'back' ? -1 : 1;
    put(rig.wing.picture, at(rig.shoulders[side]), tilt + angle * mirror, wing.pivots.shoulder, { scaleX: rig.wing.size * puff * mirror, scaleY: rig.wing.size * puff * (w.squash ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its legs under it, swinging slowly, each the other way, hanging on their springs, held as its
  // feeling says (CLAWS).
  const swing = wave(t, rig.legSwing.seconds) * rig.legSwing.degrees;
  for (const side of ['back', 'front']) {
    const claw = clawOf(pose, side, t, rig);
    const leg = parts[claw.picture];
    // Gripping a branch, its legs don't swing.
    const loose = pose.claws === 'grip' || pose.claws === 'pull' ? 0 : (side === 'back' ? swing : -swing) + (motion?.legs[side] ?? 0);
    const hangs = claw.ankle ? { x: leg.w * claw.ankle.x, y: leg.h * claw.ankle.y } : leg.pivots.top;
    const hip = claw.reach ? { x: rig.legs[side].x + claw.reach.x, y: rig.legs[side].y + claw.reach.y } : rig.legs[side];
    put(claw.picture, at(hip), tilt + rad(loose + claw.angle), hangs, { scaleX: rig.legSize, scaleY: rig.legSize * claw.squash * (pose.stretch ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its body, breathing with its wings: a little taller as they beat down, a little wider as they rise.
  put('body', at({ x: 0, y: 0 }), tilt, body.pivots.middle, { scaleX: rig.body.size * puff * (1 - breath / 2), scaleY: rig.body.size * puff * (1 + breath) });
  list.push(...inFront); // a wing held out as a gun, over its body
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
  const face = OWL_FACES[name] ?? OWL_FACES.angry;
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
  const mouth = !OWN_MOUTH.includes(name) && pose.beak ? BEAKS[pose.beak] : { picture: face.beak, open: 1 };
  const beak = parts[mouth.picture];
  const bs = (f.beak.size * f.eyes.size) / beak.w;
  put(mouth.picture, onHead(f.beak.x, f.beak.y), tilt, { x: beak.w / 2, y: beak.h * 0.12 }, { scaleX: bs, scaleY: bs * mouth.open });
  return [...moveHead(list, withTurn(pose.head, motion), headAt, (p) => list.indexOf(p) >= bodyParts), ...feathersOf(motion, parts, FEATHER_SIZE)];
}
