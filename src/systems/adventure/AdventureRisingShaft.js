import { TILE } from '../adventureMap.js';
import { SHAFT, SHAFT_LINES } from '../../data/adventure/risingShaft.js';
import { FLOAT } from './pools.js';
import { WATERFALL } from '../../data/adventure/millArt.js';
import { onShelf, shaftBalcony, shaftDressing, shaftPipe, shaftShelves, shaftWay, towerFront } from './shaftDressing.js';
import { SHAFT_BITS, SHAFT_FIT } from '../../data/adventure/towerTrapArt.js';
import { RAT_HELPER } from '../../data/adventure/ratHelper.js';
import { ROCCO } from '../../data/adventure/rocco.js';
import { arcLanding, crackRaft, dropAllowed, guardPick, helperAim, helpersAt, outOfShaft, pathLength, pileWait, pointAlong, roccoStep, shaftProgress, shaftWater, shelfAt, stonePace, throwSpeed, throwStand } from './risingShaft.js';
import { RoccoBalloon } from './AdventureRoccoBalloon.js';
import { areaAt } from './areas.js';
import { ADVENTURE_RECORDINGS, ADVENTURE_SOUNDS } from '../../data/adventure/recordings.js';
import { AdventureTune } from '../../audio/adventureTune.js';

// The Rising Shaft in a level (data/adventure/risingShaft.js; its rules systems/adventure/
// risingShaft.js): the water filling the shaft once Sidi has turned its lever and Pix is on the raft,
// Rocco walking his beam over it after Pix and dropping stones, joined halfway up by his two helper
// rats bringing more (each stone first held up, still, its shadow on the raft or the water under it:
// where it'll land), the stones smashing on the raft (cracking it), on Pix, on the shelves (breaking
// them: cover only once) or in the water; and Rocco and his helpers running off at the top. The raft
// is a platform (systems/AdventurePlatforms.js, a float with steer: true). The scene makes it, calls
// update every frame, leverPulled when Sidi's job turns the lever, and respawned when Pix is sent
// back to a checkpoint. The tower, the raft and the stones are the owner's art (data/adventure/
// towerTrapArt.js, placed by systems/adventure/shaftDressing.js), and so are Rocco and his helpers
// (strip characters: data/adventure/rocco.js, ratHelper.js).

// The opening, after Sidi turns the lever (the owner's wish), while her scene's camera is up there:
// it glides over to Rocco and his gang (`panMs`); Rocco shouts down at Pix (`lineMs`), then calls
// his gang (`rallyMs`), who raise their stones at the pile; he laughs (his Laugh, once), then lifts
// the first stone and throws it; `afterMs` after it's gone, the camera goes back down to Pix and the
// climb begins. Close in on them (the owner's wish): `zoom` 1.2 (a little over the art's own size,
// the owner's choice over keeping it at 1); its middle `toward` of the way from Rocco to the stone
// pile (nearer him, his gang still in view) and `lookUp` rows over the beam.
const INTRO = { panMs: 900, lineMs: 2400, rallyMs: 2000, afterMs: 700, zoom: 1.2, toward: 0.4, lookUp: 0.5 };

// Back to front: the wall, its decorations, the beam, Rocco's helpers and Rocco, the pillars (in
// front of the ground's tiles, 2, and of Rocco, who runs off behind one), the raft, the ivy over the
// pillars' tops, the shadows and the stones.
// The tower's front, outside (behind Pix, 6, and the ground's tiles, 2): its wall, decorations,
// pillars, door and ivy.
const FRONT_DEPTH = { wall: 1.3, decor: 1.35, pillar: 1.4, door: 1.45, ivy: 1.5 };
const DEPTH = { wall: 1.5, decor: 1.55, beam: 2.3, helper: 2.34, rocco: 2.35, pillar: 2.4, raft: 2.5, front: 2.42, shadow: 2.45, stone: 5.2 };
const LOOK = { wall: 0x3b332c, brick: 0x2c2520, beam: 0x6b4a2b, beamDark: 0x3e2a17, rope: 0x8a6a44, stone: 0x8d8478, stoneDark: 0x5f574d, shadow: 0x1b1b1b, crack: [0xffffff, 0xd9c2a0, 0xa88b66] };
// A shelf breaking (SHAFT.shelfHits): it shakes for `shakeMs`, then falls `fall` px, turning `spin`
// degrees, fading, over `fallMs`; a cracked one (more hits to go) is tinted `cracked`.
const SHELF = { shakeMs: 160, shake: 3, fall: 420, spin: 25, fallMs: 900, cracked: 0xc9a982 };
// Rocco and his helpers: slower than this (px a second), Rocco stands instead of walking; how long
// (ms) Rocco shouts his lines (the taunt, calling his helpers); how far apart (px) the helpers wait
// at the stone pile.
const THROWERS = { walkAbove: 25, shoutMs: 1800, pileApart: 44 };
// At the end of their way off (the balcony's end), they jump into Rocco's balloon (level.shaft.balloon,
// AdventureRoccoBalloon.js) and float away. With no balloon, they leap off in a panic: up at `up` px a second, on at their run, falling under `gravity`, turning `spin` degrees a
// second, till they've fallen `gone` px (out of sight).
// Where the balloon's rope is tied: px in from Rocco's balcony's end, and down from its floor (on its
// edge stone).
const BALLOON_TIE = { inset: 6, down: 10 };
// Their getaway, shown (the owner's wish: they fly away, up): the camera glides over in `panMs` to
// (col, row: from Rocco's balcony's middle to the balloon `toward` of the way, on its row), zoomed
// to `zoom` (all of it in sight: the balloon, their balcony and Pix's), Pix waiting, as in the
// opening; till the balloon's been rising `watchMs`, or `maxMs` at most. Jump skips it.
const ESCAPE = { panMs: 900, toward: 0.6, zoom: 0.7, watchMs: 1600, maxMs: 12000 };
const LEAP = { up: -380, gravity: 1400, spin: 260, gone: 900 };
// The stone pile on Rocco's balcony (shaftDressing.js shaftWay), made of the owner's stones
// (towerTrapArt.js): each [x, y from its floor, big] in px; over the balcony's stones.
const PILE_DEPTH = 2.27;
const PILE = [[-34, 0, true], [16, 0, true], [-8, -30, false], [40, -6, false], [-56, -4, false], [6, -52, false]];
// The stone balconies outside the right pillar's doorways, Pix's and Rocco's (shaftDressing.js
// shaftBalcony): the owner's pillar foot stones side by side, behind Rocco's helpers running along
// them; under them, stepped stone corbels drawn in code in the stones' colours, until the owner draws
// a balcony: each step [width, height] in px, top to bottom. Without the owner's stones, a plain
// slab `slab` px thick.
const BALCONY = { depth: 2.25, slab: 40, block: 'shaft-pillar-foot', steps: [[46, 18], [32, 14], [18, 12]], stone: 0xb39a85, light: 0xd2bba0, dark: 0x2b211c };
const STONE_KEY = 'shaft-stone'; // the stand-in's: the owner's are shaft-stone-big and -small
// The owner's raft over the platform's: top: how far (px) its picture's top is over the deck's (its
// iron bands stick up; lying on the floor, its deck a tile up, its picture's bottom is on the
// floor); inset: how much narrower (px) than the picture he stands on (its round log ends). The three pictures, whole to badly cracked: one for each hit it can take.
const RAFT_LOOK = { top: 2, inset: 8, art: ['shaft-raft', 'shaft-raft-cracked', 'shaft-raft-broken'] };
// The bits a stone breaks into: how many, how far they fly (px), how long (ms).
const BITS = { count: 4, spread: 46, rise: 28, ms: 520 };
// A falling stone's flight (the owner's wish): a trail of fading copies of it behind it, like a
// blur (one every `ghostEveryMs`, fading from `ghostAlpha` and shrinking to `ghostShrink` of its
// size over `ghostMs`), and dust coming off it (a mote every `dustEveryMs`, drifting up as it fades
// over `dustMs`, in the stones' colours). The copies are kept and used again, for the slow Mac.
const FLY = { ghostEveryMs: 40, ghostMs: 240, ghostAlpha: 0.4, ghostShrink: 0.7, dustEveryMs: 70, dustMs: 520, dustScale: [0.25, 0.5], dustTints: [0xb9a58c, 0x8d8478, 0xd8c8b0] };
// The water pouring in while it rises: from the pipe's mouth down to the water, as wide as `width`
// (px), the world's waterfall pictures (fall-middle, fall-splash). In front of the doors (DOOR.depth:
// the owner's wish, the pour covers the door under the pipe), behind the rising water (1.95).
// sound: its sound while it pours (data/adventure/recordings.js ADVENTURE_SOUNDS).
const POUR = { width: 64, depth: 1.75, fadeMs: 800, sound: 'waterfall' };
// The tower's tune, at the top (the owner's wish): it fades out over `endFadeS` seconds; the room's
// quiet after it, till he's out of it (the level's music back).
const TUNE = { endFadeS: 3 };
// The pipe (level.shaft.pipe): the owner's bend, out of its pillar and down to its mouth
// (shaftDressing.js shaftPipe places it: one piece, the owner's wish), or, without their art, a
// stand-in drawn in code: an iron pipe out of the pillar, `reach` px along, bending down to its
// mouth. Sizes in px.
const PIPE = { thick: 28, drop: 34, reach: 80, flange: 8, colour: 0x4a4f57, light: 0x737a84, dark: 0x2c3036 };
// The door at the foot (level.shaft.door): the owner's (its stone arch, always there; the dark
// doorway in it, while it's open; its wooden door, which swings shut from its hinge), or, without
// their art, the Autumn world's locked door. Open until he's inside, then it swings shut (swingMs),
// and stays locked. inside: how far (px) past the doorway he must be for it to shut. All behind Pix,
// and behind the water (its back layer, data/adventure/water.js: 1.95; the owner's wish): on the
// back wall, the water rising over it covers it.
const DOOR = { arch: 'shaft-door-arch', leaf: 'shaft-door-leaf', dark: 'shaft-door-dark', standIn: 'gate-door', swingMs: 220, inside: 24, depth: 1.7 };

