// The Storm Owl's sounds: when it makes them (systems/adventure/owlSounds.js), its effects (in the
// game's sounds, data/adventure/sounds.js), its recorded voice (data/adventure/voices.js, prepared by
// tools/adventure-voices.mjs) and how it's played (systems/adventure/AdventureVoices.js).
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { OwlFlight } from '../src/systems/adventure/owlFlight.js';
import { OWL_SOUNDS, OwlSounds } from '../src/systems/adventure/owlSounds.js';
import { AdventureVoices } from '../src/systems/adventure/AdventureVoices.js';
import { VOICES, VOICE_PATH, voiceKey } from '../src/data/adventure/voices.js';
import { SOUNDS } from '../src/data/sounds.js';

const VIEW = { w: 1280, h: 720 };
// Flies it (in a level's chase, or its free flight) and gathers every sound cue with its moment.
const listen = (seconds, options) => {
  const flight = new OwlFlight({ view: VIEW, random: () => 0.5, ground: 528, mistakes: false, ...options });
  const sounds = new OwlSounds({ random: () => 0.5 });
  const heard = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const f = flight.update(1 / 60, { catX: 400, catY: 488, attacks: true });
    for (const cue of sounds.update(1 / 60, f)) heard.push({ ...cue, t, f });
  }
  return heard;
};

describe('the Storm Owl\'s sounds', () => {
  it('has a prepared file for every take of its voice', () => {
    // (The owl's, and its little owls'.)
    for (const boss of Object.keys(VOICES)) for (const [voice, takes] of Object.entries(VOICES[boss])) takes.forEach((_, i) => expect(existsSync(new URL(`../public/${VOICE_PATH}/${voiceKey(boss, voice, i)}.m4a`, import.meta.url)), `${boss} ${voice} ${i + 1}`).toBe(true));
    expect(VOICES.owlets.gang).toEqual(['owl-gang-voice.wav']);
  });
  it('only asks for sounds the game has: its effects in SOUNDS, its voices in VOICES', () => {
    const heard = [...listen(60, {}), ...listen(80, { chase: true })];
    for (const cue of heard) {
      if (cue.sfx) expect(SOUNDS[cue.sfx], cue.sfx).toBeDefined();
      else expect(VOICES.owl[cue.voice], cue.voice).toBeDefined();
      expect(cue.volume).toBeGreaterThan(0);
      expect(cue.volume).toBeLessThanOrEqual(1);
    }
  });
  it('shouts before it attacks, cackles as it shows off, hoots far behind, and reacts with its voice', () => {
    const heard = listen(80, { chase: true });
    const voices = new Set(heard.filter((c) => c.voice).map((c) => c.voice));
    for (const v of ['shout', 'fume', 'hoot']) expect(voices, v).toContain(v);
    const shouts = heard.filter((c) => c.voice === 'shout');
    expect(shouts.some((c) => c.f.state === 'come')).toBe(true); // its call before an attack
    const fumes = heard.filter((c) => c.voice === 'fume');
    expect(fumes.every((c) => c.f.events.some((e) => e.type === 'react' && e.mood === 'fume'))).toBe(true);
    // Cackling once as a show begins, not on every frame of it.
    const cackles = heard.filter((c) => c.voice === 'cackle');
    for (let i = 1; i < cackles.length; i++) expect(cackles[i].t - cackles[i - 1].t).toBeGreaterThan(0.5);
  });
  it('makes its attacks\' sounds: feathers thrown and sticking, guns drawn, every rocket launched and bursting', () => {
    const heard = listen(60, {});
    const count = (sfx) => heard.filter((c) => c.sfx === sfx).length;
    expect(count('owlFeathersThrow')).toBeGreaterThan(0);
    expect(count('owlFeatherStick')).toBeGreaterThan(0);
    expect(count('owlGunsDraw')).toBeGreaterThan(0);
    const shots = new Set(heard.filter((c) => c.f.events.some((e) => e.type === 'fire')).map((c) => c.t)).size; // frames a rocket's fired in
    expect(count('owlRocketLaunch')).toBe(shots);
    expect(count('owlRocketBoom')).toBeGreaterThan(0);
    expect(count('owlRamCharge')).toBeGreaterThan(0);
  });
  it('is quieter far away in the background', () => {
    const heard = listen(80, { chase: true });
    const hoots = heard.filter((c) => c.voice === 'hoot');
    expect(hoots.length).toBeGreaterThan(0);
    for (const c of hoots) expect(c.volume).toBeCloseTo(OWL_SOUNDS.volume.hoot * OWL_SOUNDS.far, 5);
  });
});

