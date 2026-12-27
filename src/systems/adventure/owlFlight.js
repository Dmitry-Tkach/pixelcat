// The Storm Owl's flight (the owner's choice, after Rayman Legends' flying bosses): how it moves round
// the screen between its attacks, never just hanging still. Six behaviours:
// 1. HOVER: flapping, watching the cat, keeping near a spot ahead of and above him.
// 2. GLIDE: its wings spread and still, sinking slowly and drifting: a calm moment.
// 3. PASS: a fly-by: it speeds off one side of the screen, waits a moment unseen, and comes back from
//    the other side (turned round), so it's never where it was.
// 4. DEPTH: it flies towards the camera, growing, then off into the distance, shrinking (misty), and
//    back to its usual size.
// 5. TURN: whenever it changes direction it flips round at once (the owner's choice, 2026-11-27:
//    never turning through thin, nor its face sliding round), with a squash-and-stretch bounce (wide,
//    then tall, settling) and a few feathers puffing off. Watching the
//    cat, it turns only when he's clearly on its other side, and not twice in quick succession, so it
//    never twitches from side to side.
// 6. PERCH: it lands on a branch (if the place has one), folds its wings, taunts the cat (a laugh), and
//    takes off again: its slow, open moment.
// Plain code, no Phaser: update() says where it is (screen px), how big (depth), which way it faces,
// how far through a turn, and which move its body plays (OWL_MOVES: fly, glide, perch, laugh).
// The game and the preview page (src/pages/owlPreview.js) draw it there.
//
// Its attacks are flying moves too (the owner's ideas), each with a clear wind-up first:
// 7. FEATHERS: it backs off far from the cat, then puffs up and raises its wings wide, glaring (the wind-up), then snaps them forward
//    and fires a fan of sharp feathers at the cat (shots: they fly on their own, straight). They fly
//    through islands and stones and stick in the ground itself (the owner's wish, 2026-11-30).
// 7b. GUNS (the owner's idea): it backs off, then draws its wings like a cowboy's pistols, a big
//    feather in each wing tip twirling, and fires rocket feathers one by one, one wing then the
//    other, each speeding up with a flame and smoke behind it and bursting where it hits the ground;
//    then it blows the smoke off its guns.
// 8. SWOOP: it rises and tucks its wings tight (the wind-up), then dives in a curve down to the cat's
//    height, talons spread, and climbs away on the other side (harmful: touching it hurts).
// 9. RAM: from the side of the screen, at the cat's height, it shakes and shouts (the wind-up), then
//    charges straight across, head first, and off the screen (harmful).
// 9b. STORM (the owner's choice, 2026-11-29): it shouts (the wind-up), shoots up out of the top of the
//    screen, and feathers rain down in waves, straight down, a row across the screen with one gap in
//    it; each wave's gap is somewhere else, so the cat runs from gap to gap. They fall through every
//    island and stone to the ground itself (the owner's wish). Then it comes back.
//
// Its weak moments (the owner's plan: every attack can go wrong, and then the cat can hit it), on a
// pattern the player can learn, as Rayman's bosses do:
// 10. STUCK: a swoop that misses: it overshoots the cat and slams into the ground, and sits there
//     dazed, as after a ram into a rune stone (the owner's wish, 2026-12-27: it used to heave its
//     talons free): its eyes spinning, the halo and stars round its head (open: the cat can hit it),
//     then it shakes it off and flies up.
// 11. DIZZY: a ram into a tree (if there's one in its way): it crashes into the trunk, slides down it
//     dazed, its eyes spinning (open), then shakes it off and flies up.
// 11b. WORN OUT: after its storm it drops out of the sky, exhausted, onto the ground away from the cat,
//     and sits there dizzy (open), then shakes it off and flies up.
// 14. COMMAND (summon(), the owner's idea, 2026-11-29): in a fight it calls its little owls
//     (owletFlight.js): it flies back into the background, high up, shouts its order, and WATCHES them
//     attack the cat from there, laughing now and then, laughing harder when one hits him (cheer) and
//     embarrassed when one is knocked out. With them all out (release), FURIOUS, it comes forward and
//     charges at him itself, and crashes: its ram always goes wrong (a moment to hit it).
// 15. FURY (rally(), the owner's choice, 2026-11-29: its last stand in the last fight): it shakes with
//     rage, glowing, and screams, calling its little owls to fight beside it (an 'order', rally: true);
//     then on it goes with its own attacks, while they attack too.
// 13. DEFEATED (defeat(), its last fight won): shocked, it drops, tumbling onto its back, lies
//     knocked out (dizzy, stars round its head, legs twitching), sits up embarrassed and flaps away
//     weakly into the distance (the owner's choice); then it's gone.
// 12. HURT: hit while it's open (hit()): it turns on the cat, shaking with rage and shouting at him,
//     then flinches, knocked back, losing feathers (the owner's wish and order), and flies on.
// Its weak moments are for its boss fight: in the chase it makes no mistakes (mistakes: false).
//
// Its REACTIONS (the owner's wish): after each attack it shows how it went. The game tells it when an
// attack of its hurts the cat (scored()): then it LAUGHS at him; if he got away, it FUMES (shaking its
// head, teeth gritted, steaming). Its feathers count as soon as one hits (or once they've all landed);
// a swoop when its dive is done; a ram when it's back on the screen. It reacts hovering, facing him.
// In a level's CHASE (chase: true; the owner's wish, after Rayman Legends) it's mostly a threat in the
// background, but a character, never just following (the owner's wish). Between spells TRAILING
// behind the cat, far away (small, misty, behind the level), it puts on an ACT, picked at random (its
// mood favours some):
//   - OVERTAKE: it flies ahead of him (still far), looks back, and drops behind again;
//   - ZOOM: it zooms forwards and back across the background, cackling like crazy;
//   - LOOP: a loop-the-loop, cackling, showing off;
//   - TAUNT: ahead of him, it turns and shouts at him, then cackles;
//   - SPY: it sinks low into the distance, its eyes searching for him, then pops up: "found you!".
// Only where the level lets it (update's `attacks`), and not too often, it CALLS OUT (stops, stares at
// him and shouts), COMES forward (growing to its full size), makes one attack (its feathers or a ram,
// in turn: no swoop from above in a chase, the owner's wish), RESTS a moment (showing how that went), and RETREATS into the background.
// Its MOOD builds: missing again and again enrages it (its attacks quicker and fiercer), and every
// third miss in a row it's EMBARRASSED instead of fuming (looking away, a sheepish blink); a hit calms
// it down.

// Its behaviours' numbers (seconds, px a second, shares of the screen):
// - order: the behaviours it goes through, round and round (a perch is skipped where there's no branch);
// - hover: how long (at least, at most), where (ahead of the cat: a share of the screen's width; how
//   high: a share of its height), how quickly it follows (a share of the way a second), its bob. Its
//   spot further than `travel` px away, it flies there facing the way it goes, at `speed` px a second,
//   till it's within `arrive` px, then turns to the cat (the owner: never sliding backwards to it,
//   facing him); it doesn't attack on the way. Nearer, it creeps to it, at most `creep` px a second,
//   but only forwards: a spot behind it waits, till it's far enough to fly to;
// - glide: how long, how far it sinks (px), how fast it drifts forwards (px a second);
// - pass: how fast it flies (px a second), how high it flies across (shares of the screen's height:
//   start, lowest), how long it waits off-screen;
// - depth: how long, its nearest size (towards the camera) and farthest (into the distance);
// - turn: how long its bounce lasts, how big it is (a share of its size), how many times it wobbles;
//   watching the cat, how far past it he must be before it turns (px), and its rest between turns;
// - (its attacks: see feathers, swoop and ram);
// - perch: how fast it flies to its branch, how long it sits (taunting for tauntS of it), and how it
//   takes off (up, px).
// Its mistakes, on a pattern (each attack's nth time, round and round: true, it goes wrong):
// - a swoop's miss: it slams down where the cat stood as it dived (aimed then, the owner's rule: so he
//   can dodge it); how long its dive to
//   the ground takes, where its talons' tips are under its middle (px, at its size in the game), how
//   long it sits dazed there (stuckS), and how long it takes to shake it off (shakeS);
// - a ram's crash: how far its middle stops from the trunk (px), or from a stone's face (stoneGap),
//   how far it slides down it, how long it's dizzy, and how long it takes to shake it off.
const STUCK_SWOOP = { stuck: [true, false], missS: 1.3, feet: 95, stuckS: 2.6, shakeS: 0.6 };
const DIZZY_RAM = { crash: [true, false], reach: 80, stoneGap: 70, slide: 70, dizzyS: 2.8, shakeS: 0.6 };