export class AdventureRisingShaft {
  // art: the level's pictures. pools: the scene's AdventurePools. platforms: its platforms (the
  // raft). hurt(fromX): a stone on Pix. hint(text, ms): a line on screen. say(who, speaker, text,
  // ms): a line in a speech bubble over `speaker`'s head.
  constructor(scene, level, { pools, platforms, hurt, hint, say }) {
    const def = level.shaft;
    this.scene = scene;
    this.def = def;
    this.platforms = platforms;
    this.hurt = hurt;
    // Each line (SHAFT_LINES): a hint on the screen, or Rocco's, in a bubble over his head.
    this.hint = (line, ms) => (typeof line === 'string' ? hint(line, ms) : say(line.who, this.speaker(line.who), line.text, ms));
    this.pool = pools.pools[def.pool];
    this.surface = level.pools[def.pool].surface;
    // 'still' (waiting for the lever), 'coming' (the pipe gurgling), 'pouring' (gushing, while the
    // camera's still up on Sidi's scene), 'rising', 'top' (Rocco gone)
    this.state = 'still';
    this.levered = false;
    this.ms = 0;
    this.stones = [];
    this.sinceDrop = Infinity; // ms since the last stone was let go (SHAFT.stone.gapMs)
    this.hitsLeft = SHAFT.raftHits;
    makeStoneStandIn(scene);
    // The shelves on its walls, each with its tiles (to mend it) and, once dressed, its picture.
    const layer = scene.groundLayer;
    this.shelves = shaftShelves(level, TILE).map((shelf) => ({
      ...shelf,
      tiles: shelf.cells.map(([c, r]) => ({ index: layer.getTileAt(c, r)?.index ?? -1, map: scene.layout.tiles[r][c] })),
      hits: 0,
      picture: null,
    }));
    const [c0, c1] = def.cols;
    this.drawn = scene.textures.exists(scene.art('shaft-wall')); // the owner's art is there
    if (this.drawn) this.dress(level);
    else { this.drawWall(c0, c1, level.pools[def.pool].bottom); this.drawBeam(c0, c1); }
    this.makeRaft();
    this.roccoY = def.beamRow * TILE;
    const strip = (ch, x, depth) => scene.add.sprite(x, this.roccoY, ch.frameKey(ch.stand.move, ch.stand.frame))
      .setOrigin(ch.origin.x, ch.origin.y).setDepth(depth);
    this.rocco = strip(ROCCO, ((c0 + c1 + 1) / 2) * TILE, DEPTH.rocco);
    // Everyone who drops stones: Rocco, then his helpers (off the beam's right end until they come).
    this.minX = c0 * TILE + 32;
    this.maxX = (c1 + 1) * TILE - 32;
    // Their way in and out: the doorway on the beam, their balcony outside, the stone pile on it.
    const pillarW = this.drawn ? scene.textures.get(scene.art('shaft-pillar')).getSourceImage().width : 2 * TILE;
    this.way = shaftWay(def, TILE, pillarW);
    this.wayLength = pathLength(this.way.route);
    this.inside = this.way.route.at(-1).x; // the pillar's inner face, on the beam: where their balcony's way comes in
    this.makeWay();
    this.makeBalcony();
    this.makeBalloon();
    this.throwers = [
      { kind: 'rocco', look: this.rocco, ch: ROCCO },
      ...Array.from({ length: SHAFT.helpers.count }, (_, i) => ({
        kind: 'helper', i, ch: RAT_HELPER, look: strip(RAT_HELPER, this.way.pile.x, DEPTH.helper),
      })),
    ];
    this.roccoT = this.throwers[0];
    this.resetThrowers();
    const mouth = this.makePipe();
    this.makePour(level, mouth);
    this.makeDoor();
    // Its own tune (level.shaft.music, data/adventure/recordings.js), while he's in the tower's room.
    this.level = level;
    this.room = areaAt(level, def.cols[0], def.top);
    this.tune = ADVENTURE_RECORDINGS[def.music] ?? null;
    if (this.tune) AdventureTune.preload(this.tune.file); // fetched now, to be ready in the tower
    // And the water's sound, while it pours in (the owner's).
    this.water = ADVENTURE_SOUNDS[POUR.sound] ?? null;
    if (this.water) AdventureTune.preload(this.water.file);
  }

  // The tower's tune plays while he's in its room, once it's begun (the door shut behind him, or the
  // water coming), till the top, where it fades away (TUNE); out of the room, the level's own music
  // comes back. Checked against what's playing,
  // not remembered: the music starts only at the first key (browsers), as the level's; and nothing
  // plays once the level's stopped it (lost, won).
  // The water's sound the same way: while it pours in (gushing, rising), he in the room.
  playTune(cat) {
    const { audio } = this.scene;
    if (!audio.ctx || (!audio.playing && !this.quiet)) return;
    const here = areaAt(this.level, Math.floor(cat.body.center.x / TILE), Math.floor(cat.body.center.y / TILE));
    const inRoom = here === this.room;
    if (this.tune) {
      const on = inRoom && (this.door?.locked || this.state !== 'still') && this.state !== 'top';
      const playing = audio.track === this.tune.file;
      if (on && !playing) audio.startRecording(this.tune);
      else if (playing && !on && inRoom) { audio.fadeOutMusic(TUNE.endFadeS); this.quiet = true; } // the top: it fades away
      else if ((playing || this.quiet) && !inRoom) { this.quiet = false; if (this.level.music) audio.startMusic(this.level.music); }
    }
    if (this.water) {
      const pouring = inRoom && (this.state === 'pouring' || this.state === 'rising');
      const sounding = audio.ambience.has(POUR.sound);
      if (pouring && !sounding) audio.startAmbience(POUR.sound, this.water, this.water.volume);
      else if (!pouring && sounding) audio.stopAmbience(POUR.sound);
    }
  }

  // ----- The door and the pipe -----

