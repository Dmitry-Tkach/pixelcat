// Each world's moving traps (systems/adventure/AdventureTraps.js moves them). A level lists its
// traps beside its map, with mapBuilder's trap(kind, col, row, options), like its moving logs:
//   mace      a spiked ball swinging on a chain, from a gallows standing at (col, row), or, with
//             { hanging: true }, from the underside of the island above (col, row). Options:
//             facing (-1: the gallows' beam points left), chain (its length, px), periodMs, swingDeg,
//             phaseMs (where in its swing it starts: maces side by side with one period and a small
//             lag between them swing as a wave, and never touch)
//   crusher   a stone block waiting in the air at (col, row); its eyes glow, it slams down to the
//             ground below and lifts slowly back. It's solid: he can stand on it and ride it, and
//             it hurts only by falling on him. phaseMs: where in its wait it starts (under waitMs),
//             so crushers side by side don't slam together
//   idol      a stone head standing at (col, row) that shoots darts across the path; { facing: -1 }
//             to shoot left. Its stone is solid: he can stand on its head, above its darts.
//             everyMs: its own beat (ms). beatOf: { col, row }, the hovering bird (by its cell) whose
//             loop it keeps, reading the bird's own clock, so the two never drift apart: it shoots
//             as the bird's loop begins, its darts reaching the bird about when it's high (the two
//             dangers take turns, never meet by chance). beatPhaseMs: shifts its shots this far
//             later in the bird's loop, to tune where they meet (0 by default)
//   mushroom  a bouncy mushroom standing at (col, row): landing on it throws the cat up high
//   flower    an angry flower standing at (col, row). Closed, it's a red-orange bud, breathing, safe
//             to land on (from above, like an island). Now and then it shakes (the warning), opens
//             into a huge mouth and bites anything touching its head, the cat or an enemy, then
//             closes again. It turns to face the cat as it opens. phaseMs: where in its time it
//             starts (flowers side by side with a small lag between them open one after another)
//   angryMushroom  an angry mushroom standing at (col, row). Calm, it peeks from
//             the grass, and landing on its cap bounces the cat up high. Now and then it shakes and
//             grins (the warning, still bouncy), opens into a huge mouth and chomps, biting anything
//             touching it, then goes back down. phaseMs, as for the flower
//   guardian  a giant stone statue standing on a stone platform, solid (his body fills it, so there's
//             no way over him), his feet at row + 1,
//             his middle on column col's left edge. He wakes as he comes into view, and swings a
//             spiked mace on a chain in each hand down onto the path below, in turn: each arm
//             winds up outward and strikes back down. Under his platform, between the maces, is safe.
//             Options: chain (px, from his fist to the ball)
// A trap that stands is on the ground or island under its cell, like an enemy.
//
// The pictures are cut from the owner's sheet (images/levels/forest/obstacles.png) by
// tools/adventure-traps-art.mjs, at the heights below (px, as shown). Places inside a picture are
// fractions of its width and height, from its top left.
export const TRAP_KINDS = ['mace', 'crusher', 'idol', 'mushroom', 'guardian', 'flower', 'angryMushroom'];
// The biting traps: they share their rules (systems/adventure/biterLogic.js).
export const BITER_KINDS = ['flower', 'angryMushroom'];