export const FLIGHT = {
  order: ['hover', 'feathers', 'glide', 'hover', 'guns', 'hover', 'swoop', 'hover', 'pass', 'hover', 'ram', 'hover', 'depth', 'perch'],
  // Its attacks: the wind-up (windS), then the attack. feathers: how many in the fan, how wide it is
  // (degrees), how fast they fly (px a second), how long they last; swoop: how high it rises first
  // (px), how long its dive takes, how far past the cat it goes (a share of the screen); before it, it
  // backs off from the cat (the owner's wish, 2026-11-29: diving from near him, there was no time to
  // dodge; then more distance still): away, how far (a share of the screen's width; at most to the
  // screen's edge, where it dives from if there's no more room), high (a share of its height), on its own side
  // of him if there's room there, taking at most backS seconds. It flies there as it flies (the owner:
  // not settling into a spot, adjusting itself): picking up to flySpeed (px a second) in accelS
  // seconds, climbing as it goes, and it attacks the moment it's far and high enough (within `upTo`
  // px of its height); already there, it attacks at once; ram: where it
  // waits (a share of the screen in from its side), how fast it charges. The feathers are big and slow
  // (the owner's wish), so the cat can see them coming and dodge between them; size: their size, a
  // share of their drawn size (never bigger than drawn). Before it shoots it backs off far from the cat
  // (the owner's wish: room to dodge): away, how far (a share of the screen), high (a share of its
  // height), taking at most backS seconds; ahead of him never past `edge` (a share of the view's width:
  // nearer him then, still in front of him and on the screen). Where they hit the ground they stick in it (tipReach: px from
  // a feather's middle to its tip; sink: how deep its tip goes), stay stuckS seconds and fade; off the
  // screen (by offscreen px) they're gone.
  feathers: { windS: 0.7, count: 5, fan: 70, speed: 360, lifeS: 3.8, size: 0.8, throwS: 0.35, tipReach: 55, sink: 12, stuckS: 1.4, fadeS: 0.4, offscreen: 120, away: 0.55, high: 0.2, backS: 1.2, edge: 0.9, pictures: ['feather-1', 'feather-2', 'feather-3', 'feather-4'],
    // Which way each feather's tip points as drawn (degrees, 0 to the right, up negative), so it flies
    // tip first, its quill trailing.
    tips: { 'feather-1': -55, 'feather-2': -55, 'feather-3': -45, 'feather-4': -20 } },
  swoop: { away: 0.58, high: 0.2, backS: 2, flySpeed: 560, accelS: 0.3, upTo: 70, windS: 0.6, rise: 90, diveS: 1.5, past: 0.35, catHeight: 0.62, ...STUCK_SWOOP },
  ram: { windS: 0.8, from: 0.08, speed: 820, getS: 0.9, catHeight: 0.66, ...DIZZY_RAM },
  // Its feather storm: its shout first (windS seconds, where it is), then up out of the view (rise: px a
  // second); a moment later (waitS), `waves` waves of feathers, one every everyS seconds. A wave is a
  // row of feathers across the view, `spacing` px apart (none nearer its edges than `edge` px), all
  // falling straight down at `speed` px a second from `from` px (their middles: above the view's top);
  // the `gap` feathers nearest the wave's gap are left out, for the cat to stand in. The gaps are at
  // these shares of the view's width, in turn, so he runs from one to the next. Each feather falls at
  // its own speed (the owner's wish: not all in a line), up to `vary` of `speed` slower or faster; the
  // faster start higher above the view, so a wave still lands all at once (within landS seconds),
  // keeping his time to run between gaps. He must stay in a gap
  // till its wave lands, so everyS is his time to run to the next (each wave shows before the last one
  // lands, so he sees where to go first); enraged, they fall faster, never closer. afterS after its last
  // wave it comes back: worn out (a mistake, the pattern `dizzy` says when) it drops (gravity, px a
  // second each second) onto the ground at `land` of the view's width from its far side from him, and
  // sits dizzy (dizzyS), then shakes it off (shakeS); otherwise it flies back in to hover.
  storm: { windS: 1, rise: 1100, waitS: 0.5, waves: 4, everyS: 1.9, spacing: 105, edge: 40, gap: 2, gaps: [0.5, 0.25, 0.62, 0.35], speed: 300, from: -70, vary: 0.25, landS: 0.12,
    afterS: 1.4, gravity: 1400, land: 0.28, dizzyS: 3, shakeS: 0.6, dizzy: [true] },
  // Its chase (chase: true): its size far away (its depth), how far behind the cat it trails (a share of
  // the view's width) and how high (a share of its height), how quickly it follows; how long it trails
  // (seconds, at least and at most), how often it then overtakes him, how far ahead (a share) and for
  // how long; how long it takes to come forward and to retreat; how long it rests after an attack; the
  // seconds between its attacks (where they're allowed), and its attacks in turn. Under nearAt (its
  // depth) it's behind the level.
  chase: {
    far: 0.6, behind: 0.3, height: 0.24, follow: 1.4,
    trailS: [2, 4], ahead: 0.32, overtakeS: 2.6,
    comeS: 0.9, restS: 1.4, attackEveryS: [5, 8], attacks: ['feathers', 'guns', 'ram'], nearAt: 0.85, // no swoop from above in a chase (the owner's wish): its fight's
    // Its acts, by weight, and after a hit or a miss which it favours (times as likely).
    acts: { overtake: 1, zoom: 1, loop: 1, taunt: 1, spy: 1 },
    moods: { laugh: { zoom: 2.5, loop: 2.5 }, fume: { taunt: 2.5 }, embarrassed: { spy: 3 } },
    // Zoom: how fast (px a second), how far ahead and behind it goes (shares of the view), how many
    // times across. Loop: its size (px across, far away) and how long. Taunt: its shout, then its
    // cackle (seconds). Spy: how far down it sinks (a share of the view's height) and how far away (its
    // depth), how long it takes, searches, and pops up. Call out: how long it shouts before it comes.
    zoom: { speed: 950, ahead: 0.42, behind: 0.34, passes: 3 },
    loop: { size: 170, s: 1.5 },
    taunt: { shoutS: 1.6, cackleS: 1.4 },
    spy: { low: 0.4, depth: 0.42, sinkS: 0.8, searchS: 2.2, popS: 0.8 },
    calloutS: 1.2,
  },
  // Its reactions: how long it laughs, fumes and is embarrassed (seconds: its moves' lengths, OWL_MOVES
  // laugh, fume and embarrassed).
  react: { laugh: 2.3, fume: 1.8, embarrassed: 2.2 },
  // Its mood (the owner's choice): after rageAfter misses in a row it's enraged till it next hits the
  // cat: its wind-ups this much shorter, its dives and rams this much faster, more feathers in a wider
  // fan (still with gaps to dodge through); every embarrassEvery misses in a row it's embarrassed.
  mood: { rageAfter: 2, embarrassEvery: 3, rage: { windup: 0.7, speed: 1.2, feathers: 7, fan: 92 } },
  // Its guns (the owner's idea: its wings as a cowboy's pistols, shooting rocket feathers one by one; slow,
  // the owner's wish, exploding on the ground or on the cat):
  // it backs off (as for its feathers), draws (drawS seconds), fires `count` shots, one wing then the
  // other, every `everyS` seconds, then blows the smoke off (blowS). Its rockets: launched at `launch`
  // px a second, speeding up (`accel`) to `top`; drawn at `scale` of the owl's size (bigger than its
  // thrown feathers); their tip `reach` px from their middle; launched from `barrel` px out from its
  // middle towards the cat; gone after lifeS. A gun in each wing, both aimed forwards at the cat (the
  // owner's wish): the far wing's from `backBarrel` px out (its shoulder further back), `backLower` px
  // lower. Its rockets fly straight (the owner's wish: so the cat can dodge them): it aims at where he
  // was as it drew, each shot turned by the next of `pattern` (degrees: below 0 over him, above 0
  // short of him), its guns pointing that way first so he can read where it'll go. If he gets to its
  // other side as it fires, it turns and aims again, following him for reaimS, then fires at where he
  // was then.
  guns: { drawS: 0.7, count: 6, everyS: 0.75, blowS: 0.9, reaimS: 0.4, launch: 150, accel: 220, top: 340, scale: 1.17, reach: 68, barrel: 190, lifeS: 7, picture: 'feather-3', tip: -46,
    backBarrel: 150, backLower: 24, pattern: [-9, 7, -3, 12, -13, 4] },
  // Commanding its little owls: where it watches from (shares of the view: across, down), how far
  // away (its depth: in the background), how long it takes to get there, its order (seconds: its
  // shout), its laughs now and then (seconds between, at least and at most), and coming back forward
  // when they're out.
  command: { spot: { x: 0.74, y: 0.26 }, depth: 0.62, backS: 1.2, orderS: 1.4, laughS: [4, 7], comeS: 1 },
  // Its fury: how long it rages and screams (seconds), how far it shakes (px), how far it rises (px).
  fury: { s: 1.6, shake: 5, rise: 60 },
  // Hit while open: first its rage (the owner's wish, 2026-11-29): how long it shakes and shouts at
  // the cat, how far it shakes (px); then how long it flinches, how far it's knocked back (px) and up.
  hurt: { s: 0.8, back: 160, up: 120, rageS: 1.2, shake: 4 },
  // Beaten (the owner's choice, 2026-11-29: knocked out and falling): shocked a moment (shockS,
  // jolted up `jolt` px), it goes limp and drops (gravity, px a second each second), tumbling back
  // onto its back (lie: how far it's turned, radians; it gets there at `tumble` of the way a second),
  // lands with a thump (its middle `lieUp` px over the ground, lying), lies knocked out (lieS), sits up,
  // embarrassed (sitS, its middle `feet` over the ground, as stuck), then flaps away weakly (leaveS),
  // away from the cat and up, shrinking into the distance (to `far`), wobbling.
  defeat: { shockS: 0.6, jolt: 40, gravity: 1500, lie: 1.75, tumble: 5, lieUp: 80, lieS: 2.4, sitS: 1.2, leaveS: 3,
    leave: { x: 300, y: -120 }, far: 0.45, wobble: 30 },
  hover: { minS: 2.2, maxS: 3.4, ahead: 0.22, height: 0.3, follow: 1.6, bob: 10, travel: 140, arrive: 20, speed: 480, creep: 60 },
  glide: { s: 2.4, sink: 70, drift: 90 },
  pass: { speed: 620, from: 0.28, low: 0.42, waitS: 0.7 },
  depth: { s: 3.2, near: 1.35, far: 0.55 },
  turn: { s: 0.4, bounce: 0.14, wobbles: 1.5, dead: 140, restS: 1.2 },
  perch: { speed: 420, sitS: 3.2, tauntS: 2.3, takeOff: 120 },
  margin: 260, // px off the screen's edge it goes, unseen, on a pass
  // Room it needs above its middle (px, at its size in the game: its crest, even with its head thrown
  // back laughing) and a little more: it never flies off the top of the view (the owner saw it cut off).
  room: { above: 210, margin: 20 },
};