  // The door: open until he's in, then shut and locked behind him (a wall where it stands).
  makeDoor() {
    const { scene } = this;
    const door = this.def.door;
    if (!door) return;
    const x = (door.cols[0] + door.cols[1] + 1) / 2 * TILE, bottom = (door.rows[1] + 1) * TILE;
    const h = (door.rows[1] - door.rows[0] + 1) * TILE;
    this.door = { x, bottom, h, inside: (door.cols[1] + 1) * TILE + DOOR.inside, locked: false };
    const art = (name) => scene.art(name);
    if (scene.textures.exists(art(DOOR.arch))) {
      // The dark doorway and the arch round it; the wooden door, hinged on its left, shut to nothing.
      scene.add.image(x, bottom, art(DOOR.dark)).setOrigin(0.5, 1).setDepth(DOOR.depth - 0.02);
      const leaf = scene.add.image(0, bottom, art(DOOR.leaf)).setDepth(DOOR.depth - 0.01);
      leaf.setOrigin(SHAFT_FIT.door.hinge / leaf.width, 1).setX(x - leaf.width / 2 + SHAFT_FIT.door.hinge);
      scene.add.image(x, bottom, art(DOOR.arch)).setOrigin(0.5, 1).setDepth(DOOR.depth);
      this.door.scale = 1; // cut at the size it's shown
      this.door.look = leaf.setScale(0, 1);
      return;
    }
    if (!scene.textures.exists(art(DOOR.standIn))) return;
    const look = scene.add.image(x, bottom, art(DOOR.standIn)).setOrigin(0.5, 1).setDepth(DOOR.depth);
    this.door.scale = Math.min(1, h / look.height); // never bigger than drawn
    this.door.look = look.setScale(0, this.door.scale);
  }

  // He's in: the door swings shut, with a bang, and locks.
  lockDoor(cat) {
    const { scene, door } = this;
    door.locked = true;
    const w = (this.def.door.cols[1] - this.def.door.cols[0] + 1) * TILE;
    if (!this.def.door.back) { // a door in a wall: a wall where it stands (one on the back wall's behind him)
      door.wall = scene.add.zone(door.x, door.bottom - door.h / 2, w, door.h);
      scene.physics.add.existing(door.wall, true);
      scene.physics.add.collider(cat, door.wall);
    }
    if (door.look) scene.tweens.add({ targets: door.look, scaleX: door.scale, duration: DOOR.swingMs, ease: 'Back.easeOut' });
    scene.time.delayedCall(DOOR.swingMs * 0.7, () => {
      scene.audio.playSfx('thud');
      scene.cameras.main.shake(140, 0.004);
      scene.effects.dust(door.x + w / 2, door.bottom - 8, 6);
    });
    this.hint(SHAFT_LINES.locked, 1800);
  }

  // The pipe (a stand-in, drawn): from the right pillar's inner side, along, and down to its mouth.
  // Its mouth's middle and bottom (px), where the water pours from.
  makePipe() {
    const pipe = this.def.pipe;
    if (!pipe) return { x: (this.def.cols[1] + 0.5) * TILE, y: (this.def.beamRow + 1) * TILE };
    const { scene } = this;
    const art = (name) => scene.art(name);
    if (scene.textures.exists(art('shaft-pipe-bend'))) {
      const width = (name) => scene.textures.get(art(name)).getSourceImage().width;
      const at = shaftPipe(this.def, { 'shaft-pillar': { w: width('shaft-pillar') }, 'shaft-pipe-bend': { w: width('shaft-pipe-bend') } }, TILE, SHAFT_FIT);
      // Over the water pouring from it; behind the pillar, which its end goes into.
      scene.add.image(at.bend.x, at.bend.y, art('shaft-pipe-bend')).setOrigin(0).setFlipX(at.flip).setDepth(POUR.depth + 0.05);
      return at.mouth;
    }
    // The stand-in: out of its wall (in behind the pillar), a short way along, and down.
    const { thick, drop, reach, flange } = PIPE;
    const left = pipe.wall === 'left';
    const from = left ? (this.def.cols[0]) * TILE - 20 : (this.def.cols[1] + 1) * TILE + 20; // in behind the pillar
    const mx = from + (left ? reach : -reach), y = pipe.row * TILE;
    const [a, b] = [Math.min(from, mx - thick / 2), Math.max(from, mx + thick / 2)];
    const g = this.scene.add.graphics().setDepth(POUR.depth + 0.05);
    // Along: from the pillar to over the mouth.
    g.fillStyle(PIPE.dark).fillRect(a, y - thick / 2, b - a, thick);
    g.fillStyle(PIPE.colour).fillRect(a, y - thick / 2 + 3, b - a, thick - 8);
    g.fillStyle(PIPE.light).fillRect(a, y - thick / 2 + 5, b - a, 4);
    // Down: the bend and the mouth, with a flange round it.
    g.fillStyle(PIPE.dark).fillRect(mx - thick / 2, y - thick / 2, thick, drop + thick / 2);
    g.fillStyle(PIPE.colour).fillRect(mx - thick / 2 + 3, y - thick / 2 + 3, thick - 8, drop + thick / 2 - 3);
    g.fillStyle(PIPE.light).fillRect(mx - thick / 2 + 5, y, 4, drop);
    g.fillStyle(PIPE.dark).fillRect(mx - thick / 2 - flange / 2, y + drop - 2, thick + flange, flange + 2);
    g.fillStyle(PIPE.colour).fillRect(mx - thick / 2 - flange / 2 + 2, y + drop, thick + flange - 4, flange - 3);
    return { x: mx, y: y + drop + flange };
  }

  // The waterfall that fills the shaft: hidden until the water rises, its foot on the water.
  makePour(level, { x, y: topY }) {
    const { scene } = this;
    const art = (name) => scene.art(name);
    if (!scene.textures.exists(art('fall-middle'))) return;
    const own = scene.textures.get(art('fall-middle')).getSourceImage().width;
    this.pour = {
      flow: scene.add.tileSprite(x, topY, POUR.width, 1, art('fall-middle')).setOrigin(0.5, 0).setDepth(POUR.depth).setTileScale(POUR.width / own, 1),
      splash: scene.textures.exists(art('fall-splash')) ? scene.add.image(x, 0, art('fall-splash')).setOrigin(0.5, 1).setDepth(POUR.depth + 0.02) : null,
    };
    this.showPour(0);
  }

  showPour(alpha) {
    if (!this.pour) return;
    for (const part of Object.values(this.pour)) part?.setAlpha(alpha * WATERFALL.alpha);
  }

  // Each frame it pours: from the top down to the water, its water running down.
  placePour(ms) {
    if (!this.pour) return;
    const { flow, splash } = this.pour;
    flow.setSize(flow.width, Math.max(1, this.pool.surfaceY - flow.y));
    flow.tilePositionY -= (WATERFALL.speed * ms) / 1000;
    splash?.setY(this.pool.surfaceY + 10);
  }

  /** Sidi turned the lever at the top: a moment later, the water gushes. */
  leverPulled() {
    this.levered = true;
    this.coming(SHAFT.leadMs);
    this.startIntro();
  }

  // The opening (INTRO): only while Sidi's scene has the camera up here (not when it's skipped, or
  // when her scenes don't play).
  startIntro() {
    const { scene, roccoT: rocco } = this;
    const look = { x: rocco.look.x + (this.way.pile.x - rocco.look.x) * INTRO.toward, y: this.roccoY - INTRO.lookUp * TILE };
    if (!scene.shots.hold(look, INTRO.panMs, () => this.endIntro(), INTRO.zoom)) return;
    const helpers = this.throwers.filter((t) => t.kind !== 'rocco');
    const after = (ms, then) => this.introTimers.push(scene.time.delayedCall(ms, then));
    this.introTimers = [];
    this.intro = true;
    const laughMs = rocco.ch.anims.Laugh ? rocco.ch.animMs('Laugh') : 0;
    let at = INTRO.panMs;
    after(at, () => { // down at Pix
      this.hint(SHAFT_LINES.start, INTRO.lineMs);
      this.shout(rocco);
      rocco.look.setFlipX(scene.cat.x < rocco.look.x); // facing Pix, down there
      rocco.shoutMs = INTRO.lineMs;
    });
    at += INTRO.lineMs;
    after(at, () => { // to his gang: stones up, ready
      rocco.look.setFlipX(this.way.pile.x < rocco.look.x);
      this.hint(SHAFT_LINES.rally, INTRO.rallyMs);
      this.act(rocco, 'Shout');
      rocco.shoutMs = INTRO.rallyMs;
      for (const t of helpers) this.act(t, 'Lift');
    });
    at += INTRO.rallyMs;
    after(at, () => {
      rocco.shoutMs = 0;
      if (laughMs) this.act(rocco, 'Laugh');
    });
    at += laughMs;
    after(at, () => {
      this.lift(rocco, SHAFT.stone.warnMs[0], this.platforms.steeredRaft, scene.cat.x); // at Pix
      for (const t of helpers) this.act(t, 'Wait');
    });
    const thrown = at + SHAFT.stone.warnMs[0] + rocco.ch.animMs('Throw') + INTRO.afterMs;
    after(thrown, () => {
      this.endIntro();
      scene.shots.release();
    });
  }

