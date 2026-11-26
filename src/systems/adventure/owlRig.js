// The Storm Owl as a cut-out puppet (the owner's boss, images/levels/autumn/boss-design/owl): one drawing
// of each of its parts (tools/cut-storm-owl.mjs cuts them and measures their joints), moved every
// screen frame. The owner's look (2026-11-26): no body, its big round head is the whole owl, with
// small wings beating fast at its sides and its talons hanging under it. Nothing bends, so its parts
// join with no cut showing: its wings turn at the shoulder behind its head, its face (eyes, brows,
// beak) is put on its head and changes with its mood.
// Plain code, no Phaser: owlPose works out where every part goes at a moment of a move; the game and
// the preview page (src/pages/owlPreview.js) draw them.
//
// Its moves: fly (the chase: flapping, bobbing). More to come from the owner's fight design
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
// beat down, by FLAP.bob px.
export const FLAP = { loop: 0.16, down: 0.42, up: 35, low: -40, bob: 4 };
const ease = (x) => x * x * (3 - 2 * x);
export const OWL_MOVES = {
  fly: {
    loop: FLAP.loop,
    pose: (t) => {
      const k = (t % FLAP.loop) / FLAP.loop;
      const down = k < FLAP.down;
      const s = down ? k / FLAP.down : (k - FLAP.down) / (1 - FLAP.down);
      const span = FLAP.up - FLAP.low;
      const angle = down ? FLAP.up - span * ease(s) : FLAP.low + span * ease(s);
      const squash = 1 - (0.18 * Math.max(0, -angle)) / -FLAP.low; // the wing seen more edge-on as it beats down
      const bob = down ? FLAP.bob - 2 * FLAP.bob * ease(s) : -FLAP.bob + 2 * FLAP.bob * ease(s);
      return {
        wings: { back: { angle, squash }, front: { angle, squash } },
        bob, tilt: 4, talons: wave(t, FLAP.loop * 2, 0.15) * 6,
        // A blink now and then.
        face: (t % 3.2) > 3.05 ? 'blink' : 'angry',
      };
    },
  },
};