// Its shout's length (owlRig.js, OWL_MOVES.shout), stretched over its fury's scream.
const OWL_MOVES_SHOUT_S = 1.8;
const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

export class OwlFlight {
  // view: the screen's size ({ w, h }); branch: where its perch is ({ x, y }, screen px), or none.
  // random: picks (tests pass their own).
  // ground: where the ground is (screen px, y), for its feathers to stick in: a number, or a function
  // of x (a level's ground, hills and gaps: none there); none, they fly on.
  // trees: where tree trunks stand (screen px, x), and stones: where stones stand ([{ left, right }],
  // screen px), for its rams to crash into (a stone's side facing it); the level updates them as its
  // camera moves.
  // mistakes: whether its attacks can go wrong (its weak moments): its boss fight, not its chase.
  // chase: a level's chase (see above), not its free flight.
  // A fight can set its own: order (its behaviours, round and round, in place of FLIGHT.order),
  // patterns ({ stuck, crash }: which of its swoops and rams go wrong, in place of FLIGHT's), and
  // enraged (quicker and fiercer from the start).
  constructor({ view, branch = null, random = Math.random, start = null, ground = null, trees = [], stones = [], mistakes = true, chase = false, order = FLIGHT.order, patterns = {}, enraged = false, weak = 1 } = {}) {
    this.weak = weak; // its weak moments' length, a share (a fight's: the last, shorter)
    this.chase = chase;
    this.order = order;
    this.patterns = patterns;
    this.allowed = false; // in a chase: may it attack here (the level says, each update)
    this.attackTurn = 0;
    this.mistakes = mistakes;
    this.attack = null; // the attack it's in: { name, scored }, till it's over
    this.reaction = null; // its feeling about its last attack, to show: 'laugh', 'fume' or 'embarrassed'
    this.misses = 0; // its attacks the cat got away from, in a row
    this.enraged = enraged; // missed too often: its attacks quicker and fiercer
    this.alwaysEnraged = enraged;
    this.ground = ground;
    this.trees = trees;
    this.stones = stones;
    this.arena = null; // a fight place's edges (view px: { left, right }), the level updates it as its camera moves
    this.view = view;
    this.branch = branch;
    this.random = random;
    this.x = start?.x ?? view.w * 0.65;
    this.y = start?.y ?? view.h * FLIGHT.hover.height;
    this.facing = 1; // 1: facing right; -1: left
    this.turning = null; // its bounce after a turn: { s }
    this.sinceTurn = Infinity;
    this.depth = chase ? FLIGHT.chase.far : 1;
    this.untilAttack = chase ? this.between(FLIGHT.chase.attackEveryS) : 0;
    this.step = -1;
    this.time = 0;
    this.shots = []; // its feathers in flight: { key, x, y, vx, vy, age }
    this.times = {}; // how many times it has done each attack (for its pattern of mistakes)
    this.hits = 0; // how many times the cat has hit it
    this.pending = []; // what happened between frames (a hit), told on its next update
    this.next();
  }

  // On to its next behaviour.
  // A time between `[least, most]` seconds.
  between([least, most]) { return least + (most - least) * this.random(); }

  next() {
    // Its fury (rally): before anything else.
    if (this.rallying) {
      this.rallying = false;
      this.attack = null;
      this.furious = true;
      this.state = { name: 'fury', s: 0, from: { x: this.x, y: this.y } };
      this.pending.push({ type: 'fury', x: this.x, y: this.y });
      return;
    }
    // Called to command its little owls (summon): that, before anything else.
    if (this.summoning) {
      this.summoning = false;
      this.attack = null;
      this.state = { name: 'command', phase: 'back', s: 0, from: { x: this.x, y: this.y }, depthFrom: this.depth };
      return;
    }
    if (this.chase) { this.nextInChase(); return; }
    const { order } = this;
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
    this.beginAttack(name);
  }

  // Its next behaviour in a chase: trailing (and now and then overtaking) until it may attack; then
  // forwards, one attack, a rest, and back.
  nextInChase() {
    const C = FLIGHT.chase, was = this.state?.name;
    this.roll = 0;
    let name = 'trail';
    if (was === 'come') name = C.attacks[this.attackTurn++ % C.attacks.length];
    else if (['feathers', 'guns', 'swoop', 'ram'].includes(was)) name = 'rest';
    else if (was === 'rest' || was === 'react') name = 'retreat';
    else if (this.allowed && this.untilAttack <= 0) name = 'come';
    else if (was === 'trail') name = this.pickAct();
    this.state = { name, s: 0, from: { x: this.x, y: this.y }, depthFrom: this.depth };
    if (name === 'come') this.state.phase = 'callout';
    if (name === 'zoom') this.state.pass = 0;
    if (name === 'spy') this.state.phase = 'sink';
    if (name === 'trail') this.state.forS = this.between(C.trailS);
    if (name === 'come') this.untilAttack = this.between(C.attackEveryS);
    this.beginAttack(name);
  }

  // Its next act, at random, its mood after its last attack favouring some.
  pickAct() {
    const C = FLIGHT.chase, favour = C.moods[this.mood] ?? {};
    const weights = Object.entries(C.acts).map(([act, w]) => [act, w * (favour[act] ?? 1)]);
    let pick = this.random() * weights.reduce((sum, [, w]) => sum + w, 0);
    for (const [act, w] of weights) if ((pick -= w) < 0) return act;
    return weights.at(-1)[0];
  }

  // Getting an attack under way (if `name` is one).
  beginAttack(name) {
    if (name === 'feathers' || name === 'swoop' || name === 'guns') this.state.from = { x: this.x, y: this.y };
    if (name === 'ram') this.state.phase = 'get';
    if (name === 'storm') this.state.phase = 'shout';
    if (!['feathers', 'guns', 'swoop', 'ram', 'storm'].includes(name)) return;
    // Does this one go wrong? Its pattern says.
    const times = this.times[name] = (this.times[name] ?? 0) + 1;
    const pattern = name === 'swoop' ? this.patterns.stuck ?? FLIGHT.swoop.stuck : name === 'ram' ? this.patterns.crash ?? FLIGHT.ram.crash
      : name === 'storm' ? this.patterns.dizzy ?? FLIGHT.storm.dizzy : null;
    if (pattern && this.mistakes) this.state.mistake = pattern[(times - 1) % pattern.length];
    this.attack = { name, scored: false };
    this.state.tune = this.tuned(name);
  }

  // What a ram going `dir` (1 right, -1 left) crashes into first: a tree's trunk, or the side of a
  // stone facing it; none if nothing's in its way. { x (where it hits), stop (where its middle stops),
  // into ('tree' or 'stone') }. Only what's far enough ahead counts (it's past anything nearer).
  crashAhead(dir, R) {
    const ahead = [
      ...this.trees.map((x) => ({ x, stop: x - dir * R.reach, into: 'tree' })),
      ...this.stones.map((s) => { const x = dir > 0 ? s.left : s.right; return { x, stop: x - dir * R.stoneGap, into: 'stone' }; }),
    ].filter((c) => (c.stop - this.x) * dir > 0);
    return ahead.sort((a, b) => (a.stop - this.x) * dir - (b.stop - this.x) * dir)[0] ?? null;
  }

  // The way (1 right, -1 left) whose first stone or tree past the cat (at catX, view px) is nearest
  // him, or none if there's none either way.
  nearestCrashWay(catX, R) {
    const was = this.x, best = [1, -1].map((dir) => {
      this.x = catX;
      const crash = this.crashAhead(dir, R);
      return crash ? { dir, far: Math.abs(crash.stop - catX) } : null;
    }).filter(Boolean).sort((a, b) => a.far - b.far)[0];
    this.x = was;
    return best?.dir ?? null;
  }

  // Its bounce after a turn, moved on by dt: wide (its width, as a share) and tall; wide and short
  // first, then tall and thin, settling.
  turnShape(dt) {
    const T = FLIGHT.turn, t = this.turning;
    if (!t) return { wide: 1, tall: 1 };
    const k = clamp01((t.s += dt) / T.s);
    if (k >= 1) this.turning = null;
    const wide = 1 + T.bounce * (1 - k) * (1 - k) * Math.cos(k * Math.PI * 2 * T.wobbles);
    return { wide, tall: 2 - wide };
  }

  // Turns it round (to face `dir`) at once, with its bounce and a puff of feathers.
  face(dir) {
    if (dir === this.facing) return;
    this.facing = dir;
    this.turning = { s: 0 };
    this.sinceTurn = 0;
    this.puff = true;
  }

  // The highest its middle may be (px from the view's top) for all of it to show, at its size now.
  lowestTop() {
    return FLIGHT.room.above * this.depth + FLIGHT.room.margin;
  }

  // Where the ground is under x (screen px), or none.
  // The ground under x (screen px), or only from `below` down (an island over it doesn't count).
  // through: through every island and stone's top (its storm's feathers, the owner's wish: they fall
  // through them all to the ground itself).
  groundAt(x, below, through = false) {
    return typeof this.ground === 'function' ? this.ground(x, below, through) : this.ground;
  }