  // The opening's over (or skipped): they're back as they were, Rocco's next stone a while off.
  endIntro() {
    if (!this.intro) return;
    this.intro = false;
    for (const timer of this.introTimers) timer.remove();
    const rocco = this.roccoT;
    for (const look of [rocco.held?.look, rocco.held?.shadow]) look?.destroy();
    rocco.held = null;
    rocco.shoutMs = 0;
    rocco.waitMs = SHAFT.stone.everyMs[0];
    this.act(rocco, 'Stand');
    for (const t of this.throwers) if (t.kind !== 'rocco') this.act(t, 'Wait');
  }

  // The water's on its way: it gushes in `ms`.
  coming(ms) {
    this.state = 'coming';
    this.waitMs = ms;
  }

  // ----- Each frame -----

  update(ms, cat) {
    const raft = this.platforms.steeredRaft;
    if (!raft) return;
    this.raftLook?.setPosition(raft.body.center.x, raft.body.top - RAFT_LOOK.top).setVisible(raft.body.enable);
    if (this.door && !this.door.locked && cat.body.left > this.door.inside && cat.body.bottom > this.door.bottom - this.door.h) this.lockDoor(cat);
    this.playTune(cat);
    // The water comes whether he's on the raft or not: he sees it rising round him, and gets on.
    // It gushes (seen in Sidi's scene, if one's playing), and rises once the camera's back on Pix.
    if (this.state === 'coming' && (this.waitMs -= ms) <= 0) {
      this.state = 'pouring';
      this.showPour(1);
      this.scene.audio.playSfx('splash');
    }
    if (this.state === 'pouring') {
      this.placePour(ms);
      if (!this.scene.shots.playing) {
        this.state = 'rising';
        this.ms = 0;
        this.hint(SHAFT_LINES.flood, 2000);
      }
    }
    // He's got out before the water's at the top: they stop throwing and run, there and then.
    if (this.state !== 'top' && outOfShaft(cat.body.center.x, this.def, TILE)) this.reachTop(SHAFT_LINES.escaped);
    if (this.state === 'rising') {
      this.ms += ms;
      const row = shaftWater(this.surface, this.def.top, this.ms);
      this.pool.surfaceY = row * TILE + FLOAT.ride; // as a pool carrying a raft has it (pools.js waterY)
      this.placePour(ms);
      if (row <= this.def.top) this.reachTop();
      else {
        this.throwing(ms, shaftProgress(this.surface, this.def.top, row), cat, raft);
        this.guard(ms, cat, raft);
      }
    }
    if (this.state !== 'rising') this.shouting(this.roccoT, ms);
    // The opening: Rocco holding the first stone up, then letting it go (INTRO).
    if (this.intro) {
      if (this.roccoT.held) this.holding(this.roccoT, ms, raft);
      else if (this.roccoT.throwMs > 0) this.roccoT.throwMs -= ms;
    }
    if (this.state === 'top') this.fleeing(ms);
    this.balloon?.update(ms);
    this.watchEscape(ms);
    this.fall(ms, cat, raft);
  }

  // ----- The stones -----
  // Each thrower walks to a spot, stops, lifts a stone over his head (the warning: its shadow under
  // it, where it'll land) and lets it drop straight down. Rocco follows Pix and lifts one every so
  // often; each helper, once they've come, runs in from the beam's right end with a stone to a spot
  // just to one side of Pix, and back for another. No two stones are let go too close together.
  throwing(ms, u, cat, raft) {
    const { everyMs, warnMs } = stonePace(u);
    this.sinceDrop += ms;
    // He calls his helpers as they come: the first ones, then the last.
    const helpers = helpersAt(u);
    if (helpers > this.helpersCame) {
      this.hint(this.helpersCame ? SHAFT_LINES.lastHelper : SHAFT_LINES.helpers, 1800);
      this.helpersCame = helpers;
      if (!this.roccoT.held) this.shout(this.roccoT);
    }
    for (const t of this.throwers) {
      if (t.held) { this.holding(t, ms, raft); continue; }
      if (t.throwMs > 0) { t.throwMs -= ms; continue; } // he's just let go: pleased with himself a moment
      if (t.kind === 'rocco') {
        if (this.shouting(t, ms) || this.laughing(t, ms)) continue;
        const was = t.look.x;
        t.look.x = roccoStep(t.look.x, throwStand(cat.x, t.look.x, this.minX, this.maxX), ms); // a little to one side, to throw at him
        const speed = Math.abs(t.look.x - was) / (ms / 1000);
        if (speed > THROWERS.walkAbove) t.look.setFlipX(t.look.x < was);
        else t.look.setFlipX(cat.x < t.look.x);
        this.act(t, speed > THROWERS.walkAbove ? 'Walk' : 'Stand');
        t.waitMs -= ms;
        if (t.waitMs <= 0) { t.waitMs = everyMs; this.lift(t, warnMs, raft, cat.x); }
      } else if (t.i < helpersAt(u)) {
        this.helping(t, ms, u, warnMs, cat, raft);
      }
    }
  }

  // A helper: waiting at the stone pile with a stone, in through the doorway and along the beam
  // with it, or back along the beam and out to the pile for another.
  helping(t, ms, u, warnMs, cat, raft) {
    const step = SHAFT.helpers.speed * (ms / 1000);
    if (t.state === 'pile') {
      this.act(t, 'Wait');
      t.waitMs -= ms;
      if (t.waitMs > 0) return;
      t.state = 'up';
      t.s = 0;
    }
    if (t.state === 'up' || t.state === 'down') {
      // Between the pile and the doorway: in with a stone on his shoulder (drawn in his frames), or out without.
      const up = t.state === 'up';
      t.s = Math.max(0, Math.min(this.wayLength, t.s + (up ? step : -step)));
      this.placeOnWay(t, t.s, up ? 1 : -1);
      this.act(t, up ? 'Carry' : 'Run');
      if (up && t.s >= this.wayLength) t.state = 'in';
      if (!up && t.s <= 0) {
        t.state = 'pile';
        t.look.setFlipX(false);
        t.waitMs = pileWait(u, (2 * this.wayLength) / SHAFT.helpers.speed * 1000);
      }
      return;
    }
    // Along the beam: in to where he throws at his spot by Pix (a little to one side of it), or back
    // to the doorway.
    this.act(t, t.state === 'in' ? 'Carry' : 'Run');
    const aim = helperAim(cat.x, t.i, this.minX, this.maxX);
    const target = t.state === 'in' ? throwStand(aim, t.look.x, this.minX, this.maxX) : this.inside;
    t.look.x += Math.max(-step, Math.min(step, target - t.look.x));
    t.look.setFlipX(target < t.look.x || (t.state === 'in' && Math.abs(target - t.look.x) < 1 && cat.x < t.look.x));
    if (Math.abs(target - t.look.x) > 1) return;
    if (t.state === 'in') {
      t.state = 'back';
      this.lift(t, warnMs, raft, aim);
    } else {
      t.state = 'down';
      t.s = this.wayLength;
    }
  }

  // A helper `s` px along the way from the pile (shaftDressing.js shaftWay route), facing the way
  // he goes (`dir`: 1 up it, -1 down).
  placeOnWay(t, s, dir) {
    const at = pointAlong(this.way.route, s);
    const apart = this.pileSpot(t) * Math.max(0, 1 - s / THROWERS.pileApart); // from his place at the pile
    t.look.setPosition(at.x + apart, at.y);
    t.look.setFlipX(at.dir * dir < 0);
  }

  // Where at the pile a helper waits (px from its middle): the two side by side.
  pileSpot(t) {
    return (t.i - (SHAFT.helpers.count - 1) / 2) * THROWERS.pileApart;
  }