describe('the bosses\' voices, played', () => {
  // A stand-in for the browser's sound: remembers what it was asked to play and stop.
  const standIn = () => {
    const played = [];
    const ctx = {
      currentTime: 0,
      createBufferSource: () => { const s = { playbackRate: { value: 1 }, connect: (g) => g, start: () => played.push(s), stop: () => { s.stopped = true; } }; return s; },
      createGain: () => ({ gain: { value: 1, setTargetAtTime() {} }, connect: (b) => b }),
    };
    return { ctx, played };
  };
  it('plays one of the takes, a touch higher or lower, and says one thing at a time', () => {
    const { ctx, played } = standIn();
    const voices = new AdventureVoices(() => ({ ctx, bus: {} }));
    for (const [voice, takes] of Object.entries(VOICES.owl)) takes.forEach((_, i) => voices.buffers.set(voiceKey('owl', voice, i), { take: `${voice}${i}` }));
    voices.load = () => {}; // already loaded
    voices.play('owl', 'laugh', { random: () => 0.99 });
    expect(played).toHaveLength(1);
    expect(played[0].buffer.take).toBe(`laugh${VOICES.owl.laugh.length - 1}`); // its last take, by that random
    expect(played[0].playbackRate.value).toBeGreaterThan(1);
    voices.play('owl', 'fume', { random: () => 0 });
    expect(played[0].stopped).toBe(true); // cut short
    expect(played[1].buffer.take).toBe('fume0');
    expect(played[1].playbackRate.value).toBeLessThan(1);
  });
  it('sounds like a punch the moment the cat hits it in a weak moment, and only then', () => {
    const owl = new OwlFlight({ view: VIEW, ground: 600, order: ['swoop', 'hover'], mistakes: true, random: () => 0.5 });
    const sounds = new OwlSounds({ random: () => 0.5 });
    let punches = 0, hits = 0;
    for (let t = 0; t < 60; t += 0.05) {
      const f = owl.update(0.05, { catX: 400, catY: 560 });
      punches += sounds.update(0.05, f).filter((c) => c.sfx === 'owlPunch').length;
      if (owl.hit()) hits++; // he tries every frame: only the weak moments count
    }
    // A hit is told on the owl's next frame.
    punches += sounds.update(0.05, owl.update(0.05, { catX: 400, catY: 560 })).filter((c) => c.sfx === 'owlPunch').length;
    expect(hits).toBeGreaterThan(0);
    expect(punches).toBe(hits);
    expect(SOUNDS.owlPunch).toBeDefined();
  });
  it('crashes into the ground with a sound each time its dive misses and sticks', () => {
    const owl = new OwlFlight({ view: VIEW, ground: 600, order: ['swoop', 'hover'], mistakes: true, random: () => 0.5 });
    const sounds = new OwlSounds({ random: () => 0.5 });
    let crashes = 0, stuck = 0, was = false;
    for (let t = 0; t < 60; t += 0.05) {
      const f = owl.update(0.05, { catX: 400, catY: 560 });
      crashes += sounds.update(0.05, f).filter((c) => c.sfx === 'owlGroundCrash').length;
      const now = (f.move === 'dizzy' && f.state === 'swoop');
      if (now && !was) stuck++;
      was = now;
    }
    expect(stuck).toBeGreaterThan(0);
    expect(crashes).toBe(stuck);
    expect(SOUNDS.owlGroundCrash).toBeDefined();
  });
  it('crashes into a stone with a rockier sound each time its charge hits one', () => {
    const owl = new OwlFlight({ view: VIEW, ground: 600, order: ['ram', 'hover'], mistakes: true, random: () => 0.5 });
    owl.stones = [{ left: 80, right: 140 }, { left: 1140, right: 1200 }];
    const sounds = new OwlSounds({ random: () => 0.5 });
    let rocky = 0, hits = 0;
    for (let t = 0; t < 60; t += 0.05) {
      const f = owl.update(0.05, { catX: 640, catY: 560 });
      hits += f.events.filter((e) => e.type === 'crash' && e.into === 'stone').length;
      rocky += sounds.update(0.05, f).filter((c) => c.sfx === 'owlStoneCrash').length;
    }
    expect(hits).toBeGreaterThan(0);
    expect(rocky).toBe(hits);
    expect(SOUNDS.owlStoneCrash).toBeDefined();
  });
  it('explodes with each rocket that hits the ground, and thunks with its thrown feathers', () => {
    const guns = new OwlFlight({ view: VIEW, ground: 600, order: ['guns', 'feathers', 'hover'], random: () => 0.5 });
    const sounds = new OwlSounds({ random: () => 0.5 });
    let booms = 0, explosions = 0, thunks = 0;
    for (let t = 0; t < 20; t += 1 / 60) {
      const f = guns.update(1 / 60, { catX: 400, catY: 560 });
      booms += f.events.filter((e) => e.type === 'boom').length;
      const cues = sounds.update(1 / 60, f);
      explosions += cues.filter((c) => c.sfx === 'owlRocketBoom').length;
      thunks += cues.filter((c) => c.sfx === 'owlFeatherStick').length;
    }
    expect(booms).toBeGreaterThan(0);
    expect(explosions).toBe(booms);
    expect(thunks).toBeGreaterThan(0);
    expect(SOUNDS.owlFeatherBlast).toBeDefined();
  });
  it('stays quiet until the browser allows sound', () => {
    const voices = new AdventureVoices(() => null);
    expect(() => voices.play('owl', 'laugh')).not.toThrow();
  });
});

describe('the Storm Owl hit', () => {
  it('cries out angrily as it shouts at the cat after a hit', async () => {
    const { OwlSounds } = await import('../src/systems/adventure/owlSounds.js');
    const { VOICES } = await import('../src/data/adventure/voices.js');
    const sounds = new OwlSounds({ random: () => 0.5 });
    const f = (move) => ({ events: [], move, state: 'hurt', far: false });
    sounds.update(1 / 60, f('hurt'));
    expect(sounds.update(1 / 60, f('hurtRage'))).toContainEqual({ voice: 'angry', volume: 1 });
    expect(VOICES.owl.angry.length).toBeGreaterThan(0);
  });
});
