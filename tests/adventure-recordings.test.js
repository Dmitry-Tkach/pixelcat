import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { ADVENTURE_RECORDINGS, ADVENTURE_SOUNDS } from '../src/data/adventure/recordings.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';
import { AdventureTune } from '../src/audio/adventureTune.js';
import { TAIL, looped } from '../tools/musicLoop.mjs';

// The adventure's recorded music (data/adventure/recordings.js): each tune's copy is there for the game
// to play, smaller than the owner's file, and every scene's tune is one of them.
describe('the adventure: recorded music', () => {
  it('has each copy the game plays, made smaller', () => {
    for (const { source, file } of Object.values({ ...ADVENTURE_RECORDINGS, ...ADVENTURE_SOUNDS })) {
      expect(existsSync(`public/${file}`), file).toBe(true);
      if (existsSync(source)) expect(statSync(`public/${file}`).size).toBeLessThan(statSync(source).size);
    }
  });

  it('knows every tune a level asks for', () => {
    for (const level of ADVENTURE_LEVELS) {
      if (level.shaft?.music) expect(ADVENTURE_RECORDINGS[level.shaft.music], level.id).toBeDefined();
      if (level.music?.recording) expect(ADVENTURE_RECORDINGS[level.music.recording], level.id).toBeDefined();
    }
  });

  it('loops each tune after its opening, its fade inside it', () => {
    for (const [name, { loop, short }] of Object.entries(ADVENTURE_RECORDINGS)) {
      if (!loop) continue;
      expect(loop.start, name).toBeGreaterThan(loop.fade); // the blend's music, before the loop's start, is there
      // Long enough not to tire; a short tune (`short`: the owner's is itself short) as long as it can.
      expect(loop.end - loop.start, name).toBeGreaterThan(short ? 12 : 60);
    }
  });

  it('loops each sound the same way, at a volume that leaves room for the rest', () => {
    for (const { loop, volume } of Object.values(ADVENTURE_SOUNDS)) {
      expect(loop.start).toBeGreaterThan(loop.fade);
      expect(loop.end - loop.start).toBeGreaterThan(10);
      expect(volume).toBeGreaterThan(0);
      expect(volume).toBeLessThanOrEqual(1);
    }
  });
});

describe('a tune made ready to loop', () => {
  // One channel, 10 samples a second: a ramp, so every sample says where it's from.
  const rate = 10;
  const music = Int16Array.from({ length: 100 }, (_, i) => i * 100);
  const loop = { start: 3, end: 8, fade: 1 };
  const out = looped(music, 1, rate, loop);

  it('ends at the loop, with the loop\'s start after it, and keeps its opening as it was', () => {
    expect(out.length).toBe((loop.end + TAIL) * rate);
    expect([...out.subarray(0, 70)]).toEqual([...music.subarray(0, 70)]);
    expect([...out.subarray(80)]).toEqual([...music.subarray(30, 35)]); // the tail: the loop's start
  });

  it('blends its last moments into the music just before the loop\'s start', () => {
    // Its last sample is all the one just before the loop's start (sample 29): jumping back to 30 goes on.
    expect(out[79]).toBe(music[29]);
    // On the way, a blend of the two: between them.
    expect(out[75]).toBeLessThan(music[75]);
    expect(out[75]).toBeGreaterThan(music[25]);
  });

  it('refuses a loop outside the music', () => {
    expect(() => looped(music, 1, rate, { start: 0.5, end: 8, fade: 1 })).toThrow();
    expect(() => looped(music, 1, rate, { start: 3, end: 20, fade: 1 })).toThrow();
  });
});

describe('a tune playing', () => {
  // A stand-in for the browser's sound: a clock, and sources that do nothing.
  const fakeCtx = () => ({
    currentTime: 0,
    decodeAudioData: () => new Promise(() => {}),
    createBufferSource: () => ({ connect() {}, disconnect() {}, start() {}, stop() {} }),
  });

  it('plays its opening once, then goes round its loop', () => {
    const ctx = fakeCtx();
    const tune = new AdventureTune(ctx, {}, { file: 'nowhere.m4a', loop: { start: 30, end: 150 } });
    tune.buffer = { duration: 150.5 };
    tune.play();
    ctx.currentTime = 20;
    expect(tune.position()).toBeCloseTo(20); // in its opening
    ctx.currentTime = 160;
    expect(tune.position()).toBeCloseTo(40); // past its end: round again from 30
  });

  it('goes on from where it was paused', () => {
    const ctx = fakeCtx();
    const tune = new AdventureTune(ctx, {}, { file: 'nowhere.m4a', loop: { start: 30, end: 150 } });
    tune.buffer = { duration: 150.5 };
    tune.play();
    ctx.currentTime = 50;
    tune.pause();
    expect(tune.offset).toBeCloseTo(50);
    ctx.currentTime = 500; // a long pause
    tune.resume();
    ctx.currentTime = 510;
    expect(tune.position()).toBeCloseTo(60);
  });
});