  // He stops, turns to where he'll throw (`targetX`, px) and lifts a stone over his head (drawn in
  // his frames: the game's stone, where his is, shows as he lets it go); its shadow shows where
  // it'll land.
  lift(t, warnMs, raft, targetX) {
    const look = this.stoneLook().setVisible(Boolean(t.ch.hands)); // in his hands, if they're drawn empty
    if (Math.abs(targetX - t.look.x) > 1) t.look.setFlipX(targetX < t.look.x);
    this.act(t, 'Lift');
    const { x, y } = this.stoneAt(t);
    look.setPosition(x, y);
    const shadow = this.scene.add.ellipse(x, this.landY(x, raft), look.displayWidth * 1.2, 12, LOOK.shadow, 0.45).setDepth(DEPTH.shadow);
    t.held = { look, shadow, ms: warnMs, targetX };
    const { ms } = this.aimThrow(t.held, raft);
    this.scene.tweens.add({ targets: shadow, scaleX: { from: 0.4, to: 1 }, duration: warnMs + ms });
  }

  // Where the stone he's lifting is now: in his hands, frame by frame (his `hands`), for one drawn
  // with empty hands (Rocco); else over his head (`holds`), where it's drawn in his frames.
  stoneAt(t) {
    const { hands, holds } = t.ch;
    const lifting = t.look.anims.currentAnim?.key === t.ch.animKey('Lift');
    const frame = (t.look.anims.currentFrame?.index ?? 1) - 1;
    const at = hands ? (lifting ? hands.Lift[Math.min(frame, hands.Lift.length - 1)] : hands.Lift.at(-1)) : holds;
    return { x: t.look.x + (t.look.flipX ? -at.x : at.x), y: t.look.y - at.up };
  }

  // A held stone's throw, from his hands at its target (throwSpeed), and its shadow where its curve
  // comes down (arcLanding: on a shelf in its way, the raft or the water). Its speed and fall time.
  aimThrow(held, raft) {
    const { look, targetX } = held;
    const speed = throwSpeed(look.x, targetX, this.landY(targetX, raft) - look.y);
    const under = (this.def.beamRow + 1) * TILE; // the beam's no tiles to hit
    const hits = (x, y) => (y > under && this.scene.groundLayer.getTileAtWorldXY(x, y))
      || (raft.body.enable && x > raft.body.left && x < raft.body.right && y >= raft.body.top) || y >= this.pool.surfaceY;
    const land = arcLanding({ x: look.x, y: look.y }, speed, hits);
    held.shadow.setPosition(land.x, this.landY(land.x, raft));
    return speed;
  }

  // Holding it up, still; when the warning's over (and the last stone's far enough gone), he throws.
  holding(t, ms, raft) {
    const { held } = t;
    held.ms -= ms;
    if (t.ch.hands) { // up with his hands
      const { x, y } = this.stoneAt(t);
      held.look.setPosition(x, y);
    }
    const { vx, vy } = this.aimThrow(held, raft); // the raft's moving, the water rising
    if (held.ms > 0 || !dropAllowed(this.sinceDrop)) return;
    t.held = null;
    this.sinceDrop = 0;
    this.stones.push({ look: held.look.setVisible(true), shadow: held.shadow, vx, vy, ghostMs: 0, dustMs: 0 });
    this.act(t, 'Throw');
    t.throwMs = t.ch.animMs('Throw');
  }

  // A thrower plays an animation (data/adventure/rocco.js, ratHelper.js), unless he already is: one
  // that plays once stays on its last frame.
  act(t, name) {
    const key = t.ch.animKey(name);
    if (t.look.anims.currentAnim?.key !== key) t.look.play(key);
  }

  // Rocco shouts (his taunt, calling his helpers): standing, for THROWERS.shoutMs.
  shout(t) {
    t.shoutMs = THROWERS.shoutMs;
    t.look.setFlipX(false);
    this.act(t, 'Shout');
  }

  // A stone's hit Pix or the raft: Rocco laughs, if he's free to (not holding one up, not talking).
  laugh() {
    const t = this.roccoT;
    if (!t.ch.anims.Laugh || this.state !== 'rising' || t.held || t.shoutMs > 0 || t.throwMs > 0) return;
    t.laughMs = t.ch.animMs('Laugh');
    this.act(t, 'Laugh');
  }

  // Each frame while he laughs; then he stands. Whether he's laughing.
  laughing(t, ms) {
    if (!(t.laughMs > 0)) return false;
    t.laughMs -= ms;
    if (t.laughMs <= 0) this.act(t, 'Stand');
    return true;
  }

  // Each frame while he shouts; then he stands. Whether he's shouting.
  shouting(t, ms) {
    if (!(t.shoutMs > 0)) return false;
    t.shoutMs -= ms;
    if (t.shoutMs <= 0) this.act(t, 'Stand');
    return true;
  }

  // Where a stone at x lands: on a shelf if one's in its way, else on the raft if it's under it, else
  // on the water.
  landY(x, raft) {
    const over = raft.body.enable && x > raft.body.left && x < raft.body.right;
    const below = over ? raft.body.top + 4 : this.pool.surfaceY;
    for (let row = this.def.beamRow + 1; row * TILE < below; row++) {
      if (this.scene.groundLayer.getTileAtWorldXY(x, row * TILE)) return row * TILE + 4;
    }
    return below;
  }

  // Who says a line (SHAFT_LINES' `who`): Rocco, or Sidi.
  speaker(who) {
    return who === 'sidi' ? this.scene.sidi.sprite : this.roccoT.look;
  }

  // Sidi guarding Pix (SHAFT.guard): every so often, when she's free, she flies up and punches the
  // stone that would land on the raft or on him soonest, if she can reach it in time.
  guard(ms, cat, raft) {
    const sidi = this.scene.sidi;
    this.guardMs -= ms;
    if (this.guardMs > 0 || !sidi?.canGuard()) return;
    const onRaft = (x, y) => raft.body.enable && x > raft.body.left && x < raft.body.right && y >= raft.body.top;
    const onPix = (x, y) => x > cat.body.left && x < cat.body.right && y >= cat.body.top;
    const under = (this.def.beamRow + 1) * TILE;
    const onShelf = (x, y) => y > under && this.scene.groundLayer.getTileAtWorldXY(x, y);
    const free = this.stones.filter((s) => !s.guarded);
    const looks = free.map((s) => {
      const land = arcLanding({ x: s.look.x, y: s.look.y }, { vx: s.vx, vy: s.vy }, (x, y) => onShelf(x, y) || onRaft(x, y) || onPix(x, y) || y >= this.pool.surfaceY);
      const threat = !onShelf(land.x, land.y) && (onRaft(land.x, land.y) || onPix(land.x, land.y));
      return { threat, ms: land.ms, needMs: sidi.strikeMs({ x: s.look.x, y: s.look.y }) };
    });
    const i = guardPick(looks);
    if (i < 0) return;
    const stone = free[i];
    stone.guarded = true;
    this.guardMs = SHAFT.guard.everyMs;
    const alive = () => this.stones.includes(stone);
    sidi.smash(() => (alive() ? { x: stone.look.x, top: stone.look.y - stone.look.displayHeight / 2, middle: stone.look.y } : null), () => {
      if (!alive()) return false;
      this.shatter(stone);
      if (!this.saidSaved) { this.saidSaved = true; this.hint(SHAFT_LINES.saved, 1400); }
      return true;
    });
  }

  // Everyone back where they start: Rocco in the middle of his beam, his helpers off it, nothing held.
  resetThrowers() {
    for (const t of this.throwers) {
      for (const look of [t.held?.look, t.held?.shadow]) look?.destroy();
      t.held = null;
      t.throwMs = 0;
      t.shoutMs = 0;
      t.laughMs = 0;
      if (t.kind === 'rocco') {
        t.waitMs = SHAFT.stone.everyMs[0];
        this.act(t, 'Stand');
      } else {
        // At the stone pile, a stone each, waiting for Rocco's call.
        t.state = 'pile';
        t.waitMs = t.i * SHAFT.helpers.everyMs[0] * 0.5; // one after the other
        t.s = 0;
        t.flee = null;
        t.look.setVisible(true).setAlpha(1);
        this.placeOnWay(t, 0, 1);
        this.act(t, 'Wait');
      }
    }
    this.helpersCame = 0; // how many helpers he's called
    this.guardMs = SHAFT.guard.everyMs; // Sidi's first save comes a while after the water
    this.sinceDrop = Infinity;
  }

