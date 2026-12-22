// When the Storm Owl makes its sounds (the owner's plan: its effects from the game's own sounds,
// data/adventure/sounds.js; its voice recorded, data/adventure/voices.js). Plain code: update() is given
// its flight each frame (systems/adventure/owlFlight.js) and says what to play: a list of
// { voice: a name in VOICES.owl } or { sfx: a name in SOUNDS }, each with its volume (0 to 1).
// Far away in the background it's quieter.
//
// Its voice: a shout before every attack and at the cat as it taunts him; a punch, then an angry cry,
// when he hits it;
// a shocked cry as it's beaten (a thump as it lands on its back, its sheepish mumble as it sits up); cackling as it shows off
// (zooming, looping, taunting); its laugh, fume or embarrassment after an attack; "found you!" when it
// spies him; a hoot now and then as it trails far behind.
// Its effects: its storm's whoosh up, each wave's rush of feathers, and each one exploding as it
// lands (the owner's wish: so does each rocket); a crash as its missed dive slams into the ground, a rockier one as its charge hits a stone; wing beats while it hovers near (its flips round are silent: the owner's choice), a
// whoosh as it zooms or comes forward, its loop's whirl; its feathers' wind-up, throw and thunk into
// the ground; its guns' draw, each rocket's launch and burst, the smoke it blows; its charge's growl
// and rush.

// Its sounds' numbers: how much quieter far away (a share); its hoot (seconds between, at least and
// at most); its wing beats near (seconds between); how loud some are (a share: the many small ones
// quieter).
export const OWL_SOUNDS = {
  far: 0.5,
  hootS: [9, 15],
  flapS: 0.55,
  volume: { flap: 0.5, stick: 0.7, boom: 0.85, hoot: 0.75, punch: 1, crash: 1, blast: 0.7 },
};

// Its voices for its feelings after an attack.
const FEELINGS = { laugh: 'laugh', fume: 'fume', embarrassed: 'embarrassed' };
// Effects for its flight's events.
const EVENTS = { feathers: 'owlFeathersThrow', rain: 'owlFeatherRain', rise: 'owlWhoosh', stick: 'owlFeatherStick', draw: 'owlGunsDraw', fire: 'owlRocketLaunch', boom: 'owlRocketBoom', blow: 'owlGunsBlow' };
// Effects (or voices) as it starts a move.
const MOVES = { featherWindup: { sfx: 'owlFeathersWindup' }, ramWindup: { sfx: 'owlRamWindup' }, ram: { sfx: 'owlRamCharge' }, shout: { voice: 'shout' }, cackle: { voice: 'cackle' }, hurtRage: { voice: 'angry' } };
// Whooshes as it starts some behaviours.
const WHOOSH = { zoom: 'owlWhoosh', overtake: 'owlWhoosh', retreat: 'owlWhoosh', loop: 'owlLoop', pass: 'owlWhoosh' };

export class OwlSounds {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.last = { state: null, move: null };
    this.untilHoot = this.between(OWL_SOUNDS.hootS);
    this.untilFlap = 0;
  }

  between([least, most]) { return least + (most - least) * this.random(); }

  // What to play now, as it flies on by `seconds` (f: its flight's update).
  update(seconds, f) {
    const S = OWL_SOUNDS, V = S.volume, cues = [];
    const near = f.far ? S.far : 1;
    const play = (cue, volume = 1) => cues.push({ ...cue, volume: volume * near });
    let stuck = false, blasted = false; // one a frame, however many feathers land at once (a storm's row)
    for (const e of f.events) {
      // A storm feather explodes as it lands (the owner's wish); a thrown one thunks.
      if (e.type === 'stick' && e.storm) { if (!blasted) play({ sfx: 'owlFeatherBlast' }, V.blast); blasted = true; continue; }
      if (e.type === 'stick') { if (stuck) continue; stuck = true; }
      if (e.type === 'react' && FEELINGS[e.mood]) play({ voice: FEELINGS[e.mood] });
      if (e.type === 'found') play({ voice: 'foundYou' });
      if (e.type === 'defeated') play({ voice: 'defeated' });
      if (e.type === 'thud') play({ sfx: 'boom' }, V.boom);
      // Its missed dive crashing into the ground (not its fall when beaten: that has its own thump).
      if (e.type === 'crash' && e.into === 'ground' && !f.events.some((o) => o.type === 'thud')) play({ sfx: 'owlGroundCrash' }, V.crash);
      // Its charge crashing into a stone.
      if (e.type === 'crash' && e.into === 'stone') play({ sfx: 'owlStoneCrash' }, V.crash);
      if (e.type === 'hurt') play({ sfx: 'owlPunch' }, V.punch);
      if (EVENTS[e.type]) play({ sfx: EVENTS[e.type] }, e.type === 'stick' ? V.stick : e.type === 'boom' ? V.boom : 1);
    }
    // A new move, a new behaviour (a cackle once as its show begins, not on every loop of it).
    if (f.move !== this.last.move && MOVES[f.move]) play(MOVES[f.move]);
    if (f.state !== this.last.state && WHOOSH[f.state]) play({ sfx: WHOOSH[f.state] });
    // Coming forward: a whoosh as it leaves its call and grows.
    if (f.state === 'come' && this.last.move === 'shout' && f.move !== 'shout') play({ sfx: 'owlWhoosh' });
    // Trailing far behind: a hoot now and then.
    this.untilHoot -= seconds;
    if (f.state === 'trail' && this.untilHoot <= 0) { play({ voice: 'hoot' }, V.hoot); this.untilHoot = this.between(S.hootS); }
    // Hovering near: its wing beats.
    this.untilFlap -= seconds;
    if (!f.far && f.move === 'fly' && this.untilFlap <= 0) { play({ sfx: 'owlFlap' }, V.flap); this.untilFlap = S.flapS; }
    this.last = { state: f.state, move: f.move };
    return cues;
  }
}