describe('a tune played once', () => {
  const fakeCtx = () => {
    const sources = [];
    return {
      sources,
      currentTime: 0,
      decodeAudioData: () => new Promise(() => {}),
      createBufferSource: () => { const s = { connect() {}, disconnect() {}, start() {}, stop() {} }; sources.push(s); return s; },
    };
  };

  it("doesn't loop, goes no further than its end, and is over there", () => {
    const ctx = fakeCtx();
    const tune = new AdventureTune(ctx, {}, { file: 'nowhere-once.m4a', once: true });
    tune.buffer = { duration: 33 };
    tune.play();
    expect(ctx.sources[0].loop).toBe(false);
    ctx.currentTime = 40;
    expect(tune.position()).toBe(33);
    ctx.sources[0].onended();
    expect(tune.state).toBe('stopped');
    tune.stop(); // already over: nothing to stop
    expect(tune.state).toBe('stopped');
  });
});

describe('a sound made louder', () => {
  it('scales every sample, and refuses a boost that would clip', async () => {
    const { louder } = await import('../tools/musicLoop.mjs');
    expect([...louder(Int16Array.from([100, -200, 0]), 20)]).toEqual([1000, -2000, 0]);
    expect(() => louder(Int16Array.from([20000]), 6)).toThrow();
  });

  it("gives the forest level its sound, and each level's sound is one there is", () => {
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'wood-1').ambience).toBe('forest');
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'wood-2').ambience).toBe('forestFalls');
    for (const level of ADVENTURE_LEVELS) if (level.ambience) expect(ADVENTURE_SOUNDS[level.ambience], level.id).toBeDefined();
  });
});

describe('a recorded sound effect', () => {
  it('is trimmed of its quiet start and end, faded in and out', async () => {
    const { trimmed } = await import('../tools/musicLoop.mjs');
    // One channel, 1000 samples a second: quiet, 50 loud samples, quiet.
    const samples = Int16Array.from({ length: 300 }, (_, i) => (i >= 100 && i < 150 ? 16000 : 10));
    const out = trimmed(samples, 1, 1000, { quiet: -40, tail: -60, fadeMs: 10 });
    expect(out.length).toBe(50);
    expect(out[0]).toBe(0); // faded in
    expect(out[25]).toBe(16000);
    expect(out[49]).toBe(0); // faded out
    expect(() => trimmed(Int16Array.from([1, 2, 3]), 1, 1000, { quiet: -40, tail: -60, fadeMs: 10 })).toThrow();
  });

  it('has its copy, a stand-in that exists, and the stones in the tower splash with it', async () => {
    const { ADVENTURE_EFFECTS } = await import('../src/data/adventure/recordings.js');
    const { SOUNDS } = await import('../src/data/sounds.js');
    for (const [name, effect] of Object.entries(ADVENTURE_EFFECTS)) {
      expect(existsSync(`public/${effect.file}`), name).toBe(true);
      if (effect.standIn) expect(SOUNDS[effect.standIn], name).toBeDefined();
    }
    expect(readFileSync('src/systems/adventure/AdventureRisingShaft.js', 'utf8')).toContain("'stoneSplash'");
  });
});

describe("the forest level's music", () => {
  it('is the owner\'s recorded tunes, one a level', () => {
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'wood-1').music).toEqual({ recording: 'into-the-roots' });
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'wood-2').music).toEqual({ recording: 'mill-falls' });
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'wood-3').music).toEqual({ recording: 'heart-of-the-tree' });
  });
});

describe("the owl level's music", () => {
  it("is the owner's recorded tune, looping where it repeats", () => {
    const owl = ADVENTURE_LEVELS.find((l) => l.id === 'autumn-3');
    expect(owl.music).toEqual({ recording: 'owl-level' });
    expect(ADVENTURE_RECORDINGS['owl-level'].loop.end - ADVENTURE_RECORDINGS['owl-level'].loop.start).toBeCloseTo(66.1, 1);
  });
});

describe('every recorded tune as loud as the others', async () => {
  const { RECORDING_LOUDNESS, recordingVolume } = await import('../src/data/adventure/recordings.js');

  it('brings each measured tune to the same loudness, never louder than it is', () => {
    for (const [name, tune] of Object.entries(ADVENTURE_RECORDINGS)) {
      expect(tune.loudness, name).toBeDefined();
      const v = recordingVolume(tune);
      expect(v).toBeLessThanOrEqual(1);
      if (tune.loudness > RECORDING_LOUDNESS) expect(tune.loudness + 20 * Math.log10(v)).toBeCloseTo(RECORDING_LOUDNESS, 5);
    }
    expect(recordingVolume({ loudness: RECORDING_LOUDNESS - 5 })).toBe(1); // a quiet one isn't made louder
    expect(recordingVolume({})).toBe(1);
  });

  it('plays the owl level\'s tune well under half as loud as it was', () => {
    expect(recordingVolume(ADVENTURE_RECORDINGS['owl-level'])).toBeLessThan(0.5);
  });
});