  // Each stone falls: on Pix, a heart; on the raft, a crack (the last breaks it); in the water, a splash.
  fall(ms, cat, raft) {
    const dt = ms / 1000;
    for (const stone of [...this.stones]) {
      const r = stone.look.displayWidth * 0.42; // a little inside its round edge
      stone.vy += SHAFT.stone.gravity * dt;
      stone.look.x += stone.vx * dt;
      stone.look.y += stone.vy * dt;
      stone.look.angle += 240 * dt;
      this.flying(stone, ms);
      const { x, y } = stone.look;
      const b = cat.body;
      if (x + r > b.left && x - r < b.right && y + r > b.top && y - r < b.bottom) {
        this.hurt(x);
        this.laugh();
        this.shatter(stone);
      } else if (raft.body.enable && y + r >= raft.body.top && x > raft.body.left && x < raft.body.right) {
        this.crack(raft, x);
        this.shatter(stone);
      } else if (this.scene.groundLayer.getTileAtWorldXY(x, y + r)) {
        this.shatter(stone); // on a shelf: it breaks (cover only once)
        this.hitShelf(x, y + r);
      } else if (y >= this.pool.surfaceY) {
        this.scene.pools.splash(this.pool, x, 'stoneSplash'); // the owner's recorded splash
        this.shatter(stone, false);
      }
    }
  }

  // A stone on the shelf at (x, y): cracked, or (its last) broken and falling.
  hitShelf(x, y) {
    const shelf = shelfAt(this.shelves, Math.floor(x / TILE), Math.floor(y / TILE));
    if (!shelf || shelf.hits >= SHAFT.shelfHits) return;
    shelf.hits++;
    const { scene } = this;
    scene.audio.playSfx('islandCrack');
    const look = shelf.picture;
    if (shelf.hits < SHAFT.shelfHits) {
      look?.setTint(SHELF.cracked);
      return;
    }
    // Gone: nothing to stand on, or to hide under.
    shelf.cells.forEach(([c, r]) => {
      scene.groundLayer.removeTileAt(c, r);
      scene.layout.tiles[r][c] = -1;
    });
    scene.audio.playSfx('islandBreak');
    this.burst(shelf.x + shelf.w / 2, shelf.y + 10, BITS.count);
    if (!look) return;
    const carry = () => this.carryDecor(shelf);
    scene.tweens.add({ targets: look, x: look.x + SHELF.shake, duration: SHELF.shakeMs / 4, yoyo: true, repeat: 1, onUpdate: carry,
      onComplete: () => scene.tweens.add({ targets: look, y: look.y + SHELF.fall, angle: (shelf.x < this.minX + TILE ? 1 : -1) * SHELF.spin, alpha: 0, duration: SHELF.fallMs, ease: 'Quad.easeIn', onUpdate: carry }) });
  }

  // A shelf's plants and vines kept on it as it shakes, turns and falls: each where it grew on it,
  // turned with it (`tilt`: AdventureAmbience sways it from there), and fading with it.
  carryDecor(shelf) {
    const look = shelf.picture;
    const turn = look.rotation, cos = Math.cos(turn), sin = Math.sin(turn);
    for (const d of shelf.decor ?? []) {
      const dx = d.startX - look.startX, dy = d.startY - look.startY;
      d.setPosition(look.x + dx * cos - dy * sin, look.y + dx * sin + dy * cos).setAlpha(look.alpha);
      d.tilt = look.angle;
    }
  }

  // Every shelf whole again, where it was (Pix is back at the checkpoint).
  mendShelves() {
    const { scene } = this;
    for (const shelf of this.shelves) {
      if (!shelf.hits) continue;
      shelf.hits = 0;
      shelf.tiles.forEach(({ index, map }, n) => {
        const [c, r] = shelf.cells[n];
        if (index >= 0 && !scene.groundLayer.getTileAt(c, r)) {
          const tile = scene.groundLayer.putTileAt(index, c, r);
          tile.setCollision(false, false, true, false, false); // an island: solid only on top
          tile.setVisible(!shelf.picture); // the picture is the shelf
        }
        scene.layout.tiles[r][c] = map;
      });
      const look = shelf.picture;
      if (!look) continue;
      scene.tweens.killTweensOf(look);
      look.setPosition(look.startX, look.startY).setAngle(0).setAlpha(1).clearTint();
      for (const d of shelf.decor ?? []) {
        d.setPosition(d.startX, d.startY).setAlpha(1);
        d.tilt = 0;
      }
    }
  }

  crack(raft, x) {
    const { scene } = this;
    this.laugh();
    this.hitsLeft = crackRaft(this.hitsLeft);
    scene.audio.playSfx('islandCrack');
    scene.effects.dust(x, raft.body.top, 5);
    if (this.hitsLeft === 0) {
      scene.audio.playSfx('islandBreak');
      this.hint(SHAFT_LINES.broke, 1600);
      this.platforms.breakRaft(raft);
      if (this.raftLook) this.burst(this.raftLook.x, this.raftLook.y + 20, BITS.count * 2);
      return;
    }
    if (this.raftLook) this.showRaft(SHAFT.raftHits - this.hitsLeft);
    else raft.setTint(LOOK.crack[SHAFT.raftHits - this.hitsLeft] ?? LOOK.crack.at(-1));
    const shaken = this.raftLook ?? raft;
    scene.tweens.add({ targets: shaken, angle: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => shaken.setAngle(0) });
    if (this.hitsLeft === 1) this.hint(SHAFT_LINES.cracked, 1400);
  }

  shatter(stone, dust = true) {
    if (dust) {
      this.scene.effects.dust(stone.look.x, stone.look.y, 4);
      this.burst(stone.look.x, stone.look.y, BITS.count);
    }
    stone.look.destroy();
    stone.shadow.destroy();
    this.stones.splice(this.stones.indexOf(stone), 1);
  }

  // A falling stone's trail and dust (FLY).
  flying(stone, ms) {
    const { scene } = this;
    const { look } = stone;
    stone.ghostMs -= ms;
    if (stone.ghostMs <= 0) {
      stone.ghostMs += FLY.ghostEveryMs;
      const ghost = (this.ghosts ??= []).pop() ?? scene.add.image(0, 0, look.texture.key).setDepth(DEPTH.stone - 0.01);
      ghost.setTexture(look.texture.key).setPosition(look.x, look.y).setAngle(look.angle).setScale(look.scaleX).setAlpha(FLY.ghostAlpha).setVisible(true);
      scene.tweens.add({ targets: ghost, alpha: 0, scale: look.scaleX * FLY.ghostShrink, duration: FLY.ghostMs,
        onComplete: () => this.ghosts.push(ghost.setVisible(false)) });
    }
    stone.dustMs -= ms;
    if (stone.dustMs <= 0) {
      stone.dustMs += FLY.dustEveryMs;
      this.dust ??= scene.add.particles(0, 0, 'fx-dot', {
        emitting: false, lifespan: FLY.dustMs, speedX: { min: -20, max: 20 }, speedY: { min: -40, max: -10 },
        scale: { start: FLY.dustScale[1], end: FLY.dustScale[0] }, alpha: { start: 0.7, end: 0 }, tint: FLY.dustTints,
      }).setDepth(DEPTH.stone - 0.02);
      this.dust.emitParticleAt(look.x + (Math.random() - 0.5) * look.displayWidth * 0.5, look.y - look.displayHeight * 0.3);
    }
  }

  // The water's at the top (or Pix is out of the shaft: `line`, what Rocco shouts): Rocco and his
  // helpers stop throwing, and run off along the beam and away; the water stops.
  reachTop(line = SHAFT_LINES.end) {
    this.state = 'top';
    if (this.pour) this.scene.tweens.add({ targets: Object.values(this.pour).filter(Boolean), alpha: 0, duration: POUR.fadeMs });
    for (const t of this.throwers) for (const look of [t.held?.look, t.held?.shadow]) look?.destroy();
    this.hint(line, 2600);
    // Everyone runs off: out the doorway, along their balcony to Rocco's balloon.
    for (const t of this.throwers) {
      t.held = null;
      t.shoutMs = 0; // no shout or laugh ends mid-run, standing him still
      t.laughMs = 0;
      t.throwMs = 0;
      t.flee = this.wayOut(t);
      t.fleeS = 0;
      t.leap = null;
      this.act(t, 'Run');
    }
    this.balloon?.expect(this.throwers.length);
    this.showEscape();
  }

