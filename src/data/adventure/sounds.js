// The adventure's own sound effects, in the same layers as data/sounds.js (which takes them in), so
// audio.playSfx plays them by name. Each crate of rounds sounds like what's in it, so the player
// hears what they picked up (the crate's sound is named in data/adventure/ammo.js). The story's
// sounds (the wizard's book) are played at their times by systems/adventure/storySounds.js.

export const ADVENTURE_SOUNDS = {
  // Sidi's air strike landing (data/adventure/sidi.js SIDI_STRIKE): a quick, light punch, smaller and
  // brighter than the owl's, a little "whap" and a puff of air.
  sidiPunch: [
    { kind: 'noise', filter: 'highpass', cutoff: 3200, duration: 0.025, gain: 0.45, attack: 0.001 },
    { wave: 'sine', from: 240, to: 80, duration: 0.14, gain: 0.45, attack: 0.002 },
    { kind: 'noise', filter: 'bandpass', cutoff: 1500, sweepTo: 600, q: 1.2, duration: 0.08, gain: 0.6, attack: 0.002 },
    { kind: 'noise', filter: 'highpass', at: 0.04, cutoff: 4200, sweepTo: 2600, duration: 0.15, gain: 0.06, attack: 0.02 },
  ],
  // Standard rounds: a metal click-clack, like loading the gun, and a little chime.
  ammoStandard: [
    { kind: 'noise', filter: 'bandpass', cutoff: 3200, q: 4, duration: 0.03, gain: 0.4 },
    { wave: 'square', from: 1800, to: 1200, duration: 0.025, gain: 0.08, cutoff: 4000 },
    { kind: 'noise', filter: 'bandpass', at: 0.09, cutoff: 2200, sweepTo: 1400, q: 3, duration: 0.06, gain: 0.45 },
    { wave: 'sine', at: 0.09, from: 180, to: 120, duration: 0.08, gain: 0.3 },
    { wave: 'triangle', at: 0.17, from: 1319, duration: 0.12, gain: 0.14 },
  ],
  // Explosive rounds: a heavy thump, then a fizzing fuse.
  ammoExplosive: [
    { wave: 'sine', from: 110, to: 45, duration: 0.3, gain: 0.6 },
    { kind: 'noise', filter: 'lowpass', cutoff: 900, sweepTo: 200, duration: 0.18, gain: 0.35 },
    { kind: 'noise', filter: 'highpass', at: 0.08, cutoff: 5000, duration: 0.35, gain: 0.12 },
    { wave: 'triangle', at: 0.16, from: 523, duration: 0.1, gain: 0.14 },
    { wave: 'triangle', at: 0.24, from: 784, duration: 0.14, gain: 0.14 },
  ],
  // Laser rounds: a rising electric zip, and a bright ping.
  ammoLaser: [
    { wave: 'sine', from: 300, to: 2400, duration: 0.22, gain: 0.22, attack: 0.02 },
    { wave: 'sawtooth', from: 600, to: 3000, duration: 0.22, gain: 0.07, cutoff: 5000 },
    { wave: 'triangle', at: 0.22, from: 1760, duration: 0.18, gain: 0.2 },
    { wave: 'triangle', at: 0.26, from: 2637, duration: 0.14, gain: 0.1 },
  ],
  // Freeze rounds: a crystal chime running up, with a little crackle of frost.
  ammoFreeze: [
    { wave: 'sine', from: 1568, duration: 0.09, gain: 0.18 },
    { wave: 'sine', at: 0.06, from: 2093, duration: 0.09, gain: 0.16 },
    { wave: 'sine', at: 0.12, from: 2637, duration: 0.2, gain: 0.16 },
    { kind: 'noise', filter: 'highpass', cutoff: 6000, duration: 0.3, gain: 0.1, attack: 0.04 },
  ],
  // An enemy frozen: a crackle of ice forming, and a cold low note.
  freeze: [
    { kind: 'noise', filter: 'bandpass', cutoff: 4500, sweepTo: 2500, q: 2, duration: 0.25, gain: 0.3 },
    { wave: 'sine', from: 900, to: 600, duration: 0.3, gain: 0.14 },
  ],
  // Ice shattering: a bright glassy crash.
  shatter: [
    { kind: 'noise', filter: 'highpass', cutoff: 3000, sweepTo: 7000, duration: 0.28, gain: 0.45 },
    { wave: 'triangle', from: 2400, to: 1200, duration: 0.18, gain: 0.14 },
    { wave: 'triangle', at: 0.05, from: 3100, to: 1800, duration: 0.15, gain: 0.1 },
  ],
  // The cave's monster chest (data/adventure/mimic.js) waking: its old lid creaking up, and a low growl.
  chestWake: [
    { wave: 'sawtooth', from: 170, to: 420, duration: 0.3, gain: 0.07, attack: 0.03, cutoff: 1800 },
    { kind: 'noise', filter: 'bandpass', cutoff: 900, sweepTo: 1700, q: 6, duration: 0.3, gain: 0.22, attack: 0.02 },
    { wave: 'sawtooth', at: 0.24, from: 95, to: 62, duration: 0.32, gain: 0.2, attack: 0.03, cutoff: 700 },
  ],
  // And its bite: the lid slamming on its teeth, wood and metal.
  chestSnap: [
    { kind: 'noise', filter: 'bandpass', cutoff: 1500, q: 1.2, duration: 0.05, gain: 0.55, attack: 0.001 },
    { wave: 'square', from: 210, to: 90, duration: 0.09, gain: 0.2, attack: 0.001, cutoff: 1600 },
    { wave: 'triangle', at: 0.01, from: 1500, to: 900, duration: 0.07, gain: 0.12, attack: 0.001 },
  ],
  // The cave's bat-dragon, before it dives (data/adventure/birds.js): higher and quicker than the pterodactyl's,
  // two thin squeaks and a hiss.
  batScreech: [
    { wave: 'sawtooth', from: 1900, to: 3300, duration: 0.09, gain: 0.08, attack: 0.008, cutoff: 6500 },
    { wave: 'sawtooth', at: 0.13, from: 2300, to: 3700, duration: 0.09, gain: 0.09, attack: 0.008, cutoff: 6500 },
    { wave: 'square', at: 0.24, from: 3300, to: 1300, duration: 0.24, gain: 0.05, cutoff: 5000 },
    { kind: 'noise', filter: 'bandpass', at: 0.2, cutoff: 4200, sweepTo: 2200, q: 1.5, duration: 0.3, gain: 0.16, attack: 0.02 },
  ],
  // The cave's resonance crystal (data/adventure/resonance.js) filling with sound: a glassy hum, rising.
  resonanceFill: [
    { wave: 'sine', from: 220, to: 440, duration: 0.85, gain: 0.16, attack: 0.5 },
    { wave: 'triangle', from: 660, to: 1320, duration: 0.85, gain: 0.06, attack: 0.6 },
  ],
  // And ringing: a big, clear crystal bell, with a deep push of air under it.
  resonanceRing: [
    { wave: 'sine', from: 523, duration: 1.1, gain: 0.34, attack: 0.002 },
    { wave: 'sine', from: 1245, duration: 0.8, gain: 0.16, attack: 0.002 },
    { wave: 'sine', from: 2093, duration: 0.45, gain: 0.1, attack: 0.002 },
    { wave: 'sine', from: 130, to: 55, duration: 0.35, gain: 0.45, attack: 0.004 },
    { kind: 'noise', filter: 'bandpass', cutoff: 900, sweepTo: 300, q: 0.8, duration: 0.3, gain: 0.2, attack: 0.01 },
  ],
  // Fire rounds: a whoosh of flame catching, and a crackle.
  ammoFire: [
    { kind: 'noise', filter: 'bandpass', cutoff: 600, sweepTo: 2400, q: 0.8, duration: 0.3, gain: 0.45, attack: 0.03 },
    { kind: 'noise', filter: 'highpass', at: 0.18, cutoff: 3500, duration: 0.25, gain: 0.12 },
    { wave: 'triangle', at: 0.2, from: 659, duration: 0.1, gain: 0.14 },
    { wave: 'triangle', at: 0.28, from: 988, duration: 0.14, gain: 0.14 },
  ],
  // An enemy catching fire: a low "whoomp".
  ignite: [
    { kind: 'noise', filter: 'lowpass', cutoff: 500, sweepTo: 1800, duration: 0.22, gain: 0.4, attack: 0.02 },
    { wave: 'sine', from: 140, to: 220, duration: 0.18, gain: 0.25 },
  ],
  // The pterodactyl's screech, its warning before a dive (data/adventure/birds.js): a harsh squawk
  // that shoots up, warbles, and falls away, with a raspy breath under it, about half a second, so
  // it's over before the dive (and its whoosh) begins. Two voices a little apart make it rough.
  pteroScreech: [
    { wave: 'sawtooth', from: 900, to: 2300, duration: 0.08, gain: 0.1, attack: 0.01, cutoff: 5200 },
    { wave: 'square', from: 960, to: 2460, duration: 0.08, gain: 0.05, attack: 0.01, cutoff: 4200 },
    { wave: 'sawtooth', at: 0.07, from: 2300, to: 1700, duration: 0.12, gain: 0.11, cutoff: 5200 },
    { wave: 'square', at: 0.07, from: 2460, to: 1820, duration: 0.12, gain: 0.05, cutoff: 4200 },
    { wave: 'sawtooth', at: 0.17, from: 2050, to: 1500, duration: 0.1, gain: 0.1, cutoff: 5000 },
    { wave: 'sawtooth', at: 0.26, from: 1850, to: 650, duration: 0.24, gain: 0.1, cutoff: 4200 },
    { wave: 'square', at: 0.26, from: 1980, to: 700, duration: 0.24, gain: 0.045, cutoff: 3400 },
    { kind: 'noise', filter: 'bandpass', cutoff: 2800, sweepTo: 1500, q: 2, duration: 0.45, gain: 0.22, attack: 0.02 },
  ],
  // A mace swinging through the bottom of its swing: a heavy whoosh of air, rising and falling.
  maceWhoosh: [
    { kind: 'noise', filter: 'bandpass', cutoff: 280, sweepTo: 900, q: 1.2, duration: 0.38, gain: 0.5, attack: 0.14 },
    { wave: 'sine', from: 95, to: 60, duration: 0.3, gain: 0.18, attack: 0.08 },
  ],
  // A mace at the end of its swing: the chain creaking under the weight.
  // The cat's claw swipe (the owner's wish, 2026-11-29: "shooh", his paw cutting the air, not a
  // "pew"): a quick swish of air, rising as his paw sweeps through and falling away, a breathy hiss
  // over it. Every swipe makes it.
  clawSwish: [
    { kind: 'noise', filter: 'bandpass', cutoff: 700, sweepTo: 2600, q: 1.4, duration: 0.17, gain: 0.42, attack: 0.05 },
    { kind: 'noise', filter: 'highpass', cutoff: 3200, sweepTo: 1800, at: 0.05, duration: 0.13, gain: 0.16, attack: 0.03 },
  ],
  // ...and when it strikes something: a sharp scratch and a soft thud under it.
  clawHit: [
    { kind: 'noise', filter: 'bandpass', cutoff: 3600, sweepTo: 1300, q: 3, at: 0.06, duration: 0.09, gain: 0.38 },
    { kind: 'noise', filter: 'lowpass', cutoff: 600, at: 0.06, duration: 0.08, gain: 0.3 },
  ],
  // The squirrel's throw: a quick, light swish of air.
  acornThrow: [
    { kind: 'noise', filter: 'bandpass', cutoff: 1800, sweepTo: 3600, q: 2, duration: 0.12, gain: 0.25 },
  ],
  // The elf archer's shot: the bowstring's low twang, and the arrow's quick hiss away.
  bowShot: [
    { wave: 'triangle', from: 220, to: 150, duration: 0.14, gain: 0.22, attack: 0.002 },
    { kind: 'noise', filter: 'bandpass', cutoff: 2400, sweepTo: 4200, q: 3, at: 0.02, duration: 0.14, gain: 0.16 },
  ],
  maceCreak: [
    { wave: 'sawtooth', from: 430, to: 370, duration: 0.2, gain: 0.05, cutoff: 1400, attack: 0.03 },
    { kind: 'noise', filter: 'bandpass', cutoff: 2600, q: 6, duration: 0.16, gain: 0.07 },
  ],
  // The stone guardian waking: a deep grinding roar, and stone cracking.
  guardianRoar: [
    { wave: 'sawtooth', from: 70, to: 48, duration: 1.1, gain: 0.32, cutoff: 420, attack: 0.15 },
    { wave: 'sine', from: 55, to: 38, duration: 1.2, gain: 0.4, attack: 0.1 },
    { kind: 'noise', filter: 'lowpass', cutoff: 700, sweepTo: 250, duration: 1, gain: 0.3, attack: 0.2 },
    { kind: 'noise', filter: 'bandpass', at: 0.1, cutoff: 2200, q: 3, duration: 0.25, gain: 0.18 },
  ],
  // Falling into water: a splash.
  splash: [
    { kind: 'noise', filter: 'lowpass', cutoff: 2600, sweepTo: 600, duration: 0.4, gain: 0.5, attack: 0.01 },
    { kind: 'noise', filter: 'highpass', at: 0.05, cutoff: 4000, duration: 0.3, gain: 0.15 },
    { wave: 'sine', from: 300, to: 120, duration: 0.2, gain: 0.2 },
  ],
  // Magic: the wizard's book glowing out of its shelf, a rising sparkle of bells over a shimmer.
  storyMagic: [
    { wave: 'sine', from: 523, to: 1047, duration: 0.9, gain: 0.07, attack: 0.25 },
    { kind: 'noise', filter: 'highpass', cutoff: 6000, duration: 0.9, gain: 0.05, attack: 0.25 },
    { wave: 'triangle', from: 1047, duration: 0.35, gain: 0.1 },
    { wave: 'triangle', at: 0.08, from: 1319, duration: 0.35, gain: 0.1 },
    { wave: 'triangle', at: 0.16, from: 1568, duration: 0.35, gain: 0.1 },
    { wave: 'triangle', at: 0.24, from: 2093, duration: 0.5, gain: 0.09 },
  ],
  // The same magic going back: the book flying home to its shelf, the bells falling.
  storyMagicBack: [
    { wave: 'sine', from: 1047, to: 523, duration: 0.9, gain: 0.06, attack: 0.1 },
    { kind: 'noise', filter: 'highpass', cutoff: 6000, duration: 0.7, gain: 0.04, attack: 0.1 },
    { wave: 'triangle', from: 2093, duration: 0.3, gain: 0.08 },
    { wave: 'triangle', at: 0.08, from: 1568, duration: 0.3, gain: 0.08 },
    { wave: 'triangle', at: 0.16, from: 1319, duration: 0.3, gain: 0.08 },
    { wave: 'triangle', at: 0.24, from: 1047, duration: 0.45, gain: 0.08 },
  ],
  // A fish leaping out of the water (data/adventure/fish.js): small and light, as fish leap often.
  // A quick bright spray, and the "bloop" of a bubble (water's own note: a sine sliding quickly up).
  fishLeap: [
    { kind: 'noise', filter: 'bandpass', cutoff: 2600, sweepTo: 1300, q: 1.4, duration: 0.13, gain: 0.16, attack: 0.005 },
    { wave: 'sine', from: 520, to: 1150, duration: 0.05, gain: 0.12, attack: 0.004 },
    { kind: 'noise', filter: 'highpass', at: 0.04, cutoff: 5000, duration: 0.12, gain: 0.05 },
  ],
  // A swimming stroke: a soft whoosh of water and two small bubbles.
  swimStroke: [
    { kind: 'noise', filter: 'bandpass', cutoff: 900, sweepTo: 500, q: 1.2, duration: 0.18, gain: 0.12, attack: 0.02 },
    { wave: 'sine', at: 0.04, from: 420, to: 900, duration: 0.05, gain: 0.07, attack: 0.004 },
    { wave: 'sine', at: 0.12, from: 600, to: 1200, duration: 0.04, gain: 0.05, attack: 0.003 },
  ],
  // A fish diving back in: a "plop", a lower bubble note with a soft splash, then a tiny bubble.
  fishDive: [
    { wave: 'sine', from: 330, to: 880, duration: 0.07, gain: 0.16, attack: 0.004 },
    { kind: 'noise', filter: 'lowpass', cutoff: 1900, sweepTo: 700, duration: 0.16, gain: 0.14, attack: 0.005 },
    { wave: 'sine', at: 0.08, from: 760, to: 1500, duration: 0.035, gain: 0.06, attack: 0.003 },
  ],

  // ----- The Storm Owl's (systems/adventure/owlSounds.js says when): soft, feathery, cartoon; its voice is
  // recorded (data/adventure/voices.js). Their loudness measured (RMS over their sounding part) and set
  // by their part: its big moments (shot, burst) about -21 dB, its attacks' tells and whooshes -24 to
  // -26, its small touches (flaps, breath) -28 to -30, never peaking past -2 dB; the game's own
  // sounds are -16 to -28, its voices -19.
  // A wing beat: a soft whoomp of air through feathers.
  owlFlap: [
    { kind: 'noise', filter: 'lowpass', cutoff: 900, sweepTo: 280, duration: 0.14, gain: 0.424, attack: 0.025 },
    { wave: 'sine', from: 120, to: 80, duration: 0.1, gain: 0.154, attack: 0.02 },
  ],
  // Zooming past, or swooping forwards out of the background: a feathery whoosh rising and falling.
  owlWhoosh: [
    { kind: 'noise', filter: 'bandpass', cutoff: 380, sweepTo: 1900, q: 0.9, duration: 0.65, gain: 1.118, attack: 0.22 },
    { kind: 'noise', filter: 'lowpass', at: 0.1, cutoff: 700, sweepTo: 250, duration: 0.5, gain: 0.532, attack: 0.1 },
  ],
  // Its loop-the-loop: a whirl of air, round and round.
  owlLoop: [
    { kind: 'noise', filter: 'bandpass', cutoff: 500, sweepTo: 1600, q: 1.2, duration: 0.55, gain: 1.005, attack: 0.15 },
    { kind: 'noise', filter: 'bandpass', at: 0.5, cutoff: 1600, sweepTo: 450, q: 1.2, duration: 0.6, gain: 0.938, attack: 0.05 },
  ],
  // Puffing up for its feathers: a rustle rising, a stretchy creak.
  owlFeathersWindup: [
    { kind: 'noise', filter: 'highpass', cutoff: 2400, sweepTo: 5200, duration: 0.55, gain: 0.241, attack: 0.3 },
    { wave: 'triangle', from: 260, to: 520, duration: 0.5, gain: 0.086, attack: 0.2 },
  ],
  // The fan of feathers thrown (the owner asked for a new one): a "whoomp" of air as it snaps its wings
  // forwards, five whistling darts in a quick ripple (one a feather, each a little lower, like a volley
  // of arrows), and a shimmer for their shine.
  owlFeathersThrow: [
    { kind: 'noise', filter: 'lowpass', cutoff: 1100, sweepTo: 260, duration: 0.22, gain: 0.5, attack: 0.012 },
    { wave: 'sine', from: 150, to: 70, duration: 0.16, gain: 0.22, attack: 0.008 },
    ...[0, 1, 2, 3, 4].map((i) => ({ kind: 'noise', filter: 'bandpass', at: 0.04 + i * 0.035, cutoff: 5200 - i * 450, sweepTo: 1700 - i * 150, q: 6, duration: 0.16, gain: 0.95, attack: 0.006 })),
    ...[0, 1, 2, 3, 4].map((i) => ({ wave: 'sine', at: 0.04 + i * 0.035, from: 2600 - i * 180, to: 1500 - i * 120, duration: 0.12, gain: 0.04, attack: 0.006 })),
    { wave: 'triangle', at: 0.12, from: 2093, duration: 0.25, gain: 0.03, attack: 0.02 },
    { wave: 'triangle', at: 0.17, from: 3136, duration: 0.22, gain: 0.02, attack: 0.02 },
  ],
  // A feather stabbing into the ground: a short dull thunk, a little wobble.
  owlFeatherStick: [
    { wave: 'sine', from: 230, to: 95, duration: 0.09, gain: 0.3 },
    { kind: 'noise', filter: 'lowpass', cutoff: 900, duration: 0.05, gain: 0.25 },
    { wave: 'triangle', at: 0.04, from: 620, to: 560, duration: 0.12, gain: 0.05 },
  ],
  // Drawing its guns, cowboy style: two spinning swishes and a little sparkle chime.
  owlGunsDraw: [
    { kind: 'noise', filter: 'bandpass', cutoff: 2200, sweepTo: 4400, q: 3, duration: 0.18, gain: 0.62 },
    { kind: 'noise', filter: 'bandpass', at: 0.2, cutoff: 2600, sweepTo: 5000, q: 3, duration: 0.18, gain: 0.62 },
    { wave: 'triangle', at: 0.42, from: 1568, duration: 0.1, gain: 0.395 },
    { wave: 'triangle', at: 0.48, from: 2349, duration: 0.18, gain: 0.338 },
  ],
  // A rocket feather fired from its feather pistols (the owner's wish: a gunshot, and a fearsome one):
  // a sharp crack, a deep heavy boom you feel (a sub-bass thump under a gritty crunch), the rocket's
  // shriek rising as it screams away, and a long rolling echo through the forest, like thunder.
  owlRocketLaunch: [
    { kind: 'noise', filter: 'highpass', cutoff: 2600, duration: 0.04, gain: 0.256, attack: 0.001 },
    { kind: 'noise', filter: 'lowpass', cutoff: 3000, sweepTo: 240, duration: 0.3, gain: 0.336, attack: 0.001 },
    { wave: 'sine', from: 120, to: 34, duration: 0.38, gain: 0.4, attack: 0.002 },
    { wave: 'sawtooth', from: 190, to: 55, duration: 0.14, gain: 0.08, cutoff: 900, attack: 0.001 },
    { wave: 'triangle', at: 0.05, from: 700, to: 2300, duration: 0.8, gain: 0.072, attack: 0.04 },
    { kind: 'noise', filter: 'bandpass', at: 0.05, cutoff: 1400, sweepTo: 4200, q: 3, duration: 0.8, gain: 0.176, attack: 0.05 },
    { kind: 'noise', filter: 'lowpass', at: 0.1, cutoff: 700, sweepTo: 150, duration: 2.4, gain: 0.304, attack: 0.06 },
  ],
  // A rocket exploding (the owner's wish, 2026-11-29: an explosion, not a soft "boomf"): a sharp crack,
  // a deep boom you feel, a roar of fire and dirt thrown up, a rumble rolling away, and dirt and pebbles
  // raining back down.
  owlRocketBoom: [
    { kind: 'noise', filter: 'highpass', cutoff: 1800, duration: 0.05, gain: 0.42, attack: 0.001 },
    { wave: 'sine', from: 115, to: 30, duration: 0.65, gain: 0.5, attack: 0.002 },
    { wave: 'sawtooth', from: 160, to: 45, duration: 0.18, gain: 0.07, cutoff: 700, attack: 0.001 },
    { kind: 'noise', filter: 'lowpass', cutoff: 2600, sweepTo: 160, duration: 0.7, gain: 0.48, attack: 0.002 },
    { kind: 'noise', filter: 'lowpass', at: 0.12, cutoff: 380, sweepTo: 80, duration: 1.3, gain: 0.3, attack: 0.08 },
    ...[0, 1, 2, 3, 4].map((i) => ({ kind: 'noise', filter: 'highpass', at: 0.22 + i * 0.08, cutoff: 3200 - i * 250, duration: 0.03, gain: 0.09 - i * 0.012, attack: 0.001 })),
  ],
  // A floating island in an owl fight cracking under a shot: a sharp crackle of splitting stone and
  // a little grit trickling off.
  islandCrack: [
    { kind: 'noise', filter: 'bandpass', cutoff: 2400, q: 3, duration: 0.06, gain: 0.5, attack: 0.001 },
    { kind: 'noise', filter: 'bandpass', at: 0.05, cutoff: 1700, q: 3, duration: 0.05, gain: 0.35, attack: 0.001 },
    { wave: 'square', from: 300, to: 140, duration: 0.07, gain: 0.08, cutoff: 1200, attack: 0.001 },
    ...[0, 1, 2].map((i) => ({ kind: 'noise', filter: 'highpass', at: 0.12 + i * 0.07, cutoff: 3200, duration: 0.03, gain: 0.08 - i * 0.02, attack: 0.001 })),
  ],
  // An island breaking apart and falling: a big crack, a crunching rumble of rock, pieces clattering away.
  islandBreak: [
    { kind: 'noise', filter: 'bandpass', cutoff: 2000, q: 2, duration: 0.08, gain: 0.6, attack: 0.001 },
    { wave: 'sine', from: 120, to: 38, duration: 0.6, gain: 0.45, attack: 0.003 },
    { kind: 'noise', filter: 'lowpass', at: 0.03, cutoff: 1400, sweepTo: 180, duration: 0.8, gain: 0.5, attack: 0.01 },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ kind: 'noise', filter: 'bandpass', at: 0.2 + i * 0.09, cutoff: 3000 - i * 200, q: 4, duration: 0.04, gain: 0.25 - i * 0.03, attack: 0.001 })),
  ],
  // A burning storm feather exploding as it hits the ground (the owner's wish): the rocket's
  // explosion, smaller and shorter, as a whole row of them goes off together.
  owlFeatherBlast: [
    { kind: 'noise', filter: 'highpass', cutoff: 2200, duration: 0.04, gain: 0.32, attack: 0.001 },
    { wave: 'sine', from: 140, to: 40, duration: 0.4, gain: 0.4, attack: 0.002 },
    { kind: 'noise', filter: 'lowpass', cutoff: 2200, sweepTo: 200, duration: 0.42, gain: 0.38, attack: 0.002 },
    { kind: 'noise', filter: 'highpass', at: 0.14, cutoff: 3000, duration: 0.03, gain: 0.06, attack: 0.001 },
  ],
  // Blowing the smoke off its guns: a smug little breath, and a hum.
  owlGunsBlow: [
    { kind: 'noise', filter: 'bandpass', cutoff: 1000, sweepTo: 700, q: 0.8, duration: 0.5, gain: 0.57, attack: 0.08 },
    { wave: 'sine', at: 0.55, from: 330, to: 392, duration: 0.22, gain: 0.2, attack: 0.03 },
  ],
  // Shaking with rage before its charge: a growl building, feathers rattling.
  owlRamWindup: [
    { wave: 'sawtooth', from: 70, to: 120, duration: 0.75, gain: 0.242, cutoff: 700, attack: 0.3 },
    { kind: 'noise', filter: 'bandpass', cutoff: 1800, sweepTo: 2600, q: 4, duration: 0.7, gain: 0.202, attack: 0.25 },
  ],
  // A wave of its feather storm (the owner's choice) falling from the sky: a soft rush of air from high
  // above, and feathers whistling down one after another, each a little lower.
  owlFeatherRain: [
    { kind: 'noise', filter: 'bandpass', cutoff: 4200, sweepTo: 1600, q: 1.4, duration: 0.9, gain: 0.55, attack: 0.25 },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ wave: 'sine', at: 0.05 + i * 0.09, from: 2400 - i * 120, to: 1100 - i * 60, duration: 0.3, gain: 0.03, attack: 0.03 })),
  ],
  // Its missed dive slamming into the ground, its talons stuck fast (the owner's wish: a crash): a heavy
  // thump of its body, a crunch of dirt, its talons' thunk into the earth, and clods pattering down.
  owlGroundCrash: [
    { wave: 'sine', from: 120, to: 34, duration: 0.42, gain: 0.6, attack: 0.002 },
    { kind: 'noise', filter: 'lowpass', cutoff: 1600, sweepTo: 180, duration: 0.38, gain: 0.55, attack: 0.002 },
    { wave: 'sine', at: 0.015, from: 320, to: 130, duration: 0.08, gain: 0.25, attack: 0.002 },
    { kind: 'noise', filter: 'bandpass', at: 0.02, cutoff: 900, sweepTo: 500, q: 1.5, duration: 0.12, gain: 0.45, attack: 0.002 },
    ...[0, 1, 2, 3].map((i) => ({ kind: 'noise', filter: 'highpass', at: 0.14 + i * 0.07, cutoff: 2800 - i * 300, duration: 0.04, gain: 0.12 - i * 0.02, attack: 0.002 })),
  ],
  // Its charge slamming into a stone (the owner's wish: harder and rockier than the ground): a hard
  // crack of rock, a deep thump of its body, a gritty grind of stone, and pebbles clattering down.
  owlStoneCrash: [
    { kind: 'noise', filter: 'bandpass', cutoff: 2600, q: 2.5, duration: 0.05, gain: 0.7, attack: 0.001 },
    { wave: 'square', from: 420, to: 180, duration: 0.06, gain: 0.12, cutoff: 1800, attack: 0.001 },
    { wave: 'sine', from: 140, to: 40, duration: 0.36, gain: 0.55, attack: 0.002 },
    { kind: 'noise', filter: 'bandpass', at: 0.02, cutoff: 700, sweepTo: 300, q: 1.2, duration: 0.3, gain: 0.5, attack: 0.004 },
    ...[0, 1, 2, 3, 4].map((i) => ({ kind: 'noise', filter: 'bandpass', at: 0.12 + i * 0.06, cutoff: 3400 - i * 250, q: 4, duration: 0.035, gain: 0.3 - i * 0.04, attack: 0.001 })),
  ],
  // The cat hits it in a weak moment (the owner's wish: it sounds like a punch): a sharp slap of a
  // fist landing, a deep thump into its round body, a meaty smack in the middle, and a puff of feathers.
  owlPunch: [
    { kind: 'noise', filter: 'highpass', cutoff: 2800, duration: 0.03, gain: 0.5, attack: 0.001 },
    { wave: 'sine', from: 170, to: 48, duration: 0.2, gain: 0.55, attack: 0.002 },
    { kind: 'noise', filter: 'bandpass', cutoff: 1100, sweepTo: 420, q: 1.2, duration: 0.1, gain: 0.7, attack: 0.002 },
    { wave: 'square', from: 110, to: 60, duration: 0.07, gain: 0.12, cutoff: 600, attack: 0.002 },
    { kind: 'noise', filter: 'highpass', at: 0.05, cutoff: 3600, sweepTo: 2200, duration: 0.22, gain: 0.08, attack: 0.03 },
  ],
  // Its charge: a rushing roar of wind and wings, passing close.
  owlRamCharge: [
    { kind: 'noise', filter: 'bandpass', cutoff: 300, sweepTo: 1500, q: 0.6, duration: 1, gain: 0.953, attack: 0.15 },
    { kind: 'noise', filter: 'lowpass', at: 0.1, cutoff: 500, sweepTo: 200, duration: 0.9, gain: 0.572 },
    { wave: 'sine', from: 90, to: 60, duration: 0.8, gain: 0.229, attack: 0.1 },
  ],
};
