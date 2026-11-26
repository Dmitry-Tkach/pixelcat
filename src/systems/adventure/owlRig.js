// The Storm Owl as a cut-out puppet (the owner's boss, images/levels/autumn/boss-design/owl): one drawing
// of each of its parts (tools/cut-storm-owl.mjs cuts them and measures their joints), moved every
// screen frame. It's round and has no limbs that bend, so its parts join with no cut showing: its
// wings turn at the shoulder behind its body, its head sits on its body, its talons hang under it,
// its face (eyes, brows, beak) is put on its head and changes with its mood.
// Plain code, no Phaser: owlPose works out where every part goes at a moment of a move; the game and
// the preview page (src/pages/owlPreview.js) draw them.
//
// Its moves: fly (the chase: flapping, bobbing). More to come from the owner's fight design
// (storm_owl_boss_combat_system.pdf): the dive, the wing gust, the ground slam, the talon grab...

// Where the parts sit, against its body (shares of the body's width and height, from its middle;
// x forwards, the way it faces, y down), and how big each is against its picture.
// - head: where its neck sits; crest: the curl on its head, from the head's top middle.
// - shoulders: where each wing turns (back: the far wing, drawn on the sheet's left; front: the near).
// - tail: its top, under the body; talons: each foot's top (back, front).
// - face: the eyes in the head's two sockets (tools/cut-storm-owl.mjs finds them in its dark mask),
//   each eyeSize of the bigger socket's height across (big, filling them: the owner's wish); the brow over them (browUp: a share of a
//   socket's height over their middle); the beak under the eyes, below the front one (the owl is
//   turned to the right, as the owner's whole owl on the parts sheet): beak.front of the way from the
//   face's middle to the front eye; its top tucked under the eyes, beak.tuck of an eye's radius up
//   from their bottom; beak.size: its size against an eye's.
export const OWL_RIG = {
  head: { x: 0.04, y: -0.3 }, crest: { x: 0.03, y: 0.24 },
  shoulders: { back: { x: -0.32, y: -0.18 }, front: { x: 0.3, y: -0.18 } },
  tail: { x: -0.05, y: 0.4 },
  talons: { back: { x: -0.12, y: 0.45 }, front: { x: 0.14, y: 0.46 } },
  face: { eyeSize: 1.1, browUp: 0.48, browSize: 1.1, beak: { front: 0.5, tuck: 0.4, size: 0.68 } },
  shade: { back: 0.82 }, // the far wing and talon, a little darker
};