  // The camera shows their getaway (ESCAPE), when there's a balloon to see.
  showEscape() {
    const { scene, balloon } = this;
    const rats = this.def.ratsBalcony;
    if (!balloon?.ready || !rats || scene.shots.playing) return;
    const from = (rats.cols[0] + rats.cols[1] + 1) / 2;
    scene.shots.play({ look: { col: from + (this.def.balloon.col - from) * ESCAPE.toward, row: rats.row }, panMs: ESCAPE.panMs, holdMs: 0 });
    this.escapeShot = scene.shots.hold(null, 0, () => { this.escapeShot = false; }, ESCAPE.zoom);
    this.escapeMs = 0;
  }

  // Each frame of it: over once the balloon's been rising long enough (or it's gone on too long).
  watchEscape(ms) {
    if (!this.escapeShot) return;
    this.escapeMs += ms;
    if (this.balloon.risingFor < ESCAPE.watchMs && this.escapeMs < ESCAPE.maxMs) return;
    this.escapeShot = false;
    this.scene.shots.release();
  }

  // A runner's way off (px points): from where he is, along the beam to the doorway (if he's still
  // inside), along their balcony to its end, by the balloon.
  wayOut(t) {
    const [inside, ...rest] = this.way.out;
    const here = { x: t.look.x, y: t.look.y };
    return here.x > inside.x + 1 ? [here, ...rest] : [here, inside, ...rest];
  }

  // Each frame at the top: the runners along their way off, and at its end off the balcony (LEAP),
  // till they're out of sight.
  fleeing(ms) {
    const dt = ms / 1000;
    for (const t of this.throwers) {
      if (!t.flee || !t.look.visible) continue;
      if (t.leap) {
        t.leap.vy += LEAP.gravity * dt;
        t.look.x += t.leap.vx * dt;
        t.look.y += t.leap.vy * dt;
        t.look.angle += LEAP.spin * dt * Math.sign(t.leap.vx);
        if (t.look.y - t.leap.fromY > LEAP.gone) t.look.setVisible(false);
        continue;
      }
      t.fleeS += SHAFT.rocco.run * dt;
      const at = pointAlong(t.flee, t.fleeS);
      t.look.setPosition(at.x, at.y).setFlipX(at.dir < 0);
      if (t.fleeS < pathLength(t.flee)) continue;
      if (this.balloon?.ready) { this.balloon.board(t); t.flee = null; } // into the basket: the balloon has him now
      else t.leap = { vx: SHAFT.rocco.run * (t.look.flipX ? -1 : 1), vy: LEAP.up, fromY: t.look.y };
    }
  }

  /** Pix is back at a checkpoint: unless it's done, the water's down again, the raft mended (the platforms put it back), and it all waits for him on the raft. */
  respawned() {
    if (this.state === 'top') return;
    this.state = 'still';
    if (this.levered) this.coming(SHAFT.restartMs); // the lever's turned: it comes again, in a moment
    this.ms = 0;
    this.pool.surfaceY = this.surface * TILE + FLOAT.ride;
    this.showPour(0);
    this.hitsLeft = SHAFT.raftHits;
    this.showRaft(0);
    this.resetThrowers();
    this.mendShelves();
    for (const stone of [...this.stones]) this.shatter(stone, false);
  }

  // ----- The look -----

  // The stone pile on Rocco's balcony (shaftDressing.js shaftWay), of the owner's stones (the
  // stand-in's, without them).
  makeWay() {
    const { scene, way } = this;
    const names = ['shaft-stone-big', 'shaft-stone-small'].map((n) => scene.art(n));
    for (const [dx, dy, big] of PILE) {
      const key = scene.textures.exists(names[big ? 0 : 1]) ? names[big ? 0 : 1] : STONE_KEY;
      scene.add.image(way.pile.x + dx, way.pile.y + dy, key).setOrigin(0.5, 1).setDepth(PILE_DEPTH);
    }
  }

  // The stone balcony outside the top doorways (shaftDressing.js shaftBalcony): what he stands on
  // is its tiles (hidden: level.hiddenTiles), the picture the owner's stones, corbels under them.
  // Rocco's balloon, tied off his balcony's end (level.shaft.balloon: its basket's rim's middle, in
  // tiles), its rope tied to the balcony's last stone.
  makeBalloon() {
    const { balloon, ratsBalcony: rats } = this.def;
    if (!balloon || !rats) return;
    this.balloon = new RoccoBalloon(this.scene, { x: balloon.col * TILE, y: balloon.row * TILE },
      { x: (rats.cols[1] + 1) * TILE - BALLOON_TIE.inset, y: rats.row * TILE + BALLOON_TIE.down });
  }

  makeBalcony() {
    for (const balcony of [this.def.balcony, this.def.ratsBalcony]) if (balcony) this.balconyLook(balcony);
  }

  balconyLook(balcony) {
    const { scene } = this;
    const key = scene.art(BALCONY.block);
    if (!scene.textures.exists(key)) {
      // The stand-in: a plain slab (Pix's stands on its tiles, Rocco's gang on this).
      const pillarW = 2 * TILE;
      const look = shaftBalcony(this.def, TILE, pillarW, TILE, balcony);
      scene.add.rectangle(look.left, look.y, look.right - look.left, BALCONY.slab, BALCONY.stone).setOrigin(0, 0)
        .setStrokeStyle(2, BALCONY.dark).setDepth(BALCONY.depth);
      return;
    }
    const { width: blockW, height: blockH } = scene.textures.get(key).getSourceImage();
    const look = shaftBalcony(this.def, TILE, scene.textures.get(scene.art('shaft-pillar')).getSourceImage().width, blockW, balcony);
    for (const x of look.blocks) scene.add.image(x, look.y, key).setOrigin(0, 0).setDepth(BALCONY.depth);
    const g = scene.add.graphics().setDepth(BALCONY.depth - 0.01);
    for (const x of look.corbels) {
      let y = look.y + blockH - 4; // up under the stones
      for (const [w, h] of BALCONY.steps) {
        g.fillStyle(BALCONY.dark).fillRoundedRect(x - w / 2 - 3, y - 1, w + 6, h + 4, 4);
        g.fillStyle(BALCONY.stone).fillRoundedRect(x - w / 2, y, w, h, 3);
        g.fillStyle(BALCONY.light).fillRect(x - w / 2 + 3, y + 2, w - 6, 3);
        y += h;
      }
    }
  }

  // The owner's tower (systems/adventure/shaftDressing.js): the brick wall, the pillars over the
  // ground's walls (their tiles hidden), the beam, the shelves over its islands (theirs hidden) and
  // the decorations.
  dress(level) {
    const { scene } = this;
    const art = (name) => scene.art(name);
    const sizes = {};
    for (const name of ['shaft-pillar', 'shaft-pillar-foot', 'shaft-beam-left', 'shaft-beam-middle', 'shaft-beam-right']) {
      const { width: w, height: h } = scene.textures.get(art(name)).getSourceImage();
      sizes[name] = { w, h };
    }
    const look = shaftDressing(level, sizes, TILE);
    const { wall, pillars, beam, shelves, decor } = look;
    scene.add.tileSprite(wall.x, wall.y, wall.w, wall.h, art('shaft-wall')).setOrigin(0, 0).setDepth(DEPTH.wall);
    for (const p of pillars) {
      const trunk = p.bottom - p.footH - p.top;
      const w = sizes['shaft-pillar'].w;
      scene.add.tileSprite(p.x, p.top, w, trunk, art('shaft-pillar')).setOrigin(0.5, 0).setDepth(DEPTH.pillar);
      scene.add.image(p.x, p.bottom, art('shaft-pillar-foot')).setOrigin(0.5, 1).setDepth(DEPTH.pillar);
      for (const [c, r] of p.cells) scene.groundLayer.getTileAt(c, r)?.setVisible(false); // the picture is the wall
    }
    scene.add.image(beam.left, beam.y, art('shaft-beam-left')).setOrigin(0, 0).setDepth(DEPTH.beam);
    scene.add.tileSprite(beam.middle.x, beam.y, beam.middle.w, sizes['shaft-beam-middle'].h, art('shaft-beam-middle')).setOrigin(0, 0).setDepth(DEPTH.beam);
    scene.add.image(beam.right, beam.y, art('shaft-beam-right')).setOrigin(0, 0).setDepth(DEPTH.beam);
    shelves.forEach((shelf, i) => {
      const picture = scene.add.image(shelf.x + shelf.w / 2, shelf.y, art('shaft-shelf')).setOrigin(0.5, 0).setDepth(DEPTH.beam);
      if (picture.width > shelf.w) picture.setScale(shelf.w / picture.width); // never bigger than drawn
      Object.assign(picture, { startX: picture.x, startY: picture.y }); // where it's mended to
      this.shelves[i].picture = picture;
      // The plants and vines growing on it (the scene's decoration): they fall with it.
      this.shelves[i].decor = (scene.decor ?? []).filter((d) => onShelf(shelf, d, TILE));
      for (const d of this.shelves[i].decor) Object.assign(d, { startX: d.x, startY: d.y });
      for (const [c, r] of shelf.cells) scene.groundLayer.getTileAt(c, r)?.setVisible(false);
    });
    for (const d of decor) {
      if (!scene.textures.exists(art(d.name))) continue;
      scene.add.image(d.x, d.y, art(d.name)).setOrigin(0.5, 0).setFlipX(d.flip).setDepth(d.front ? DEPTH.front : DEPTH.decor);
    }
    if (this.def.front) this.dressFront(sizes);
  }