  // The view moved by (dx, dy) px (a level's camera following the cat): its feathers stay where they
  // are in the world. In a chase it flies along with the view; in a fight (the owner's wish,
  // 2026-11-29: fight places wider than the screen, the camera sliding with him) it's in the world
  // too, and so is every place its moves keep (where it dives from and to, where it's stuck or dizzy,
  // where its ram crashes), so running from it really gets him away.
  pan(dx, dy) {
    for (const f of this.shots) { f.x -= dx; f.y -= dy; }
    const st = this.state;
    if (!this.chase) {
      this.x -= dx; this.y -= dy;
      for (const kept of Object.values(st ?? {})) if (kept && typeof kept === 'object' && Number.isFinite(kept.x) && Number.isFinite(kept.y)) { kept.x -= dx; kept.y -= dy; }
      if (st?.crash) { st.crash.x -= dx; st.crash.stop -= dx; }
      return;
    }
    // Its dive's aim is a place in the world too; and beaten, falling to the ground and lying there,
    // so is it.
    const aim = st?.aim;
    if (aim) { aim.x -= dx; aim.y -= dy; }
    if (this.defeated && st.phase !== 'leave') { this.x -= dx; this.y -= dy; }
  }

  // The game says an attack of its hurt the cat. Its feathers have done their job at once: it laughs
  // as soon as it can. Says whether it was in an attack.
  scored() {
    if (!this.attack) return false;
    this.attack.scored = true;
    if (['feathers', 'guns'].includes(this.attack.name) && this.attack.thrown) this.settle();
    return true;
  }

  // Its attack is over: how did it go? A hit: it laughs, and calms down. Missed: it fumes, and after
  // MOOD.rageAfter misses in a row it's enraged (its attacks quicker and fiercer); every
  // MOOD.embarrassEvery misses in a row it's embarrassed instead. (An attack that went wrong has its
  // own feelings: none here.)
  settle() {
    if (!this.attack) return;
    if (!this.state.mistake) {
      const M = FLIGHT.mood;
      if (this.attack.scored) { this.reaction = 'laugh'; this.misses = 0; this.enraged = this.alwaysEnraged; } else {
        this.misses++;
        this.reaction = this.misses % M.embarrassEvery === 0 ? 'embarrassed' : 'fume';
        this.enraged = this.alwaysEnraged || this.misses >= M.rageAfter;
      }
    }
    this.attack = null;
  }

  // An attack's settings, enraged or not.
  // (A fight's `weak` share shortens its weak moments: stuck, dizzy, worn out.)
  tuned(name) {
    const raw = FLIGHT[name], weak = this.weak;
    const base = weak === 1 ? raw : {
      ...raw,
      ...(name === 'swoop' && { stuckS: raw.stuckS * weak }),
      ...(name === 'ram' && { dizzyS: raw.dizzyS * weak }),
      ...(name === 'storm' && { dizzyS: raw.dizzyS * weak }),
    };
    if (!this.enraged) return base;
    const R = FLIGHT.mood.rage;
    return {
      ...base, windS: base.windS * R.windup,
      ...(name === 'feathers' && { count: R.feathers, fan: R.fan }),
      ...(name === 'swoop' && { diveS: base.diveS / R.speed, missS: base.missS / R.speed }),
      ...(name === 'ram' && { speed: base.speed * R.speed }),
      ...(name === 'storm' && { speed: base.speed * R.speed }),
    };
  }

  // One of its feathers hit the cat: it's gone (the game says which: its place in shots).
  takeShot(index) {
    const [shot] = this.shots.splice(index, 1);
    // A rocket explodes on him (the owner's wish), as it does on the ground.
    if (shot?.kind === 'rocket') {
      const reach = FLIGHT.guns.reach;
      this.pending.push({ type: 'boom', x: shot.x + Math.cos(shot.angle) * reach, y: shot.y + Math.sin(shot.angle) * reach, on: 'cat' });
    }
  }

  // Its guns' aim for shot `n` (radians): at where the cat was as it drew, turned by its pattern (down
  // for its positive degrees, whichever way it faces).
  shotAim(st, n) {
    const G = FLIGHT.guns, target = st.target ?? { x: this.x + this.facing * 400, y: this.y + 200 };
    const at = Math.atan2(target.y - this.y, target.x - this.x);
    return at + this.facing * ((G.pattern[n % G.pattern.length] * Math.PI) / 180);
  }

  // What held its feathers stuck between `left` and `right` (screen px) at height `y` is gone (an
  // island broken under them): they fall again, straight down, onto whatever is below.
  dropStuck(left, right, y) {
    const F = FLIGHT.feathers;
    for (const f of this.shots) {
      if (!f.stuck) continue;
      const tip = { x: f.x + Math.cos(f.angle) * F.tipReach, y: f.y + Math.sin(f.angle) * F.tipReach };
      if (tip.x < left || tip.x > right || Math.abs(tip.y - F.sink - y) > F.sink + 4) continue;
      f.stuck = false; f.vx = 0; f.vy = FLIGHT.storm.speed; f.age = 0;
      f.y = y - F.tipReach - 2; // its tip just over where it stood, so it falls on
    }
  }

  // Wave `n` of its storm: a row of feathers above the view, falling straight down, with its gap. Each
  // at its own speed, starting as high as it must to land with the others: the slowest from `from`,
  // reaching the ground in `fallS`; each lands up to landS sooner.
  // In a fight place wider than the view (`arena`: its edges, view px), the row covers all of it, so he
  // can't get away from it by running off the screen; its gap is still where he can see it.
  rain(n, F) {
    const { w, h } = this.view, gap = F.gaps[n % F.gaps.length] * w, columns = [];
    const left = this.arena ? Math.min(0, this.arena.left) : 0, right = this.arena ? Math.max(w, this.arena.right) : w;
    for (let x = left + F.edge; x <= right - F.edge; x += F.spacing) columns.push(x);
    const row = columns.sort((a, b) => Math.abs(a - gap) - Math.abs(b - gap)).slice(F.gap).sort((a, b) => a - b);
    const P = FLIGHT.feathers.pictures, tip = FLIGHT.feathers.tipReach, slowest = F.speed * (1 - F.vary);
    row.forEach((x, i) => {
      const ground = this.groundAt(x, undefined, true) ?? h, fallS = (ground - (F.from + tip)) / slowest;
      const speed = F.speed * (1 + F.vary * (this.random() * 2 - 1)), landS = fallS - F.landS * this.random();
      const y = Math.min(F.from, ground - tip - speed * landS);
      this.shots.push({ key: P[(i + n) % P.length], x, y, vx: 0, vy: speed, age: 0, lifeS: fallS + FLIGHT.feathers.lifeS, storm: true });
    });
    return { type: 'rain', wave: n, gap, count: row.length };
  }

  // Beaten (its last fight won): its defeat (FLIGHT.defeat) plays out, then it's gone (an event:
  // 'gone'). It's harmless and can't be hit all the while.
  defeat() {
    this.state = { name: 'defeated', phase: 'shock', s: 0, from: { x: this.x, y: this.y } };
    this.attack = null;
    this.roll = 0;
    this.puff = true; // a burst of feathers as it's struck
    this.pending.push({ type: 'defeated', x: this.x, y: this.y });
  }

  get defeated() { return this.state?.name === 'defeated'; }

  // The cat hits it: counted only while it's open (stuck or dizzy). Says whether it counted.
  hit() {
    if (!this.open) return false;
    this.hits++;
    this.state = { name: 'hurt', s: 0, from: { x: this.x, y: this.y } };
    this.pending.push({ type: 'hurt', x: this.x, y: this.y, hits: this.hits });
    return true;
  }

  // It calls its little owls (in a fight): once what it's doing is over, it commands them.
  summon() { this.summoning = true; }

  // Its last stand: once what it's doing is over, its fury, calling them to fight beside it.
  rally() { this.rallying = true; }

  get commanding() { return this.state?.name === 'command'; }

  // Watching its little owls: one hit him (laugh) or was knocked out (embarrassed).
  cheer(mood) {
    const st = this.state;
    if (!this.commanding || st.phase !== 'watch') return;
    st.mood = mood; st.moodS = 0;
    this.pending.push({ type: 'react', mood, x: this.x, y: this.y });
  }

  // Its little owls are all out: furious, it comes forward and charges at him itself.
  release() {
    if (!this.commanding) return;
    this.state = { name: 'command', phase: 'come', s: 0, from: { x: this.x, y: this.y }, depthFrom: this.depth };
  }

  // Turns it to face the cat, but only when he's clearly on its other side and it hasn't just turned.
  faceCat(catX) {
    const T = FLIGHT.turn, dir = catX < this.x ? -1 : 1;
    if (dir !== this.facing && Math.abs(catX - this.x) > T.dead && this.sinceTurn > T.restS) this.face(dir);
  }