export const TRAPS = {
  wood: {
    mace: {
      gallows: 'trap-gallows', link: 'trap-chain', ball: 'trap-mace',
      gallowsHeight: 300, ballHeight: 84, depth: 1.8,
      hook: { x: 0.857, y: 0.354 }, // where the chain hangs from the gallows' beam (the ring)
      gallowsAspect: 0.861, // the gallows picture's width over its height
      chain: 41, // px from the hook to the ball's ring: on the gallows, a slide passes under the spikes, a standing cat doesn't
      ballMiddle: 0.56, // where the ball's middle is, down its picture (its ring is on top)
      swingDeg: 65, // how far it swings each way from straight down
      periodMs: 2600, // one swing there and back
      hitShare: 0.36, // the spiky ball hurts within this share of its height of its middle
      hangingSink: 6, // px a hanging chain starts inside the island above, so it looks fixed to it
      // How it shows its weight: a shadow on the ground under the ball, darker as it comes lower;
      // fading copies of the ball behind it when it's fast; a whoosh as it swings through the bottom
      // and a creak at each end, louder the nearer it is (heardWithin px).
      shadow: { width: 70, alpha: { low: 0.4, high: 0.08 }, fadeOver: 260, depth: 2.05 },
      trail: { ghosts: 3, alpha: 0.28, minSpeed: 0.0016 }, // minSpeed: radians a ms
      sounds: { whoosh: 'maceWhoosh', creak: 'maceCreak', heardWithin: 900 },
      // A level can stand crates under a mace ({ crate: true }): the first swing that hits them while
      // the player can see them smashes them to pieces, so he learns what the mace does. A stack of
      // `stack`, so the ball, which swings over a slide, goes through the top one.
      crate: { picture: 'box', stack: 2, pieces: 10, smashReach: 0.5 }, // smashReach: the ball's spikes, as a share of its height
    },
    crusher: {
      calm: 'trap-crusher', angry: 'trap-crusher-angry', height: 120, depth: 3.5,
      waitMs: 1500, // at the top, calm
      warnMs: 550, // its eyes glow before it falls
      fallSpeed: 1500, // px a second, once it's dropping (it speeds up to this)
      fallAccel: 6000,
      downMs: 450, // resting on the ground after the slam
      riseSpeed: 160, // px a second, lifting slowly back
      hitInset: 10, // px off each side of the picture that don't hurt or block (its soft moss edges)
      shakeIfWithin: 700, // px from the camera's middle: the slam shakes the screen
    },
    idol: {
      calm: 'trap-idol', angry: 'trap-idol-angry', dart: 'trap-dart',
      // depth: behind the ground's tiles (2), its foot in them; in front of the Grand Dam (1.98: the
      // owner saw the one on its ledge hidden behind it) and a pool's back water (1.95).
      height: 150, dartWidth: 56, sink: 4, depth: 1.99,
      mouth: { x: 0.9, y: 0.44 }, // where its darts come out (facing right)
      body: { left: 0.22, right: 0.82, top: 0.08 }, // its solid stone (facing right), as fractions of its picture
      everyMs: 2600, // one dart this often
      warnMs: 500, // its eye glows before it shoots
      dartSpeed: 560, // px a second
      dartRange: 640, // px it flies before it falls away, if it hits nothing
      // Falling away, spent (systems/adventure/dartFlight.js), as a real arrow does: on forward, ever
      // slower (`keep`: the share of its speed it keeps each second), dropping under `gravity`
      // (px a second, each second), its nose turning down with its path; it fades out over `fadeMs`.
      // Spent, it no longer hurts: where an idol's darts stop was part of each level's design.
      dartFall: { gravity: 2200, keep: 0.35, fadeMs: 550 },
      dartHit: { w: 40, h: 12 },
      wakeWithin: 1200, // px from the camera's middle: further off, it doesn't shoot
    },
    mushroom: {
      calm: 'trap-mushroom', squashed: 'trap-mushroom-squashed', height: 96, sink: 6, depth: 3.5,
      bounce: -1700, // the cat's speed up off it (a normal jump is -1104): about 8.5 tiles high
      capTop: 0.9, // where he lands on it: this share of its height above its foot
      capShare: 0.8, // the share of its width he can land on
      squashMs: 140, // how long it stays squashed
    },
    // The biting traps, the angry flower and the angry mushroom (systems/adventure/biterLogic.js,
    // AdventureBiters.js): each is the owner's sheet (`art.sheet`), cut by
    // tools/adventure-biters-art.mjs into `frames`, all on one canvas (`size`, px as shown), its feet
    // at the bottom middle; `tops`: each frame's top, px above its feet (both printed by the tool).
    // Its time goes round: calm, the warning, open (biting) and closing. `order`: the frames shown in
    // each (0-based): calm's go round every `calmFrameMs`, open's every `chompMs`, the warning's and
    // closing's spread over their time. It turns to face the cat as the warning starts. `shakePx`:
    // how far it shakes in the warning, each way (0: its drawing shakes already).
    // Where it bites (facing right): a box from the frame's top down to `biteBottom` px above its
    // feet, across from `biteBack` to `biteFront` of the canvas's width from its left.
    flower: {
      art: { sheet: 'images/sprites/angry-flower/angry-flower-sprite.png' },
      frames: ['trap-flower-1', 'trap-flower-2', 'trap-flower-3', 'trap-flower-4', 'trap-flower-5', 'trap-flower-6', 'trap-flower-7', 'trap-flower-8'],
      budHeight: 128, // the closed bud's first frame, as tall as this (Pix is about 120)
      size: { w: 128, h: 153 }, tops: [128, 135, 142, 136, 132, 143, 152, 134],
      sink: 6, depth: 3.5, // px its stones sit into the ground
      // Closed (the bud breathing), the warning (about to open), open (biting) and closing.
      closedMs: 2600, warnMs: 650, openMs: 1300, closingMs: 200,
      order: { calm: [0, 1, 2, 3], warn: [4], open: [5, 6, 7, 6], closing: [4] },
      calmFrameMs: 260, chompMs: 110,
      shakePx: 3,
      // Closed and in the warning, he can land on the bud and ride it (`stand`): this share of the
      // canvas's width, round the middle, at the frame's top less `standDip` px (the bud is round).
      stand: { share: 0.5, dip: 8 },
      biteBottom: 60, biteBack: 0.1, biteFront: 0.98,
      blendMs: 90, lunge: { share: 0.06, ms: 200 }, // smoothing, as the angry mushroom's
    },
    // The angry mushroom: calm, it hides in the grass, breathing, and landing on its cap bounces
    // the cat up high, like the bounce mushroom (`bounce`). The warning: it rises, shakes and grins
    // (it still bounces). Open, it chews, and bites anything touching it, landing on it too; then it
    // goes back down. Its frames are lined up by its body (`alignBy`), as its grass is drawn
    // differently in each.
    angryMushroom: {
      art: { sheet: 'images/sprites/mushroom/angry-mushroom-v2.png', alignBy: 'body' }, // red, as the owner drew it
      frames: ['trap-angry-mushroom-1', 'trap-angry-mushroom-2', 'trap-angry-mushroom-3', 'trap-angry-mushroom-4',
        'trap-angry-mushroom-5', 'trap-angry-mushroom-6', 'trap-angry-mushroom-7', 'trap-angry-mushroom-8'],
      budHeight: 96, // its first frame (hiding in the grass), as tall as this: the bounce mushroom's height
      size: { w: 139, h: 123 }, tops: [96, 103, 112, 114, 120, 122, 120, 104],
      sink: 6, depth: 3.5,
      closedMs: 2400, warnMs: 900, openMs: 1200, closingMs: 300,
      order: { calm: [0], warn: [1, 2, 3], open: [4, 5, 6, 5], closing: [7] },
      calmFrameMs: 600, chompMs: 150,
      shakePx: 0,
      // Landing on its cap while it's calm or warning throws him up. The cap is a dome, as drawn:
      // its top `dip` px under the frame's top in the middle, falling `drop` px to its rim, `half`
      // px each side (measured from the pictures by tools/adventure-biters-art.mjs). He bounces
      // wherever his body comes down on it, by at least `overlap` px (a toe on the rim doesn't).
      // `bounce`: his speed up off it (the bounce mushroom's). It squashes a moment as he lands
      // (`squash`: its height's share).
      cap: { half: 58, drop: 48, dip: 6, overlap: 12 },
      bounce: -1700, squash: { scaleY: 0.82, ms: 160 },
      biteBottom: 20, biteBack: 0.08, biteFront: 0.95,
      // Smoothing: each new frame fades in over the last for `blendMs`; calm, it breathes (taller by
      // up to `breathe.share` of its height, and back, every `breathe.ms`); opening, it lunges (taller
      // by `lunge.share`, settling over `lunge.ms`).
      blendMs: 90, breathe: { share: 0.03, ms: 1600 }, lunge: { share: 0.1, ms: 220 },
    },
    guardian: {
      body: 'guardian-body', awake: 'guardian-awake', arms: ['guardian-arm-left', 'guardian-arm-right'],
      ball: 'guardian-ball', link: 'guardian-chain',
      height: 420, depth: 1.8, sink: 4,
      // His pictures' sizes as shown (px), printed by tools/adventure-guardian-art.mjs.
      bodySize: { w: 334, h: 420 }, armSize: { w: 156, h: 359 },
      // Where each arm joins his body (its socket, as fractions of the body picture), and, on each
      // arm's own picture, its shoulder (where it turns) and the end of the chain in its fist. Left
      // arm first.
      sockets: [{ x: 0.113, y: 0.395 }, { x: 0.885, y: 0.395 }],
      armJoints: [
        { shoulder: { x: 0.81, y: 0.128 }, chainEnd: { x: 0.439, y: 1 } },
        { shoulder: { x: 0.19, y: 0.128 }, chainEnd: { x: 0.558, y: 1 } },
      ],
      ballHeight: 110, ballMiddle: 0.56, hitShare: 0.36,
      chain: 73, // px from his fist to the ball's ring, for a platform five cells over the path
      swingDeg: 56, // how far each arm winds up, outward from hanging straight down
      periodMs: 3600, // one swing of an arm; the other is half a swing behind
      // Each swing's parts, as shares of periodMs: resting low (a slide passes under), rising
      // outward (the warning), holding up there, and the strike back down, fast.
      swing: { rest: 0.32, rise: 0.36, hold: 0.14, strike: 0.18 },
      platformCells: 4, // stone blocks under his feet: col - 2 to col + 1
      solid: { width: 0.86, top: 0.04 }, // his solid stone: this share of his body's width, from this far down
      wakeInset: 120, // px inside the camera's view: once he's this far in view, he wakes
      wakeMs: 600, // his eyes and runes lighting up
      // His sounds: his roar as he wakes, his laugh when he hits the cat (not again within laughMs), his
      // music from when he wakes (recordings.js) to the level's end, and his maces'.
      sounds: { roar: 'stoneRoar', laugh: 'stoneLaugh', laughMs: 4000, music: 'stone-guardian', whoosh: 'maceWhoosh', creak: 'maceCreak', heardWithin: 1100 },
      // Fire from his mouth, poured straight down onto the path under him, so the middle isn't safe for
      // long. His mouth glows, and the path glows where it will land (warnMs), then it pours (pourMs).
      // It comes every everyMs, startMs into each, on his arms' clock, timed so that one arm rests low
      // (a slide gets out under it) and the other is up and away. Not before firstAfterMs.
      fire: {
        mouth: { x: 0.5, y: 0.29 }, width: 110,
        everyMs: 3600, startMs: 1850, warnMs: 750, pourMs: 1050, firstAfterMs: 3600,
        colours: [0xfff0a0, 0xffb02a, 0xff5a1a],
      },
    },
  },
};
// The Autumn Forest's traps are the Wood world's: the same crushers and mushrooms. Its mace is the
// owner's spiked ball (data/adventure/autumnArt.js), with no ring on top: its middle is its middle.
TRAPS.autumn = { ...TRAPS.wood, mace: { ...TRAPS.wood.mace, ballMiddle: 0.5 } };
// The Crystal Cavern: the Wood world's, until it has its own.
TRAPS.caves = TRAPS.wood;