  // The tower's front, outside (shaftDressing.js towerFront), when its inside is a room of its own:
  // its wall, pillars, decorations and open door, all behind Pix (he walks in front of it, to its
  // door, AdventureDoors).
  dressFront(sizes) {
    const { scene } = this;
    const art = (name) => scene.art(name);
    const front = towerFront(this.def.front, sizes, TILE);
    const { wall, pillars, door, decor } = front;
    scene.add.tileSprite(wall.x, wall.y, wall.w, wall.h, art('shaft-wall')).setOrigin(0, 0).setDepth(FRONT_DEPTH.wall);
    for (const d of decor) {
      if (!scene.textures.exists(art(d.name))) continue;
      scene.add.image(d.x, d.y, art(d.name)).setOrigin(0.5, 0).setFlipX(d.flip).setDepth(d.front ? FRONT_DEPTH.ivy : FRONT_DEPTH.decor);
    }
    for (const p of pillars) {
      scene.add.tileSprite(p.x, p.top, sizes['shaft-pillar'].w, p.bottom - p.footH - p.top, art('shaft-pillar')).setOrigin(0.5, 0).setDepth(FRONT_DEPTH.pillar);
      scene.add.image(p.x, p.bottom, art('shaft-pillar-foot')).setOrigin(0.5, 1).setDepth(FRONT_DEPTH.pillar);
      for (const [c, r] of p.cells) scene.groundLayer.getTileAt(c, r)?.setVisible(false); // the picture is the wall
    }
    // Its door, open: the dark way in, under its arch (the owner's door, seen from the front).
    if (!scene.textures.exists(art(DOOR.arch))) return;
    scene.add.image(door.x, door.bottom, art(DOOR.dark)).setOrigin(0.5, 1).setDepth(FRONT_DEPTH.door);
    scene.add.image(door.x, door.bottom, art(DOOR.arch)).setOrigin(0.5, 1).setDepth(FRONT_DEPTH.door + 0.01);
  }

  // The owner's raft, over the platform's (hidden, still there: it's what he stands on).
  makeRaft() {
    const { scene } = this;
    const raft = this.platforms.steeredRaft;
    if (!raft || !scene.textures.exists(scene.art(RAFT_LOOK.art[0]))) return;
    raft.setAlpha(0);
    this.raftLook = scene.add.image(raft.body.center.x, raft.body.top - RAFT_LOOK.top, scene.art(RAFT_LOOK.art[0])).setOrigin(0.5, 0).setDepth(DEPTH.raft);
    this.showRaft(0);
  }

  // The raft's picture after `hits` hits, and what he stands on as long as it (shorter as it cracks).
  showRaft(hits) {
    if (!this.raftLook) return;
    this.raftLook.setTexture(this.scene.art(RAFT_LOOK.art[Math.min(hits, RAFT_LOOK.art.length - 1)])).setAngle(0);
    const raft = this.platforms.steeredRaft;
    this.platforms.narrowRaft(raft, Math.min(raft.steered.width, this.raftLook.width - 2 * RAFT_LOOK.inset));
  }

  // A stone: the owner's, big or small, or the stand-in.
  // A stone's picture: the owner's big stone, as big as the one drawn in Rocco's and his helpers'
  // paws (it takes over from theirs as they let go), or the stand-in.
  stoneLook() {
    const { scene } = this;
    const names = ['shaft-stone-big'].map((n) => scene.art(n)).filter((key) => scene.textures.exists(key));
    const key = names.length ? names[Math.floor(Math.random() * names.length)] : STONE_KEY;
    return scene.add.image(0, 0, key).setDepth(DEPTH.stone);
  }

  // Bits of rock (the owner's) flying apart from (x, y), falling and fading.
  burst(x, y, count) {
    const { scene } = this;
    if (!scene.textures.exists(scene.art('shaft-bit-1'))) return;
    for (let i = 0; i < count; i++) {
      const bit = scene.add.image(x, y, scene.art(`shaft-bit-${1 + Math.floor(Math.random() * SHAFT_BITS)}`)).setDepth(DEPTH.stone);
      const dx = (Math.random() * 2 - 1) * BITS.spread;
      scene.tweens.add({ targets: bit, x: x + dx, duration: BITS.ms });
      scene.tweens.add({ targets: bit, y: y - BITS.rise * Math.random(), duration: BITS.ms * 0.35, ease: 'Quad.easeOut', yoyo: false,
        onComplete: () => scene.tweens.add({ targets: bit, y: y + BITS.rise * 2, alpha: 0, duration: BITS.ms * 0.65, ease: 'Quad.easeIn', onComplete: () => bit.destroy() }) });
      scene.tweens.add({ targets: bit, angle: dx * 6, duration: BITS.ms });
    }
  }

  // Stand-ins, until the owner's art: the tower's inside, a dark wall of stone blocks behind the
  // shaft, from Rocco's beam to its foot.
  drawWall(c0, c1, bottomRow) {
    const left = c0 * TILE, right = (c1 + 1) * TILE, top = this.def.beamRow * TILE, bottom = (bottomRow + 1) * TILE;
    const g = this.scene.add.graphics().setDepth(DEPTH.wall);
    g.fillStyle(LOOK.wall).fillRect(left, top, right - left, bottom - top);
    g.lineStyle(2, LOOK.brick, 0.8);
    for (let y = top, row = 0; y < bottom; y += TILE / 2, row++) {
      g.lineBetween(left, y, right, y);
      for (let x = left + (row % 2 ? TILE / 2 : 0); x < right; x += TILE) g.lineBetween(x, y, x, y + TILE / 2);
    }
  }

  // Rocco's beam: a wooden beam across the shaft's top, on ropes up out of sight.
  drawBeam(c0, c1) {
    const g = this.scene.add.graphics().setDepth(DEPTH.beam);
    const x = c0 * TILE, w = (c1 - c0 + 1) * TILE, y = this.def.beamRow * TILE;
    g.lineStyle(4, LOOK.rope);
    for (const rx of [x + TILE, x + w - TILE]) g.lineBetween(rx, y - 6 * TILE, rx, y);
    g.fillStyle(LOOK.beam).fillRect(x, y, w, 22);
    g.fillStyle(LOOK.beamDark).fillRect(x, y + 16, w, 6);
  }
}

// The stone, until the owner's art is there: a rough grey stone.
function makeStoneStandIn(scene) {
  if (!scene.textures.exists(STONE_KEY)) {
    const s = SHAFT.stone.size;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(LOOK.stoneDark).fillCircle(s / 2, s / 2 + 2, s / 2 - 2);
    g.fillStyle(LOOK.stone).fillCircle(s / 2 - 2, s / 2, s / 2 - 4);
    g.fillStyle(0xb3aa9c).fillCircle(s / 2 - 8, s / 2 - 8, 6);
    g.generateTexture(STONE_KEY, s, s);
    g.destroy();
  }
}