  // Moves it on by `seconds`, the cat at (catX, catY) on the screen. Returns where and how it is:
  // { x, y, size, facing (1 right or -1 left), shown (the way it's drawn: its facing), wide and tall
  // (its bounce after a turn: its width and height, 1 still), burst (a few feathers puff off it: the
  // moment it turns), haze (0 clear to 1
  // misty, far away), move (which OWL_MOVES its body plays), moveS (seconds into that move), state,
  // harmful (touching it hurts: it's diving or charging), open (it can be hit: stuck or dizzy),
  // roll (radians: its whole body turned, in its loop-the-loop; rollParts), gunAim (where its guns point,
  // radians, while it draws and fires them; aimGuns),
  // events (what just happened: { type: 'react' (mood: 'laugh' or 'fume'), 'found' (spying, it found
  // him), 'crash' (into: 'ground' or
  // 'tree' or 'stone'), 'free', 'hurt', 'rise' and 'rain' (its storm: up it goes, a wave falls),
  // 'feathers', 'stick' (a feather in the ground, at its tip; storm: one of its storm's), 'land' and 'takeoff' (on its branch) }),
  // shots (its feathers: { key, x, y, angle (the way it flies), rotation (to draw it tip first), stuck,
  // harmful (flying: stuck ones don't hurt), alpha }) }.
  // attacks: in a chase, whether it may attack here (the level's say).
  update(seconds, { catX = this.view.w * 0.3, catY = this.view.h * 0.7, attacks = true } = {}) {
    const dt = Math.min(seconds, 0.1);
    this.time += dt;
    this.allowed = attacks;
    if (this.chase) this.untilAttack -= dt; // counting down everywhere: ready to attack as he reaches a stretch where it may
    this.sinceTurn += dt;
    this.puff = false;
    const events = this.pending;
    this.pending = [];
    let harmful = false, open = false, gunAim = null;
    // Its feathers fly on, straight, until they're old, or stick in the ground (their tip in it) and,
    // a moment later, fade.
    const F = FLIGHT.feathers;
    for (const f of this.shots) {
      f.age += dt;
      if (f.stuck) continue;
      if (f.kind === 'rocket') {
        // A rocket: speeding up, straight on; it bursts where its tip reaches the ground.
        const G = FLIGHT.guns;
        f.speed = Math.min(G.top, f.speed + G.accel * dt);
        f.x += Math.cos(f.angle) * f.speed * dt; f.y += Math.sin(f.angle) * f.speed * dt;
        const tip = { x: f.x + Math.cos(f.angle) * G.reach, y: f.y + Math.sin(f.angle) * G.reach };
        const floor = this.groundAt(tip.x);
        if (floor != null && tip.y >= floor) { f.dead = true; events.push({ type: 'boom', x: tip.x, y: floor }); }
        continue;
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      const a = Math.atan2(f.vy, f.vx), tipY = f.y + Math.sin(a) * F.tipReach;
      const floor = this.groundAt(f.x + Math.cos(a) * F.tipReach, undefined, true); // through islands and stones, to the ground (the owner's wish)
      if (floor != null && tipY >= floor + F.sink) {
        f.stuck = true; f.angle = a; f.age = 0;
        events.push({ type: 'stick', x: f.x + Math.cos(a) * F.tipReach, y: floor, storm: Boolean(f.storm) });
      }
    }
    // Gone once they're old, or off the screen.
    // (Above the view and falling, a storm's feather is on its way in.)
    const off = (f) => f.x < -F.offscreen || f.x > this.view.w + F.offscreen || (f.y < -F.offscreen && !(f.vy > 0 && f.vx === 0)) || f.y > this.view.h + F.offscreen;
    this.shots = this.shots.filter((f) => !f.dead && (f.stuck ? f.age < F.stuckS + F.fadeS : f.age < (f.lifeS ?? (f.kind === 'rocket' ? FLIGHT.guns.lifeS : F.lifeS)) && !off(f)));
    // Its feathers all landed or gone, none of them hurting the cat: it fumes.
    if (['feathers', 'guns'].includes(this.attack?.name) && this.attack.thrown && !this.attack.loading && !this.shots.some((f) => !f.stuck)) this.settle();
    // A feeling to show: as soon as it's calmly flying on the screen.
    if (this.reaction && ['hover', 'glide', 'rest', 'trail'].includes(this.state.name) && this.x > this.view.w * 0.04 && this.x < this.view.w * 0.96) {
      this.state = { name: 'react', s: 0, mood: this.reaction };
      this.mood = this.reaction;
      events.push({ type: 'react', mood: this.reaction, x: this.x, y: this.y });
      this.reaction = null;
    }
    const st = this.state;
    st.s += dt;
    const { w, h } = this.view;
    const H = FLIGHT.hover;
    let move = 'fly', moveS = this.time;
    if (st.name === 'hover') {
      // Near a spot ahead of the cat, facing him, bobbing gently. Far from it, it flies there first,
      // facing the way it goes, then turns to him.
      const spot = { x: Math.max(w * 0.12, Math.min(w * 0.88, catX + H.ahead * w)), y: h * H.height + Math.sin(this.time * 1.7) * H.bob };
      const dx = spot.x - this.x;
      if (Math.abs(dx) > H.travel) st.travelling = true;
      if (st.travelling && Math.abs(dx) < H.arrive) { st.travelling = false; this.face(catX < this.x ? -1 : 1); }
      if (st.travelling) {
        this.face(Math.sign(dx));
        this.x += Math.sign(dx) * Math.min(Math.abs(dx), H.speed * dt * Math.min(1, 0.4 + Math.abs(dx) / 200));
      } else {
        this.faceCat(catX);
        if (Math.sign(dx) === this.facing) this.x += Math.sign(dx) * Math.min(Math.abs(dx) * H.follow * dt, H.creep * dt);
      }
      this.y += (spot.y - this.y) * Math.min(1, H.follow * dt);
      if (st.s >= st.forS && !st.travelling) this.next();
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
      // A little way forwards as it goes (never back: the owner, no flying backwards), kept on screen.
      st.dir = st.dir ?? (st.from.x + this.facing * w * 0.08 > w * 0.9 || st.from.x + this.facing * w * 0.08 < w * 0.1 ? 0 : this.facing);
      this.x = st.from.x + st.dir * w * 0.08 * ease(k);
      if (st.s >= D.s) { this.depth = 1; this.next(); }
    } else if (st.name === 'feathers') {
      // First it backs off, far from the cat (on whichever side has room; in a chase always ahead of
      // him, the way he runs: the owner's wish, so its feathers come at him from the front); then,
      // puffed up, wings raised wide, glaring at him, it throws the fan of feathers.
      const F = st.tune;
      if (!st.ready) {
        const side = this.chase || catX + F.away * w <= w * 0.92 ? 1 : -1;
        const spot = { x: side > 0 ? Math.min(w * F.edge, catX + F.away * w) : catX - F.away * w, y: h * F.high };
        const d = Math.hypot(spot.x - this.x, spot.y - this.y);
        if (Math.abs(spot.x - this.x) > 40) this.face(spot.x < this.x ? -1 : 1);
        this.x += (spot.x - this.x) * Math.min(1, 3 * dt);
        this.y += (spot.y - this.y) * Math.min(1, 3 * dt);
        if (d < 20 || st.s >= F.backS) { st.ready = true; st.s = 0; }
      } else {
        this.face(catX < this.x ? -1 : 1);
        move = st.s < F.windS ? 'featherWindup' : 'featherThrow';
        moveS = st.s < F.windS ? st.s : st.s - F.windS;
      }
      if (st.ready && !st.fired && st.s >= F.windS) {
        st.fired = true;
        if (this.attack) this.attack.thrown = true;
        const aim = Math.atan2(catY - this.y, catX - this.x);
        for (let i = 0; i < F.count; i++) {
          const a = aim + ((i / (F.count - 1) - 0.5) * F.fan * Math.PI) / 180;
          this.shots.push({ key: F.pictures[i % F.pictures.length], x: this.x, y: this.y, vx: Math.cos(a) * F.speed, vy: Math.sin(a) * F.speed, age: 0 });
        }
        events.push({ type: 'feathers', count: F.count });
      }
      if (st.ready && st.s >= F.windS + F.throwS) this.next();
    } else if (st.name === 'guns') {
      // Backing off (as for its feathers: in a chase ahead of him), drawing its guns, firing one wing
      // then the other, blowing the smoke off.
      const F = FLIGHT.feathers, G = FLIGHT.guns;
      if (!st.phase) {
        const side = this.chase || catX + F.away * w <= w * 0.92 ? 1 : -1;
        const spot = { x: side > 0 ? Math.min(w * F.edge, catX + F.away * w) : catX - F.away * w, y: h * F.high };
        if (Math.abs(spot.x - this.x) > 40) this.face(spot.x < this.x ? -1 : 1);
        this.x += (spot.x - this.x) * Math.min(1, 3 * dt);
        this.y += (spot.y - this.y) * Math.min(1, 3 * dt);
        if (Math.hypot(spot.x - this.x, spot.y - this.y) < 20 || st.s >= F.backS) { st.phase = 'draw'; st.s = 0; st.fired = 0; events.push({ type: 'draw', x: this.x, y: this.y }); if (this.attack) this.attack.loading = true; }
      } else if (st.phase === 'draw') {
        this.face(catX < this.x ? -1 : 1);
        st.target = { x: catX, y: catY }; // where he is as it draws: where it aims
        gunAim = this.shotAim(st, 0);
        move = 'gunsDraw'; moveS = st.s;
        if (st.s >= G.drawS) { st.phase = 'fire'; st.s = 0; }
      } else if (st.phase === 'fire') {
        // He ran under it to its other side: it turns, and aims again at where he is now, its next shot
        // a moment later (the owner's bug, 2026-11-29: it went on firing at where he'd been, behind it).
        const was = this.facing;
        this.face(catX < this.x ? -1 : 1);
        if (this.facing !== was) { st.held = (st.held ?? 0) + G.reaimS; st.aimUntil = st.s + G.reaimS; }
        if (st.s < (st.aimUntil ?? 0)) st.target = { x: catX, y: catY }; // following him as it aims again, then fixed
        const t = st.s - (st.held ?? 0); // its firing's own time, held while it turns and aims again
        move = 'gunsFire'; moveS = Math.max(0, t);
        // Its guns pointing where its next shot will go (a moment after a shot, they swing on to it).
        gunAim = this.shotAim(st, Math.max(0, Math.min(G.count - 1, st.fired - (t - (st.fired - 1) * G.everyS < G.everyS * 0.35 ? 1 : 0))));
        // Its next shot, when its time comes: from the wing whose turn it is, straight along its aim.
        if (st.fired < G.count && t >= st.fired * G.everyS) {
          const side = st.fired % 2 ? 'front' : 'back';
          const aim = this.shotAim(st, st.fired);
          const reach = (side === 'front' ? G.barrel : G.backBarrel) * this.depth, lower = side === 'back' ? G.backLower * this.depth : 0;
          const at = { x: this.x + Math.cos(aim) * reach, y: this.y + Math.sin(aim) * reach + lower };
          this.shots.push({ key: G.picture, kind: 'rocket', x: at.x, y: at.y, angle: aim, speed: G.launch, age: 0 });
          events.push({ type: 'fire', x: at.x, y: at.y, angle: aim, side });
          st.fired++;
          if (this.attack) this.attack.thrown = true;
        }
        if (t >= G.count * G.everyS + 0.25) { st.phase = 'blow'; st.s = 0; events.push({ type: 'blow', x: this.x, y: this.y, facing: this.facing }); }
      } else {
        move = 'gunsBlow'; moveS = st.s;
        if (st.s >= G.blowS) { if (this.attack) this.attack.loading = false; this.next(); }
      }
    } else if (st.name === 'swoop') {
      // It backs off from the cat first, then rises and tucks its wings (its wind-up), then dives in a
      // curve to the cat's height and climbs away on the far side.
      const S = st.tune;
      if (st.phase === undefined) {
        st.phase = 'back';
        const room = (side) => catX + side * S.away * w >= w * 0.08 && catX + side * S.away * w <= w * 0.92;
        const own = this.x >= catX ? 1 : -1;
        st.side = room(own) ? own : -own;
      }
      if (st.phase === 'back') {
        // Flying off, away from him and up, at its flying speed; its wind-up as soon as it's far and
        // high enough (or at the screen's edge), wherever that is.
        const far = Math.abs(this.x - catX) >= S.away * w * 0.92, edge = this.x <= w * 0.08 || this.x >= w * 0.92;
        const top = Math.max(h * S.high, this.lowestTop()); // as high as it can go and still show
        const high = this.y <= top + S.upTo;
        if (!far && !edge) {
          const speed = S.flySpeed * Math.min(1, st.s / S.accelS);
          this.face(st.side);
          this.x += st.side * speed * dt;
        }
        this.y += (top - this.y) * Math.min(1, 2.5 * dt);
        if (((far || edge) && high) || st.s >= S.backS) { st.phase = null; st.s = 0; st.from = { x: this.x, y: this.y }; }
      } else if (!st.phase && st.s < S.windS) {
        const k = ease(st.s / S.windS);
        this.y = st.from.y - S.rise * k;
        this.face(catX < this.x ? -1 : 1);
        move = 'swoopTuck'; moveS = st.s;
        st.dir = this.facing;
        st.top = { x: this.x, y: this.y };
        // Its aim: where he is as it dives, fixed then (the owner's rule, 2026-11-29: it doesn't follow
        // him as it dives, so he can dodge it).
        st.aim = { x: catX, y: catY };
      } else if (st.mistake && this.groundAt(this.x) != null && !st.phase) {
        // A miss: it slams into the ground, talons first, right where he stood as it dived (on the
        // screen): if he's moved, it's missed him. It slams into what he stood on (his middle then),
        // not an island over him (the owner's bug, 2026-11-29: on the ground, he saw it stuck in the
        // island above him).
        const k = clamp01((st.s - S.windS) / S.missS);
        const endX = Math.max(w * 0.1, Math.min(w * 0.9, st.aim.x));
        const floor = (this.groundAt(endX, st.aim.y) ?? this.groundAt(endX)) - S.feet;
        this.x = st.top.x + (endX - st.top.x) * k;
        this.y = st.top.y + (floor - st.top.y) * Math.sin((k * Math.PI) / 2);
        harmful = k > 0.25;
        move = 'swoopDive'; moveS = st.s - S.windS;
        if (k >= 1) { st.phase = 'stuck'; st.s = 0; st.at = { x: this.x, y: floor }; events.push({ type: 'crash', x: this.x, y: floor + S.feet, into: 'ground' }); }
      } else if (st.phase === 'stuck') {
        // Crashed into the ground: sitting there dazed, as after a ram into a stone.
        this.x = st.at.x; this.y = st.at.y;
        open = true;
        move = 'dizzy'; moveS = st.s;
        if (st.s >= S.stuckS) { st.phase = 'shake'; st.s = 0; }
      } else if (st.phase === 'shake') {
        // Shaking it off, turning back towards the cat, and up (as after a ram's crash).
        this.face(catX < this.x ? -1 : 1);
        this.y -= 200 * dt;
        move = 'shock'; moveS = st.s;
        if (st.s >= S.shakeS) { this.settle(); this.next(); }
      } else {
        const k = clamp01((st.s - S.windS) / S.diveS);
        // Through where he stood as it dived, and on past it.
        const endX = st.aim.x + st.dir * w * S.past, low = h * S.catHeight;
        this.x = st.top.x + (endX - st.top.x) * k;
        this.y = st.top.y + (low - st.top.y) * Math.sin(k * Math.PI) - (k > 0.5 ? (k - 0.5) * 2 * 40 : 0);
        harmful = k > 0.25 && k < 0.8;
        move = 'swoopDive'; moveS = st.s - S.windS;
        if (k >= 1) { this.settle(); this.next(); }
      }
    } else if (st.name === 'ram') {
      // To the side of the screen behind it, at the cat's height; a shake and a shout; then across.
      const R = st.tune;
      if (st.phase === 'get') {
        // It charges towards the cat from the far side; one that'll go wrong, the way with a stone
        // nearest past him (in a place wider than the view, the crash near him, where he can reach it).
        st.dir = st.dir ?? ((st.mistake && this.nearestCrashWay(catX, R)) || (catX < w / 2 ? -1 : 1));
        const spot = { x: st.dir > 0 ? w * R.from : w * (1 - R.from), y: h * R.catHeight };
        if (Math.abs(spot.x - this.x) > 40) this.face(spot.x < this.x ? -1 : 1);
        this.x += (spot.x - this.x) * Math.min(1, 3 * dt);
        this.y += (spot.y - this.y) * Math.min(1, 3 * dt);
        if (st.s >= R.getS) { st.phase = 'wind'; st.s = 0; }
      } else if (st.phase === 'wind') {
        // Turned to face the cat, shaking with rage.
        this.face(st.dir);
        this.x += Math.sin(st.s * 60) * 2;
        move = 'ramWindup'; moveS = st.s;
        if (st.s >= R.windS) {
          st.phase = 'go'; st.s = 0;
          // A ram that goes wrong crashes into the first tree or stone in its way (if there's one).
          if (st.mistake) st.crash = this.crashAhead(st.dir, R);
        }
      } else if (st.phase === 'dizzy') {
        // Crashed: sliding down the trunk, dazed.
        const bottom = this.groundAt(this.x) == null ? Infinity : this.groundAt(this.x) - FLIGHT.swoop.feet; // its feet on the ground at most
        const to = Math.min(bottom, st.at.y + R.slide);
        this.y = st.at.y + (to - st.at.y) * ease(clamp01(st.s / 0.5));
        open = true;
        move = 'dizzy'; moveS = st.s;
        if (st.s >= R.dizzyS) { st.phase = 'shake'; st.s = 0; }
      } else if (st.phase === 'shake') {
        // Shaking it off, turning back towards the cat, and up.
        this.face(catX < this.x ? -1 : 1);
        this.y -= 200 * dt;
        move = 'shock'; moveS = st.s;
        if (st.s >= R.shakeS) { this.settle(); this.next(); }
      } else {
        this.x += R.speed * st.dir * dt;
        if (st.crash && (st.crash.stop - this.x) * st.dir <= 0) {
          this.x = st.crash.stop;
          st.phase = 'dizzy'; st.s = 0; st.at = { x: this.x, y: this.y };
          events.push({ type: 'crash', x: st.crash.x, y: this.y, into: st.crash.into });
        }
        harmful = true;
        move = 'ram'; moveS = st.s;
        // Off the screen (and not on its way to a crash further on, in a place wider than the view).
        if (!st.crash && (this.x < -FLIGHT.margin || this.x > w + FLIGHT.margin)) {
          // Off the screen: it comes back in from the side it charged to, turned round.
          this.facing = -st.dir; this.turning = null;
          this.y = h * FLIGHT.hover.height;
          this.settle(); // it'll show its feeling once it's back on the screen
          this.next();
        }
      }
    } else if (st.name === 'storm') {
      // Its shout, up out of the view, its waves of feathers, and back: worn out, or flying.
      const F = st.tune;
      if (st.phase === 'shout') {
        this.face(catX < this.x ? -1 : 1);
        this.x += Math.sin(st.s * 40) * 1.5;
        move = 'shout'; moveS = st.s;
        if (st.s >= F.windS) { st.phase = 'rise'; st.s = 0; events.push({ type: 'rise', x: this.x, y: this.y }); }
      } else if (st.phase === 'rise') {
        this.y -= F.rise * dt;
        if (this.y < -FLIGHT.margin) { st.phase = 'rain'; st.s = 0; st.wave = 0; }
      } else if (st.phase === 'rain') {
        this.y = -FLIGHT.margin;
        if (st.wave < F.waves && st.s >= F.waitS + st.wave * F.everyS) {
          events.push(this.rain(st.wave++, F));
          if (this.attack) this.attack.thrown = true;
        }
        if (st.wave >= F.waves && st.s >= F.waitS + (F.waves - 1) * F.everyS + F.afterS) {
          st.s = 0;
          if (st.mistake) {
            // Worn out: it drops on the far side from him.
            st.phase = 'drop'; st.vy = 0;
            this.x = catX < w / 2 ? w * (1 - F.land) : w * F.land;
            this.face(catX < this.x ? -1 : 1);
          } else {
            // Back in from the top, to hover.
            this.settle(); this.next();
          }
        }
      } else if (st.phase === 'drop') {
        st.vy += F.gravity * dt;
        this.y += st.vy * dt;
        move = 'shock'; moveS = st.s;
        const ground = this.groundAt(this.x) ?? h * 0.8, floor = ground - STUCK_SWOOP.feet;
        if (this.y >= floor) {
          this.y = floor;
          st.phase = 'dizzy'; st.s = 0;
          this.puff = true;
          events.push({ type: 'crash', x: this.x, y: ground, into: 'ground' });
        }
      } else if (st.phase === 'dizzy') {
        open = true;
        move = 'dizzy'; moveS = st.s;
        if (st.s >= F.dizzyS) { st.phase = 'shake'; st.s = 0; }
      } else {
        // Shaking it off, turning to the cat, and up.
        this.face(catX < this.x ? -1 : 1);
        this.y -= 200 * dt;
        move = 'shock'; moveS = st.s;
        if (st.s >= F.shakeS) { this.settle(); this.next(); }
      }
    } else if (st.name === 'fury') {
      // Shaking with rage, rising a little, screaming; then its order, and on with its attacks.
      const U = FLIGHT.fury, k = clamp01(st.s / U.s);
      this.face(catX < this.x ? -1 : 1);
      this.x = st.from.x + Math.sin(st.s * 60) * U.shake;
      this.y = st.from.y - U.rise * ease(Math.min(1, k * 2));
      move = 'shout'; moveS = st.s * (OWL_MOVES_SHOUT_S / U.s);
      if (st.s >= U.s) { events.push({ type: 'order', x: this.x, y: this.y, rally: true }); this.next(); }
    } else if (st.name === 'command') {
      const C = FLIGHT.command, spot = { x: w * C.spot.x, y: h * C.spot.y };
      if (st.phase === 'back') {
        // Back into the background, high up, to watch from.
        const k = ease(clamp01(st.s / C.backS));
        this.x = st.from.x + (spot.x - st.from.x) * k; this.y = st.from.y + (spot.y - st.from.y) * k;
        this.depth = st.depthFrom + (C.depth - st.depthFrom) * k;
        this.faceCat(catX);
        if (st.s >= C.backS) { st.phase = 'order'; st.s = 0; }
      } else if (st.phase === 'order') {
        // Its order: a shout at them, pointing them at him.
        this.face(catX < this.x ? -1 : 1);
        move = 'shout'; moveS = st.s;
        if (st.s >= C.orderS) { st.phase = 'watch'; st.s = 0; st.untilLaugh = this.between(C.laughS); events.push({ type: 'order', x: this.x, y: this.y }); }
      } else if (st.phase === 'watch') {
        // Watching, bobbing; a feeling to show, or a laugh now and then.
        this.x = spot.x + Math.sin(this.time * 0.8) * 20; this.y = spot.y + Math.sin(this.time * 1.7) * H.bob;
        this.faceCat(catX);
        if (st.mood) {
          move = st.mood; moveS = st.moodS;
          st.moodS += dt;
          if (st.moodS >= FLIGHT.react[st.mood]) { st.mood = null; st.untilLaugh = this.between(C.laughS); }
        } else if ((st.untilLaugh -= dt) <= 0) {
          st.mood = 'laugh'; st.moodS = 0;
          events.push({ type: 'react', mood: 'laugh', x: this.x, y: this.y });
        }
      } else {
        // Furious, forward to its full size, shouting; then its ram, which goes wrong.
        const k = ease(clamp01(st.s / C.comeS));
        this.depth = st.depthFrom + (1 - st.depthFrom) * k;
        this.y = st.from.y + (h * H.height - st.from.y) * k;
        this.face(catX < this.x ? -1 : 1);
        move = 'shout'; moveS = st.s;
        if (st.s >= C.comeS) {
          this.depth = 1;
          this.state = { name: 'ram', s: 0 };
          this.beginAttack('ram');
          this.state.mistake = true;
        }
      }
    } else if (st.name === 'trail' || st.name === 'overtake') {
      // Far behind the cat (or, overtaking, ahead of him), small and misty, keeping up, facing him.
      const C = FLIGHT.chase, ahead = st.name === 'overtake';
      const spot = { x: Math.max(w * 0.06, Math.min(w * 0.94, catX + (ahead ? C.ahead : -C.behind) * w)), y: h * C.height + Math.sin(this.time * 1.5) * H.bob };
      const k = Math.min(1, C.follow * (ahead ? 1.8 : 1) * dt);
      this.x += (spot.x - this.x) * k; this.y += (spot.y - this.y) * k;
      this.depth += (C.far - this.depth) * Math.min(1, 2 * dt);
      this.faceCat(catX);
      if (st.s >= (ahead ? C.overtakeS : st.forS)) this.next();
      // Called to attack: it goes at once, from trailing.
      else if (!ahead && this.allowed && this.untilAttack <= 0) this.next();
    } else if (st.name === 'come' && st.phase === 'callout') {
      // Before it comes: it stops, stares at him and shouts.
      this.faceCat(catX);
      this.x += Math.sin(st.s * 40) * 1.5;
      move = 'shout'; moveS = st.s;
      if (st.s >= FLIGHT.chase.calloutS) { st.phase = 'go'; st.s = 0; st.from = { x: this.x, y: this.y }; st.depthFrom = this.depth; }
    } else if (st.name === 'come' || st.name === 'retreat') {
      // Forwards out of the background (growing to its full size), or back into it.
      const C = FLIGHT.chase, k = ease(clamp01(st.s / C.comeS)), coming = st.name === 'come';
      const to = coming ? { x: Math.min(w * 0.85, catX + w * 0.18), y: h * 0.3 } : { x: Math.max(w * 0.06, catX - C.behind * w), y: h * C.height };
      this.x = st.from.x + (to.x - st.from.x) * k; this.y = st.from.y + (to.y - st.from.y) * k;
      this.depth = st.depthFrom + ((coming ? 1 : C.far) - st.depthFrom) * k;
      this.faceCat(catX);
      if (st.s >= C.comeS) this.next();
    } else if (st.name === 'zoom') {
      // Zooming forwards and back across the background, cackling like crazy.
      const Z = FLIGHT.chase.zoom, forwards = st.pass % 2 === 0;
      const to = forwards ? Math.min(w * 0.94, catX + Z.ahead * w) : Math.max(w * 0.06, catX - Z.behind * w);
      const dir = Math.sign(to - this.x) || 1;
      this.face(dir);
      this.x += dir * Math.min(Math.abs(to - this.x), Z.speed * dt * Math.min(1, 0.35 + Math.abs(to - this.x) / 300));
      this.y = h * FLIGHT.chase.height + Math.sin(st.s * 5) * 30;
      this.depth += (FLIGHT.chase.far - this.depth) * Math.min(1, 2 * dt);
      move = 'cackle'; moveS = st.s;
      if (Math.abs(to - this.x) < 12 && ++st.pass >= Z.passes) this.next();
    } else if (st.name === 'loop') {
      // A loop-the-loop where it is, cackling: round a circle, its body turning with it.
      const L = FLIGHT.chase.loop, r = (L.size / 2) * this.depth, k = clamp01(st.s / L.s), phi = ease(k) * Math.PI * 2;
      st.dir = st.dir ?? this.facing;
      st.base = st.base ?? Math.max(st.from.y, this.lowestTop() + 2 * r); // low enough for its loop's top to show
      this.x = st.from.x + Math.sin(phi) * r * st.dir;
      this.y = st.base - r + Math.cos(phi) * r;
      this.roll = -phi * st.dir;
      move = 'cackle'; moveS = st.s;
      if (k >= 1) { this.roll = 0; this.next(); }
    } else if (st.name === 'taunt') {
      // Ahead of him, it turns, shouts at him, and cackles.
      const T = FLIGHT.chase.taunt, C = FLIGHT.chase;
      const spot = { x: Math.max(w * 0.08, Math.min(w * 0.92, catX + C.ahead * w)), y: h * C.height + Math.sin(this.time * 1.5) * H.bob };
      this.x += (spot.x - this.x) * Math.min(1, 2.5 * dt); this.y += (spot.y - this.y) * Math.min(1, 2.5 * dt);
      if (st.s > 0.6) this.face(catX < this.x ? -1 : 1);
      move = st.s < 0.6 ? 'fly' : st.s < 0.6 + T.shoutS ? 'shout' : 'cackle';
      // Each move's time from its own start: its flight from the taunt's start (never below 0: a move
      // played from before its start stretches its wings out of shape, the owner's bug, 2026-11-28).
      moveS = st.s < 0.6 ? st.s : st.s < 0.6 + T.shoutS ? st.s - 0.6 : st.s - 0.6 - T.shoutS;
      if (st.s >= 0.6 + T.shoutS + T.cackleS) this.next();
    } else if (st.name === 'spy') {
      // Down into the distance, searching for him, then up: "found you!".
      const P = FLIGHT.chase.spy, C = FLIGHT.chase;
      if (st.phase === 'sink') {
        const k = ease(clamp01(st.s / P.sinkS));
        this.y = st.from.y + (h * P.low - st.from.y) * k;
        this.depth = st.depthFrom + (P.depth - st.depthFrom) * k;
        if (st.s >= P.sinkS) { st.phase = 'search'; st.s = 0; }
      } else if (st.phase === 'search') {
        move = 'search'; moveS = st.s;
        this.x += (Math.max(w * 0.06, catX - C.behind * w) - this.x) * Math.min(1, dt);
        if (st.s >= P.searchS) { st.phase = 'pop'; st.s = 0; st.from = { x: this.x, y: this.y }; st.depthFrom = this.depth; events.push({ type: 'found', x: this.x, y: this.y }); }
      } else {
        const k = ease(clamp01(st.s / P.popS));
        this.y = st.from.y + (h * C.height - st.from.y) * k;
        this.depth = st.depthFrom + (C.far - st.depthFrom) * k;
        this.faceCat(catX);
        move = 'shock'; moveS = st.s;
        if (st.s >= P.popS) this.next();
      }
    } else if (st.name === 'rest') {
      // A moment after its attack, near, facing the cat (where it shows how that went).
      const spot = { x: Math.max(w * 0.12, Math.min(w * 0.88, catX + w * 0.2)), y: h * 0.3 + Math.sin(this.time * 1.7) * H.bob };
      this.x += (spot.x - this.x) * Math.min(1, 2 * dt); this.y += (spot.y - this.y) * Math.min(1, 2 * dt);
      this.faceCat(catX);
      if (st.s >= FLIGHT.chase.restS) this.next();
    } else if (st.name === 'react') {
      // Its feeling about its last attack, hovering where it is, facing the cat.
      const R = FLIGHT.react, m = st.mood;
      this.faceCat(catX);
      this.y += Math.sin(this.time * 1.7) * H.bob * dt;
      move = m; moveS = st.s;
      if (st.s >= R[st.mood]) this.next();
    } else if (st.name === 'hurt') {
      // Hit: first, furious, it turns on the cat where it is, shaking with rage and shouting at him;
      // then it's knocked back and up, flinching (the owner's order, 2026-11-29: the cry first); then
      // on with its flight.
      const U = FLIGHT.hurt;
      if (st.s < U.rageS) {
        if (!st.raging) { st.raging = true; events.push({ type: 'rage', x: this.x, y: this.y }); }
        this.face(catX < this.x ? -1 : 1);
        this.x = st.from.x + Math.sin(st.s * 70) * U.shake * (1 - st.s / U.rageS);
        this.y = st.from.y + Math.sin(st.s * 53) * U.shake * 0.4;
        move = 'hurtRage'; moveS = st.s;
      } else {
        const r = st.s - U.rageS, k = ease(clamp01(r / U.s));
        // Knocked back away from the cat (it faces him as it shouts).
        st.away = st.away ?? -this.facing;
        this.x = st.from.x + st.away * U.back * k;
        this.y = st.from.y - U.up * k;
        move = 'hurt'; moveS = r;
        if (r >= U.s) this.next();
      }
    } else if (st.name === 'defeated') {
      const D = FLIGHT.defeat, back = -this.facing; // it falls backwards, away from the way it faces
      if (st.phase === 'shock') {
        // Struck: frozen in shock, jolted up.
        this.y = st.from.y - D.jolt * Math.sin(Math.min(1, st.s / D.shockS) * Math.PI * 0.5);
        move = 'shock'; moveS = st.s;
        if (st.s >= D.shockS) { st.phase = 'fall'; st.s = 0; st.vy = -120; }
      } else if (st.phase === 'fall') {
        // Limp, tumbling back as it drops.
        st.vy += D.gravity * dt;
        this.y += st.vy * dt;
        this.x += back * 60 * dt;
        this.roll = (this.roll ?? 0) + (back * D.lie - (this.roll ?? 0)) * Math.min(1, D.tumble * dt);
        move = 'koFall'; moveS = st.s;
        const floor = this.groundAt(this.x, st.from.y);
        if (floor != null && this.y >= floor - D.lieUp) {
          this.y = floor - D.lieUp;
          st.phase = 'lie'; st.s = 0; st.floor = floor;
          this.puff = true;
          events.push({ type: 'crash', x: this.x, y: floor, into: 'ground' }, { type: 'thud', x: this.x, y: floor });
        } else if (floor == null && this.y > h + 200) { st.phase = 'gone'; events.push({ type: 'gone' }); }
      } else if (st.phase === 'lie') {
        // On its back, knocked out, a little bounce as it lands.
        this.roll = back * D.lie + back * 0.12 * Math.sin(st.s * 14) * Math.max(0, 1 - st.s / 0.5);
        move = 'ko'; moveS = st.s;
        if (st.s >= D.lieS) { st.phase = 'sit'; st.s = 0; events.push({ type: 'react', mood: 'embarrassed' }); }
      } else if (st.phase === 'sit') {
        // Up again, sheepish.
        const k = ease(clamp01(st.s / 0.4));
        this.roll = back * D.lie * (1 - k);
        this.y = st.floor - D.lieUp + (D.lieUp - STUCK_SWOOP.feet) * k;
        move = 'embarrassed'; moveS = st.s;
        if (st.s >= D.sitS) { st.phase = 'leave'; st.s = 0; st.from = { x: this.x, y: this.y }; st.away = catX < this.x ? 1 : -1; }
      } else if (st.phase === 'leave') {
        // Off it flaps, weakly, away from him and up, shrinking into the distance.
        const k = clamp01(st.s / D.leaveS);
        this.face(st.away);
        this.x = st.from.x + st.away * D.leave.x * st.s;
        this.y = st.from.y + D.leave.y * st.s + Math.sin(st.s * 5) * D.wobble;
        this.depth = 1 + (D.far - 1) * ease(k);
        move = 'weakFly'; moveS = st.s;
        if (k >= 1) { st.phase = 'gone'; events.push({ type: 'gone' }); }
      }
    } else if (st.name === 'perch') {
      const R = FLIGHT.perch, b = this.branch;
      if (st.phase === 'to') {
        // Flying to its branch, landing on it.
        const dx = b.x - this.x, dy = b.y - this.y, d = Math.hypot(dx, dy);
        this.face(dx < 0 ? -1 : 1);
        if (d < 6) { this.x = b.x; this.y = b.y; st.phase = 'sit'; st.s = 0; events.push({ type: 'land', x: b.x, y: b.y }); } else {
          const go = Math.min(d, R.speed * dt * Math.max(0.3, Math.min(1, d / 200)));
          this.x += (dx / d) * go; this.y += (dy / d) * go;
        }
      } else if (st.phase === 'sit') {
        // Sitting: it faces the cat and taunts him, then rests.
        this.faceCat(catX);
        move = st.s < R.tauntS ? 'perchLaugh' : 'perch'; moveS = st.s;
        if (st.s >= R.sitS) { st.phase = 'off'; st.s = 0; events.push({ type: 'takeoff', x: this.x, y: this.y }); }
      } else {
        // Taking off: up from the branch.
        this.y -= R.takeOff * dt * 2;
        if (st.s >= 0.5) this.next();
      }
    }
    // Its turn: the spin (its width from the old way, through nothing, to the new), then a bounce.
    const { wide, tall } = this.turnShape(dt);
    const facing = this.facing;
    this.open = open;
    // Never off the top of the view (but in its storm, up out of it and dropping back in).
    if (!(st.name === 'storm' && ['rise', 'rain', 'drop'].includes(st.phase))) this.y = Math.max(this.y, this.lowestTop());
    return {
      x: this.x, y: this.y, size: this.depth, facing, shown: facing, wide, tall, burst: this.puff, haze: clamp01((1 - this.depth) / (1 - FLIGHT.depth.far)), move, moveS: Math.max(0, moveS), state: st.name,
      roll: this.roll ?? 0, gunAim, harmful, open, enraged: this.enraged, furious: Boolean(this.furious), far: this.depth < FLIGHT.chase.nearAt, events, shots: this.shots.map((f) => {
        if (f.kind === 'rocket') {
          const G = FLIGHT.guns;
          return { key: f.key, kind: 'rocket', x: f.x, y: f.y, angle: f.angle, rotation: f.angle - (G.tip * Math.PI) / 180, stuck: false, harmful: true, alpha: 1, scale: G.scale, reach: G.reach, speed: f.speed };
        }
        const angle = f.stuck ? f.angle : Math.atan2(f.vy, f.vx);
        const alpha = f.stuck ? Math.min(1, Math.max(0, 1 - (f.age - F.stuckS) / F.fadeS)) : 1;
        return { key: f.key, kind: 'feather', x: f.x, y: f.y, angle, rotation: angle - (F.tips[f.key] * Math.PI) / 180, stuck: !!f.stuck, harmful: !f.stuck, alpha, scale: F.size, reach: F.tipReach };
      }),
    };
  }
}

// Its guns aimed where its flight says its next shot goes (gunAim, radians on the screen), in its own
// degrees (forwards 0, down positive, as it faces): its pose with both wings' aim set.
export function aimGuns(pose, f) {
  if (f.gunAim == null || !pose.guns) return pose;
  const way = (f.shown ?? f.facing) < 0 ? -1 : 1, aim = (Math.atan2(Math.sin(f.gunAim), Math.cos(f.gunAim) * way) * 180) / Math.PI;
  return { ...pose, guns: { back: { ...pose.guns.back, aim }, front: { ...pose.guns.front, aim } } };
}

// A pose's parts turned round its middle by `roll` (radians: its loop-the-loop), after facing.
export function rollParts(list, roll) {
  if (!roll) return list;
  const c = Math.cos(roll), s = Math.sin(roll);
  return list.map((p) => ({ ...p, x: p.x * c - p.y * s, y: p.x * s + p.y * c, rotation: p.rotation + roll }));
}

// A pose's parts turned to face left (its picture mirrored about its middle: facing -1), and
// squashed or stretched about its middle for its turn (wide: its width, below 0 drawn the other way
// round, mid-spin; tall: its height).
export function facingParts(list, facing, wide = 1, tall = 1) {
  if (facing === 1 && wide === 1 && tall === 1) return list;
  const sx = facing * wide;
  return list.map((p) => ({ ...p, x: p.x * sx, y: p.y * tall, rotation: sx < 0 ? -p.rotation : p.rotation, scaleX: p.scaleX * sx, scaleY: p.scaleY * tall }));
}