describe("the stone guardian's sounds", async () => {
  const { TRAPS } = await import('../src/data/adventure/traps.js');
  const { ADVENTURE_EFFECTS } = await import('../src/data/adventure/recordings.js');

  it('names a tune and recorded effects that exist', () => {
    const guardian = Object.values(TRAPS).map((world) => world.guardian).find(Boolean);
    const { sounds } = guardian;
    expect(ADVENTURE_RECORDINGS[sounds.music].loop.end).toBeGreaterThan(ADVENTURE_RECORDINGS[sounds.music].loop.start);
    expect(ADVENTURE_EFFECTS[sounds.roar]).toBeDefined();
    expect(ADVENTURE_EFFECTS[sounds.laugh]).toBeDefined();
    expect(sounds.laughMs).toBeGreaterThan(3456); // his laugh is never over itself
  });
});

describe("the Rootbreaker's sounds", async () => {
  const { ROOTBREAKER } = await import('../src/data/adventure/rootbreaker.js');
  const { TRAPS } = await import('../src/data/adventure/traps.js');

  it("have the stone guardian's roar and laugh, and music of his own", () => {
    const { roar, laugh, music } = TRAPS.wood.guardian.sounds;
    expect(ROOTBREAKER.sounds).toMatchObject({ roar, laugh });
    expect(ROOTBREAKER.sounds.music).not.toBe(music);
    expect(ADVENTURE_RECORDINGS[ROOTBREAKER.sounds.music]).toBeDefined();
  });
});

describe("the Rootbreaker's heavy blows", async () => {
  const { ROOTBREAKER } = await import('../src/data/adventure/rootbreaker.js');
  const { ADVENTURE_EFFECTS } = await import('../src/data/adventure/recordings.js');

  it("sound with the owner's recorded hit, the synth smash standing in until it's loaded", () => {
    expect(ADVENTURE_EFFECTS[ROOTBREAKER.sounds.slam]).toMatchObject({ source: 'images/audio/forest-level/boss/hit.mp3', standIn: 'smash' });
    expect(ADVENTURE_EFFECTS[ROOTBREAKER.sounds.armBreak]).toMatchObject({ source: 'images/audio/forest-level/boss/arm-destroyed.mp3', standIn: 'shatter' });
    expect(ADVENTURE_EFFECTS[ROOTBREAKER.sounds.rock]).toMatchObject({ source: 'images/audio/forest-level/boss/small-stone-attak.mp3', standIn: 'smash' });
  });
});

describe("the cat's jump and landing", async () => {
  const { ADVENTURE_EFFECTS } = await import('../src/data/adventure/recordings.js');
  const { existsSync } = await import('node:fs');
  it("are the owner's recordings, ready for the game, the landing only after a real fall", () => {
    for (const name of ['jumpUp', 'jumpLand']) {
      const effect = ADVENTURE_EFFECTS[name];
      expect(existsSync(`public/${effect.file}`), name).toBe(true);
      expect(effect.volume).toBeLessThanOrEqual(1);
    }
    expect(ADVENTURE_EFFECTS.jumpUp.standIn).toBe('jump'); // the made-up jump, till it's loaded
    expect(ADVENTURE_EFFECTS.jumpLand.fromFallSpeed).toBeGreaterThan(0);
  });
});

describe("the Forgotten Village's and the Hidden Dam's music", () => {
  it("is the owner's recorded tune", () => {
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'autumn-1').music).toEqual({ recording: 'forgotten-village' });
    expect(ADVENTURE_LEVELS.find((l) => l.id === 'autumn-2').music).toEqual({ recording: 'hidden-dam' });
  });
});

describe("the wizard's room's sounds", async () => {
  const { STORY_AMBIENCE, STORY_SHOTS } = await import('../src/data/adventure/storyOpening.js');
  const { ADVENTURE_SOUNDS, ADVENTURE_EFFECTS } = await import('../src/data/adventure/recordings.js');
  const { existsSync } = await import('node:fs');
  it('crackle with his fire in every shot in his room, and he welcomes them as his first words show', () => {
    const fire = STORY_AMBIENCE.find((a) => a.sound === 'fireplace');
    for (const [id, shot] of Object.entries(STORY_SHOTS)) {
      if (shot.painting === 'wizard-room') expect(fire.shots, id).toContain(id);
    }
    for (const { sound, shots } of STORY_AMBIENCE) {
      expect(existsSync(`public/${ADVENTURE_SOUNDS[sound].file}`), sound).toBe(true);
      for (const id of shots) expect(STORY_SHOTS[id], id).toBeDefined();
    }
    const welcome = STORY_SHOTS['the-legend'].sounds.find((c) => c.sound === 'wizardWelcome');
    expect(welcome.t).toBe(STORY_SHOTS['the-legend'].words[0].t);
    expect(existsSync(`public/${ADVENTURE_EFFECTS.wizardWelcome.file}`)).toBe(true);
  });
});