// Where every part goes for a pose: a list, back to front, of { key, x, y, rotation, scaleX, scaleY,
// pivot, shade } (px from its head's middle, radians; draw the picture turned by rotation about its
// pivot, which is put on (x, y)). parts: owl.json's parts. lookAt: where what it looks at (the cat)
// is, in the same px from its head's middle (the game divides by the owl's size), or none.
export function owlPose(parts, pose, rig = OWL_RIG, lookAt = null) {
  const head = parts.head;
  const hs = rig.headSize;
  const tilt = rad(pose.tilt ?? 0);
  const lift = pose.bob ?? 0;
  // A place on its head's picture (px), turned with its tilt, raised by its bob.
  const onHead = (px, py) => { const v = turn((px - head.pivots.middle.x) * hs, (py - head.pivots.middle.y) * hs, tilt); return { x: v.x, y: v.y + lift }; };
  // A place by shares of its head's size, from its middle.
  const at = ({ x, y }) => onHead(head.pivots.middle.x + x * head.w, head.pivots.middle.y + y * head.h);
  const list = [];
  const put = (key, place, rotation, pivot, more = {}) => list.push({ key, x: place.x, y: place.y, rotation, scaleX: 1, scaleY: 1, pivot, shade: 1, ...more });
  // Its wings behind its head: the far one (drawn reaching left) lifts its tip by turning clockwise,
  // the near one the other way.
  for (const side of ['back', 'front']) {
    const w = pose.wings[side];
    const key = `wing-${rig.wing.picture}-${side === 'back' ? 'left' : 'right'}`;
    const angle = side === 'back' ? rad(w.angle) : -rad(w.angle);
    put(key, at(rig.shoulders[side]), tilt + angle, parts[key].pivots.shoulder, { scaleX: rig.wing.size, scaleY: rig.wing.size * (w.squash ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its talons under it, swinging.
  const talons = parts['talons-1'];
  put('talons-1', at(rig.talons.back), tilt + rad(pose.talons ?? 0), talons.pivots.top, { scaleX: rig.talonSize, scaleY: rig.talonSize, shade: rig.shade.back });
  put('talons-1', at(rig.talons.front), tilt + rad(-(pose.talons ?? 0)), talons.pivots.top, { scaleX: rig.talonSize, scaleY: rig.talonSize });
  // Its head, the curl on it, its face.
  put('head', onHead(head.pivots.middle.x, head.pivots.middle.y), tilt, head.pivots.middle, { scaleX: hs, scaleY: hs });
  const crest = parts.crest;
  put('crest', onHead(head.w / 2 + rig.crest.x * head.w, rig.crest.y * head.h), tilt, { x: crest.w / 2, y: crest.h * 0.85 }, { scaleX: hs, scaleY: hs });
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
    const dx = lookAt ? lookAt.x - eye.x : OWL_LOOK.lookAhead.x, dy = lookAt ? lookAt.y - eye.y : OWL_LOOK.lookAhead.y;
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
  const beak = parts[face.beak];
  const bs = (f.beak.size * eyeR * 2) / beak.w;
  const beakTop = onHead(mid.x + f.beak.front * (eyeFront.x - mid.x), mid.y + (eyeR / hs) * (1 - f.beak.tuck));
  put(face.beak, beakTop, tilt, { x: beak.w / 2, y: 0 }, { scaleX: bs, scaleY: bs });
  return list;
}

// ----- The feathery version (the owner's owl-failed-parts.png, cut to storm-owl-feathery): its round
// feathery body, and on it one of six whole heads, each its own face, so its face changes by swapping
// its head; feathery wings that hang from their shoulder (their top left), flapped up and down from
// there, behind its body; fluffy legs with talons under it, swinging slowly (the owner: not as fast as
// its wings). The same moves (OWL_MOVES) drive it.
// Places are shares of its body's size (as shown), from its body's middle.
// - body: its size against its picture.
// - heads: which head shows for each face (a face it has no head for shows angry); headBottom: where a
//   head's bottom middle sits on the body.
// - wing: its picture and size; shoulders: where each turns; hang: its angle as drawn, hanging
//   (degrees); a wing beat's angle (OWL_MOVES' -40 to 35) turns it from hanging (beat down) to lifted
//   (beat up), by lift degrees in all.
// - legs: each leg's top, and their size; legSwing: how far they swing (degrees) and how long one swing
//   takes (seconds).
export const OWL_FEATHERY_RIG = {
  body: { size: 0.8 },
  heads: { angry: 'head-angry', shout: 'head-angry', surprised: 'head-shocked', squint: 'head-tired', blink: 'head-asleep', happy: 'head-angry', dizzy: 'head-dizzy', hurt: 'head-hurt', tired: 'head-tired', asleep: 'head-asleep' },
  headBottom: { x: 0.06, y: -0.12 },
  wing: { picture: 'wing-3', size: 0.58 },
  shoulders: { back: { x: -0.38, y: -0.06 }, front: { x: 0.34, y: -0.04 } },
  hang: 10, lift: 75,
  legs: { back: { x: -0.1, y: 0.4 }, front: { x: 0.14, y: 0.42 } }, legSize: 0.65,
  legSwing: { degrees: 4, seconds: 1.4 },
  shade: { back: 0.82 },
  // A head whose drawn eyes can't be cleaned (the angry head's pupils touch its brows): plain round
  // eyes laid over them (the sheet's own, their pupils painted out: eye-wide-*-blank), and the game's
  // pupils on them, under an angry lid drawn over each (lid.png), slanting towards the beak. Each in
  // the head's own px: the eye's middle and size, its lid's middle, size and slant (degrees).
  eyesOver: {
    'head-angry': {
      back: { x: 138, y: 144, w: 80, h: 64, lid: { x: 138, y: 117, w: 96, h: 30, angle: 16 } },
      front: { x: 212, y: 141, w: 46, h: 50, lid: { x: 210, y: 120, w: 58, h: 26, angle: -26 } },
      pupil: 0.3, // a share of its eye's size
    },
  },
};
// The faces the feathery owl has (its heads).
export const OWL_FEATHERY_FACES = ['angry', 'surprised', 'dizzy', 'tired', 'hurt', 'asleep'];

// Where every part of the feathery owl goes for a pose, as owlPose lists them (px from its body's
// middle). t: the moment (seconds), for its legs' slow swing. lookAt: where what it looks at (the cat)
// is, in the same px, or none: a head whose eyes the cut tool found (and painted their drawn pupils
// out of, head-<face>-eyes) gets its own pupils, turned towards it (the owner's wish).
export function owlFeatheryPose(parts, pose, rig = OWL_FEATHERY_RIG, t = 0, lookAt = null) {
  const body = parts.body;
  const bw = body.w * rig.body.size, bh = body.h * rig.body.size;
  const tilt = rad(pose.tilt ?? 0);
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
    put(rig.wing.picture, at(rig.shoulders[side]), tilt + angle * mirror, wing.pivots.shoulder, { scaleX: rig.wing.size * mirror, scaleY: rig.wing.size * (w.squash ?? 1), shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its legs under it, swinging slowly, each the other way.
  const swing = wave(t, rig.legSwing.seconds) * rig.legSwing.degrees;
  for (const [side, key] of [['back', 'leg-1'], ['front', 'leg-2']]) {
    const leg = parts[key];
    put(key, at(rig.legs[side]), tilt + rad(side === 'back' ? swing : -swing), leg.pivots.top, { scaleX: rig.legSize, scaleY: rig.legSize, shade: side === 'back' ? rig.shade.back : 1 });
  }
  // Its body, then its head, for its face, on its bottom middle.
  put('body', at({ x: 0, y: 0 }), tilt, body.pivots.middle, { scaleX: rig.body.size, scaleY: rig.body.size });
  const key = rig.heads[pose.face ?? 'angry'] ?? 'head-angry';
  const head = parts[key];
  const headAt = at(rig.headBottom);
  put(key, headAt, tilt, head.pivots.bottom);
  // A place on the head's own picture (px), turned with its tilt.
  const onHead = (x, y) => { const v = turn(x - head.pivots.bottom.x, y - head.pivots.bottom.y, tilt); return { x: headAt.x + v.x, y: headAt.y + v.y }; };
  // A pupil at an eye's middle, towards what it looks at, as far as the eye lets it.
  const look = (c, eyeR, pupilR) => {
    const dx = lookAt ? lookAt.x - c.x : OWL_LOOK.lookAhead.x, dy = lookAt ? lookAt.y - c.y : OWL_LOOK.lookAhead.y;
    const d = Math.hypot(dx, dy) || 1;
    const room = (eyeR - pupilR) * OWL_LOOK.reach;
    const ps = (pupilR * 2) / parts.pupil.w;
    put('pupil', { x: c.x + (dx / d) * room, y: c.y + (dy / d) * room }, 0, parts.pupil.pivots.middle, { scaleX: ps, scaleY: ps });
  };
  const over = rig.eyesOver?.[key];
  if (over && parts['eye-wide-back-blank'] && parts.lid) {
    // Its drawn eyes covered with plain round ones, its pupils, its angry lids over them.
    for (const side of ['back', 'front']) {
      const e = over[side], pic = parts[`eye-wide-${side}-blank`], white = pic.pivots.white;
      const c = onHead(e.x, e.y);
      put(`eye-wide-${side}-blank`, c, tilt, white, { scaleX: e.w / white.w, scaleY: e.h / white.h });
      look(c, Math.min(e.w, e.h) / 2, (Math.min(e.w, e.h) / 2) * over.pupil);
    }
    for (const side of ['back', 'front']) {
      const l = over[side].lid;
      put('lid', onHead(l.x, l.y), tilt + rad(l.angle), parts.lid.pivots.middle, { scaleX: l.w / parts.lid.w, scaleY: l.h / parts.lid.h });
    }
    return list;
  }
  // Its eyes looking: its plain eyes laid over its head, and its pupils on them, towards what it
  // looks at, as far as each eye lets them.
  const { eyeBack, eyeFront } = head.pivots;
  if (parts[`${key}-eyes`] && eyeBack?.pupil && eyeFront?.pupil) {
    put(`${key}-eyes`, headAt, tilt, head.pivots.bottom);
    const pupil = parts.pupil;
    for (const eye of [eyeBack, eyeFront]) {
      const v = turn(eye.x - head.pivots.bottom.x, eye.y - head.pivots.bottom.y, tilt);
      const c = { x: headAt.x + v.x, y: headAt.y + v.y };
      const dx = lookAt ? lookAt.x - c.x : OWL_LOOK.lookAhead.x, dy = lookAt ? lookAt.y - c.y : OWL_LOOK.lookAhead.y;
      const d = Math.hypot(dx, dy) || 1;
      const room = (Math.min(eye.w, eye.h) / 2 - eye.pupil) * OWL_LOOK.reach;
      const ps = (eye.pupil * 2) / pupil.w;
      put('pupil', { x: c.x + (dx / d) * room, y: c.y + (dy / d) * room }, 0, pupil.pivots.middle, { scaleX: ps, scaleY: ps });
    }
  }
  return list;
}