// Its faces: which eyes, brow and beak (the cut's names). A face that looks (pupil: its pupils' size,
// a share of an eye's width) has plain white eyes with the cut's own pupil on them, turned towards
// what it looks at (the cat): the owner's wish. browUp: its brow lower over the eyes (angrier), or
// higher, than the rig's.
export const OWL_FACES = {
  angry: { eyes: 'blank', pupil: 0.42, brow: 'brow-1', browUp: 0.36, beak: 'beak-shut' },
  shout: { eyes: 'blank', pupil: 0.36, brow: 'brow-1', browUp: 0.38, beak: 'beak-wide' },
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
// - wings: { back, front }: each wing's picture (big, mid, small), its angle up (degrees: positive
//   lifts its tip), and how much it's squashed along its feathers' depth (foreshortening, 1 none);
// - bob: px up (negative) or down; tilt: the whole owl tipped forward (degrees); head: the head's own
//   tilt; tail: the tail's swing; talons: their swing (degrees); face: a name in OWL_FACES.
export const OWL_MOVES = {
  fly: {
    loop: 0.56,
    pose: (t) => {
      const loop = 0.56;
      // The downstroke is quicker than the upstroke, as a bird's: its wings' angle eased that way.
      const k = (t % loop) / loop;
      const down = k < 0.42; // the first 42% of the loop: the beat down
      const s = down ? k / 0.42 : (k - 0.42) / 0.58;
      const ease = (x) => x * x * (3 - 2 * x);
      const angle = down ? 40 - 85 * ease(s) : -45 + 85 * ease(s); // up 40, down -45
      const squash = 1 - 0.18 * Math.max(0, -angle) / 45; // the wing seen more edge-on as it beats down
      // It rises on the downstroke and sinks on the way up.
      const bob = down ? 6 - 12 * ease(s) : -6 + 12 * ease(s);
      return {
        wings: { back: { picture: 'big', angle, squash }, front: { picture: 'big', angle, squash } },
        bob, tilt: 6, head: -bob * 0.25 - 2, tail: wave(t, loop, 0.3) * 4, talons: wave(t, loop, 0.15) * 5,
        // A blink now and then.
        face: (t % 3.2) > 3.05 ? 'blink' : 'angry',
      };
    },
  },
};

// Where every part goes for a pose: a list, back to front, of { key, x, y, rotation, scaleX, scaleY,
// pivot, shade } (px from its body's middle, radians; draw the picture turned by rotation about its
// pivot, which is put on (x, y)). parts: owl.json's parts. lookAt: where what it looks at (the cat)
// is, in the same px from its body's middle (the game divides by the owl's size), or none.
export function owlPose(parts, pose, rig = OWL_RIG, lookAt = null) {
  const body = parts.body;
  const bw = body.w, bh = body.h;
  const tilt = rad(pose.tilt ?? 0);
  // A place on the body (shares), turned with its tilt, raised by its bob.
  const at = ({ x, y }) => { const v = turn(x * bw, y * bh, tilt); return { x: v.x, y: v.y + (pose.bob ?? 0) }; };
  const list = [];
  const put = (key, place, rotation, pivot, more = {}) => list.push({ key, x: place.x, y: place.y, rotation, scaleX: 1, scaleY: 1, pivot, shade: 1, ...more });
  const wing = (side) => {
    const w = pose.wings[side];
    const key = `wing-${w.picture}-${side === 'back' ? 'left' : 'right'}`;
    // The far wing (drawn reaching left) lifts its tip by turning clockwise; the near one, the other way.
    const angle = side === 'back' ? rad(w.angle) : -rad(w.angle);
    put(key, at(rig.shoulders[side]), tilt + angle, parts[key].pivots.shoulder, { scaleY: w.squash ?? 1, shade: side === 'back' ? rig.shade.back : 1 });
  };
  wing('back');
  wing('front');
  put('tail', at(rig.tail), tilt + rad(pose.tail ?? 0), parts.tail.pivots.top);
  put('talons-1', at(rig.talons.back), tilt + rad(pose.talons ?? 0), parts['talons-1'].pivots.top, { shade: rig.shade.back });
  put('talons-1', at(rig.talons.front), tilt + rad(-(pose.talons ?? 0)), parts['talons-1'].pivots.top);
  put('body', at({ x: 0, y: 0 }), tilt, body.pivots.middle);
  // The head on its neck, its face on it.
  const head = parts.head;
  const neck = at(rig.head);
  const headTurn = tilt + rad(pose.head ?? 0);
  put('head', neck, headTurn, head.pivots.neck);
  const onHead = (px, py) => { const v = turn(px - head.pivots.neck.x, py - head.pivots.neck.y, headTurn); return { x: neck.x + v.x, y: neck.y + v.y }; };
  const crest = parts.crest;
  put('crest', onHead(head.w / 2 + rig.crest.x * head.w, rig.crest.y * head.h), headTurn, { x: crest.w / 2, y: crest.h * 0.85 });
  const face = OWL_FACES[pose.face ?? 'angry'];
  const f = rig.face, { eyeBack, eyeFront, face: mid } = head.pivots;
  const socket = Math.max(eyeBack.h, eyeFront.h);
  for (const [side, place] of [['back', eyeBack], ['front', eyeFront]]) {
    const key = `eye-${face.eyes}-${side}`;
    const size = (f.eyeSize * socket) / parts[key].w;
    const eye = onHead(place.x, place.y);
    put(key, eye, headTurn, parts[key].pivots.middle, { scaleX: size, scaleY: size });
    if (!face.pupil) continue;
    // Its pupil, turned towards what it looks at, as far as the eye lets it.
    const eyeR = (parts[key].w * size) / 2, pupilR = eyeR * face.pupil;
    const dx = lookAt ? lookAt.x - eye.x : OWL_LOOK.lookAhead.x, dy = lookAt ? lookAt.y - eye.y : OWL_LOOK.lookAhead.y;
    const d = Math.hypot(dx, dy) || 1;
    const room = (eyeR - pupilR) * OWL_LOOK.reach;
    const pupil = parts.pupil, ps = (pupilR * 2) / pupil.w;
    put('pupil', { x: eye.x + (dx / d) * room, y: eye.y + (dy / d) * room }, 0, pupil.pivots.middle, { scaleX: ps, scaleY: ps });
  }
  const brow = parts[face.brow], browSize = (f.browSize * (eyeFront.x - eyeBack.x + socket)) / brow.w;
  put(face.brow, onHead(mid.x, mid.y - (face.browUp ?? f.browUp) * socket), headTurn, brow.pivots.middle, { scaleX: browSize, scaleY: browSize });
  // The beak, as big against the eyes as on the owner's owl, its top just under them.
  const beak = parts[face.beak];
  const eyeR = (f.eyeSize * socket) / 2;
  const bs = (f.beak.size * eyeR * 2) / beak.w;
  const beakTop = mid.y + eyeR * (1 - f.beak.tuck);
  put(face.beak, onHead(mid.x + f.beak.front * (eyeFront.x - mid.x), beakTop), headTurn, { x: beak.w / 2, y: 0 }, { scaleX: bs, scaleY: bs });
  return list;
}
