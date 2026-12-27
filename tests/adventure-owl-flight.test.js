// The Storm Owl's flight (systems/adventure/owlFlight.js): its six flying behaviours and its attacks.
import { describe, expect, it } from 'vitest';
import { FLIGHT, OwlFlight, facingParts } from '../src/systems/adventure/owlFlight.js';
import { OWL_MOVES } from '../src/systems/adventure/owlRig.js';

const VIEW = { w: 1280, h: 720 };
// Flies it for `seconds`: every frame's state.
const fly = (seconds, options = {}, cat = 300) => {
  const f = new OwlFlight({ view: VIEW, random: () => 0.5, ...options });
  const frames = [];
  for (let t = 0; t < seconds; t += 1 / 60) frames.push(f.update(1 / 60, { catX: cat, catY: 490 }));
  return frames;
};

describe('the Storm Owl\'s flight', () => {
  it('goes through its behaviours: hover, glide, pass, depth, and perch where there is a branch', () => {
    const states = new Set(fly(60, { branch: { x: 1050, y: 300 } }).map((f) => f.state));
    expect([...states].sort()).toEqual(['depth', 'feathers', 'glide', 'guns', 'hover', 'pass', 'perch', 'ram', 'react', 'swoop']);
    expect(new Set(fly(40).map((f) => f.state)).has('perch')).toBe(false); // no branch, no perch
  });
  it('plays a move its body has, and gives only numbers', () => {
    for (const f of fly(40, { branch: { x: 1050, y: 300 } })) {
      expect(OWL_MOVES[f.move], f.move).toBeDefined();
      for (const v of [f.x, f.y, f.size, f.facing, f.haze]) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('passes: leaves the screen on one side and comes back from the other, turned round', () => {
    const frames = fly(30);
    const gone = frames.findIndex((f) => f.state === 'pass' && (f.x < 0 || f.x > VIEW.w));
    expect(gone).toBeGreaterThan(0);
    const back = frames.slice(gone).find((f) => f.state === 'pass' && f.x > 0 && f.x < VIEW.w);
    expect(Math.sign(back.facing)).toBe(-Math.sign(frames[gone].facing));
  });
  it('grows towards the camera and shrinks into the distance, misty there', () => {
    const depth = fly(45).filter((f) => f.state === 'depth');
    expect(Math.max(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.near, 1);
    expect(Math.min(...depth.map((f) => f.size))).toBeCloseTo(FLIGHT.depth.far, 1);
    expect(Math.max(...depth.map((f) => f.haze))).toBeGreaterThan(0.9);
  });
  it('flips round at once with a bounce and a puff of feathers (never through thin, as the owner chose), and never twitches', () => {
    const frames = fly(40);
    const settle = Math.ceil(FLIGHT.turn.s * 60) + 1; // frames its bounce takes
    const turns = frames.map((f, i) => i > 0 && i + settle < frames.length && f.facing !== frames[i - 1].facing && f.x > 0 && f.x < VIEW.w ? i : -1).filter((i) => i > 0);
    expect(turns.length).toBeGreaterThan(1);
    for (const i of turns) {
      expect(frames[i].burst).toBe(true);
      expect(frames[i].wide).toBeGreaterThan(1.1); // wide and short first
      expect(frames[i].tall).toBeLessThan(0.9);
      expect(Math.min(...frames.slice(i, i + 20).map((f) => f.wide))).toBeLessThan(1); // then tall and thin
      expect(frames[i + settle].wide).toBe(1); // and still again
    }
    // Watching the cat, it waits before turning again.
    const hoverTurns = turns.filter((i) => frames[i].state === 'hover' || frames[i].state === 'perch');
    for (let j = 1; j < hoverTurns.length; j++) expect((hoverTurns[j] - hoverTurns[j - 1]) / 60).toBeGreaterThan(FLIGHT.turn.restS - 0.02);
  });
  it('turns only when the cat is clearly on its other side', () => {
    const f = new OwlFlight({ view: VIEW, start: { x: 640, y: 200 } });
    expect(f.facing).toBe(1);
    f.faceCat(640 - FLIGHT.turn.dead + 20); // just past it, on its left: no turn
    expect(f.facing).toBe(1);
    f.faceCat(100);
    expect(f.facing).toBe(-1);
    f.faceCat(1200); // it has only just turned: it waits
    expect(f.facing).toBe(-1);
  });
  it('lands on its branch, sits there taunting, then flies on', () => {
    const branch = { x: 1050, y: 300 };
    const sitting = fly(55, { branch }).filter((f) => f.move === 'perch' || f.move === 'perchLaugh');
    expect(sitting.length).toBeGreaterThan(60);
    for (const f of sitting) expect(Math.hypot(f.x - branch.x, f.y - branch.y)).toBeLessThan(1);
    expect(sitting.some((f) => f.move === 'perchLaugh')).toBe(true);
  });
  it('winds up before every attack: no harm and no feathers until its wind-up is done', () => {
    const frames = fly(40);
    for (const [attack, windup] of [['swoop', 'swoopTuck'], ['ram', 'ramWindup'], ['feathers', 'featherWindup']]) {
      const first = frames.findIndex((f) => f.state === attack && f.move === windup);
      expect(first, attack).toBeGreaterThan(0);
      const before = frames.slice(0, first).filter((f) => f.state === attack);
      expect(before.some((f) => f.harmful || f.events.length)).toBe(false);
    }
  });
  it('backs off far from the cat before it shoots its feathers', () => {
    const frames = fly(10);
    const fired = frames.findIndex((f) => f.events.some((e) => e.type === 'feathers'));
    expect(Math.abs(frames[fired].x - 300)).toBeGreaterThan(VIEW.w * FLIGHT.feathers.away - 40);
  });
  it('fires a fan of feathers at the cat, which fly tip first and vanish', () => {
    const frames = fly(10);
    const fired = frames.findIndex((f) => f.events.some((e) => e.type === 'feathers'));
    expect(frames[fired].shots).toHaveLength(FLIGHT.feathers.count);
    const later = frames[fired + 20].shots, middle = later[Math.floor(later.length / 2)];
    expect(middle.x).toBeLessThan(frames[fired].shots[2].x); // towards the cat (on its left, below)
    expect(middle.y).toBeGreaterThan(frames[fired].shots[2].y);
    expect(frames[fired + Math.ceil(FLIGHT.feathers.lifeS * 60) + 2].shots).toHaveLength(0);
  });
  it('dives down to the cat\'s height in a swoop, and charges across at it in a ram, hurting only then', () => {
    const frames = fly(40);
    const dive = frames.filter((f) => f.state === 'swoop' && f.harmful);
    expect(Math.max(...dive.map((f) => f.y))).toBeGreaterThan(VIEW.h * FLIGHT.swoop.catHeight - 30);
    const ram = frames.filter((f) => f.state === 'ram' && f.harmful);
    expect(Math.max(...ram.map((f) => f.x)) - Math.min(...ram.map((f) => f.x))).toBeGreaterThan(VIEW.w * 0.7);
    expect(frames.filter((f) => f.harmful).every((f) => f.state === 'swoop' || f.state === 'ram')).toBe(true);
  });
  it('mirrors its picture to face left, and squashes it for its bounce', () => {
    const parts = [{ key: 'a', x: 10, y: 5, rotation: 0.2, scaleX: 1, scaleY: 1 }];
    expect(facingParts(parts, -1)[0]).toMatchObject({ x: -10, rotation: -0.2, scaleX: -1 });
    expect(facingParts(parts, 1, 1.2, 0.8)[0]).toMatchObject({ x: 12, y: 4, scaleX: 1.2, scaleY: 0.8 });
    expect(facingParts(parts, 1, -0.5)[0]).toMatchObject({ x: -5, rotation: -0.2, scaleX: -0.5 }); // mid-turn, still the old way
  });
});

describe('the Storm Owl\'s weak moments', () => {
  const GROUND = 528, TREE = 90;
  const run = (seconds, options = {}, each = () => {}) => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [TREE], ...options });
    const frames = [];
    for (let t = 0; t < seconds; t += 1 / 60) { const now = f.update(1 / 60, { catX: 300, catY: GROUND - 40 }); frames.push(now); each(f, now); }
    return frames;
  };
  it('crashes into the ground after every other swoop and sits there dazed: open, harmless, its feet on the ground', () => {
    const frames = run(80);
    const crashes = frames.filter((f) => f.events.some((e) => e.type === 'crash' && e.into === 'ground'));
    const swoops = frames.filter((f, i) => f.move === 'swoopTuck' && frames[i - 1]?.move !== 'swoopTuck');
    expect(swoops.length).toBeGreaterThanOrEqual(2);
    expect(crashes).toHaveLength(Math.ceil(swoops.length / 2)); // its first, third... swoop
    const stuck = frames.filter((f) => (f.move === 'dizzy' && f.state === 'swoop'));
    expect(stuck.length / 60).toBeCloseTo(FLIGHT.swoop.stuckS, 0);
    for (const f of stuck) {
      expect(f.open).toBe(true);
      expect(f.harmful).toBe(false);
      expect(f.y).toBeCloseTo(GROUND - FLIGHT.swoop.feet, 0);
      expect(f.x).toBeGreaterThan(0); expect(f.x).toBeLessThan(VIEW.w); // on the screen
    }
    // Dazed as after a ram into a stone (the owner's wish, 2026-12-27), then it shakes it off.
    const after = frames.findIndex((f, i) => i > 0 && frames[i - 1].move === 'dizzy' && frames[i - 1].state === 'swoop' && f.move !== 'dizzy');
    expect(frames[after].move).toBe('shock');
  });
  it('crashes into a tree in its ram\'s way and is dizzy there, open; with no tree it flies on', () => {
    const frames = run(60);
    const crash = frames.findIndex((f) => f.events.some((e) => e.type === 'crash' && e.into === 'tree'));
    expect(crash).toBeGreaterThan(0);
    expect(Math.abs(frames[crash].x - TREE)).toBeCloseTo(FLIGHT.ram.reach, 0);
    const dizzy = frames.filter((f) => f.move === 'dizzy' && f.state === 'ram');
    expect(dizzy.length / 60).toBeCloseTo(FLIGHT.ram.dizzyS, 0);
    expect(dizzy.every((f) => f.open && !f.harmful)).toBe(true);
    expect(run(60, { trees: [] }).some((f) => f.move === 'dizzy' && f.state === 'ram')).toBe(false);
  });
  it('crashes head first into the side of a stone facing it, never into one it has passed', () => {
    const STONE = { left: 60, right: 160 }; // on the left: its ram there goes left, into its right side
    const frames = run(60, { trees: [], stones: [STONE] });
    const crash = frames.findIndex((f) => f.events.some((e) => e.type === 'crash' && e.into === 'stone'));
    expect(crash).toBeGreaterThan(0);
    expect(frames[crash].events.find((e) => e.type === 'crash').x).toBe(STONE.right);
    expect(frames[crash].x - STONE.right).toBeCloseTo(FLIGHT.ram.stoneGap, 0);
    expect(frames.filter((f) => f.move === 'dizzy').every((f) => f.open)).toBe(true);
  });
  it('flies off to its distance at its flying speed and attacks at once, never hanging about', () => {
    const CAT = 300;
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [], order: ['swoop', 'hover'], start: { x: 400, y: 300 } });
    const frames = [];
    for (let t = 0; t < 4; t += 1 / 60) frames.push(f.update(1 / 60, { catX: CAT, catY: GROUND - 40 }));
    const windUp = frames.findIndex((fr) => fr.move === 'swoopTuck');
    const before = frames.slice(0, windUp);
    expect(windUp / 60).toBeLessThan(FLIGHT.swoop.backS); // there by flying, not by giving up waiting
    // Never still before it attacks: each moment it's moving on.
    for (let i = 12; i < before.length - 1; i++) expect(Math.hypot(before[i].x - before[i - 1].x, before[i].y - before[i - 1].y)).toBeGreaterThan(0.5);
  });
  it('never flies backwards in its fights as it moves between attacks', async () => {
    const { OWL_FIGHT } = await import('../src/data/adventure/owl.js');
    for (const [i, S] of OWL_FIGHT.stages.entries()) {
      let seed = i * 977 + 5;
      const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const f = new OwlFlight({ view: VIEW, random, ground: 600, trees: [], stones: [{ left: 64, right: 256 }, { left: 1024, right: 1216 }], order: S.order, patterns: S.patterns, enraged: Boolean(S.enraged), start: { x: 1440, y: 180 } });
      let was = null;
      for (let t = 0; t < 60; t += 1 / 60) {
        const now = f.update(1 / 60, { catX: 400 + Math.sin(t * 0.7) * 250, catY: 560 });
        if (was && ['hover', 'depth', 'glide'].includes(now.state) && now.x > 0 && now.x < VIEW.w) {
          const vx = (now.x - was.x) * 60;
          expect(Math.abs(vx) <= 20 || Math.sign(vx) === now.facing, `stage ${i + 1} ${now.state} at ${t.toFixed(2)} s`).toBe(true);
        }
        was = now;
      }
    }
  });
  it('aims its dive where the cat is as it dives, and doesn\'t follow him: he can dodge it', () => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [], order: ['swoop', 'hover'], patterns: { stuck: [true] }, start: { x: 900, y: 250 } });
    let catX = 400, aimed = null, stuck = null;
    for (let t = 0; t < 8 && !stuck; t += 1 / 60) {
      const now = f.update(1 / 60, { catX, catY: GROUND - 40 });
      if (now.move === 'swoopDive' && aimed === null) aimed = catX; // where he was as it dived
      if (now.move === 'swoopDive') catX += 6; // he runs off as it comes
      if ((now.move === 'dizzy' && now.state === 'swoop')) stuck = now;
    }
    expect(stuck).not.toBeNull();
    expect(stuck.x).toBeCloseTo(aimed, 0); // where he stood, not where he ran to
    expect(Math.abs(catX - stuck.x)).toBeGreaterThan(100);
  });
  it('slams into what the cat stands on: the ground under him, not an island over him', () => {
    const ISLAND = 330; // an island's top over the whole screen, above the ground (GROUND)
    const ground = (x, below = -Infinity) => (below <= ISLAND ? ISLAND : GROUND);
    for (const [catY, floor] of [[GROUND - 40, GROUND], [ISLAND - 40, ISLAND]]) {
      const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground, trees: [], order: ['swoop', 'hover'], patterns: { stuck: [true] } });
      let stuck = null;
      for (let t = 0; t < 8 && !stuck; t += 1 / 60) { const now = f.update(1 / 60, { catX: 300, catY }); if ((now.move === 'dizzy' && now.state === 'swoop')) stuck = now; }
      expect(stuck, `cat at ${catY}`).not.toBeNull();
      expect(stuck.y).toBeCloseTo(floor - FLIGHT.swoop.feet, 0);
    }
  });
  it('backs off from the cat before its dive, so he has time to dodge', () => {
    const CAT = 300;
    for (const start of [{ x: 350, y: 300 }, { x: 900, y: 300 }, { x: 150, y: 200 }]) {
      const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [], order: ['swoop', 'hover'], start });
      const frames = [];
      for (let t = 0; t < 6; t += 1 / 60) frames.push(f.update(1 / 60, { catX: CAT, catY: GROUND - 40 }));
      const windUp = frames.find((fr) => fr.move === 'swoopTuck');
      expect(windUp).toBeDefined();
      expect(Math.abs(windUp.x - CAT)).toBeGreaterThan(VIEW.w * FLIGHT.swoop.away * 0.8); // far from him as it winds up
    }
  });
  it('counts a hit only while it\'s open, and flies off hurt', () => {
    const results = [];
    const frames = run(40, {}, (f, now) => { results.push({ open: now.open, hit: f.hit() }); });
    expect(results.filter((r) => r.hit).length).toBeGreaterThan(0);
    expect(results.every((r) => !r.hit || r.open)).toBe(true);
    const hurt = frames.findIndex((f) => f.events.some((e) => e.type === 'hurt'));
    expect(frames[hurt].open).toBe(false); // one hit a weak moment: it's not open while hurt
    // First, furious, it shakes and shouts at the cat, facing him; then it flinches, knocked back.
    const after = frames.slice(hurt);
    expect(after[0].move).toBe('hurtRage');
    expect(after[0].events.some((e) => e.type === 'rage')).toBe(true);
    const to = after.findIndex((f) => f.move !== 'hurtRage');
    const rage = after.slice(0, to); // its first rage
    expect(rage.length / 60).toBeCloseTo(FLIGHT.hurt.rageS, 0);
    expect(rage.every((f) => !f.open && !f.harmful)).toBe(true);
    expect(after[to].move).toBe('hurt');
  });
});

describe('the Storm Owl\'s reactions in the chase', () => {
  const GROUND = 528, CAT_X = 260;
  // Its chase: no mistakes. hits: whether its attacks hurt the cat (as the game would tell it).
  const chase = (seconds, hits) => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [90], mistakes: false });
    const frames = [];
    let wait = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
      const now = f.update(1 / 60, { catX: CAT_X, catY: GROUND - 40 });
      wait = Math.max(0, wait - 1 / 60);
      const inCat = (x, y, pad) => Math.abs(x - CAT_X) < 32 + pad && y > GROUND - 80 - pad && y < GROUND + pad;
      const shot = now.shots.findIndex((s) => s.harmful && inCat(s.x, s.y, 10));
      if (hits && wait === 0 && (shot >= 0 || (now.harmful && inCat(now.x, now.y, 57)))) {
        if (shot >= 0) f.takeShot(shot);
        f.scored(); wait = 1.2;
      }
      frames.push(now);
    }
    return frames;
  };
  const reactions = (frames) => frames.flatMap((f) => f.events.filter((e) => e.type === 'react').map((e) => e.mood));
  it('makes no mistakes in the chase: never stuck, never dizzy', () => {
    expect(chase(60, false).some((f) => (f.move === 'dizzy' && f.state === 'swoop') || f.move === 'dizzy')).toBe(false);
  });
  it('fumes after the attacks the cat gets away from, and is embarrassed every third time in a row', () => {
    const frames = chase(60, false);
    const moods = reactions(frames);
    expect(moods.length).toBeGreaterThanOrEqual(4);
    moods.forEach((m, i) => expect(m).toBe((i + 1) % FLIGHT.mood.embarrassEvery === 0 ? 'embarrassed' : 'fume'));
    expect(frames.some((f) => f.move === 'fume')).toBe(true);
    expect(frames.some((f) => f.move === 'embarrassed')).toBe(true);
  });
  it('is enraged after missing again and again: quicker wind-ups, more feathers; calm again after a hit', () => {
    const frames = chase(80, false);
    const second = frames.findIndex((f) => f.enraged);
    // Enraged as its second miss is over (its feeling about that one shown then, or soon after).
    expect(reactions(frames.slice(0, second))).toHaveLength(FLIGHT.mood.rageAfter - 1);
    // Its feathers thrown enraged: more of them.
    const throws = frames.flatMap((f) => f.events.filter((e) => e.type === 'feathers').map((e) => ({ count: e.count, enraged: f.enraged })));
    expect(throws.find((t) => t.enraged).count).toBe(FLIGHT.mood.rage.feathers);
    expect(throws.find((t) => !t.enraged).count).toBe(FLIGHT.feathers.count);
    // Its wind-ups quicker: count its feathers' wind-up, calm and enraged.
    const tucks = [];
    let run = 0;
    frames.forEach((f, i) => {
      if (f.move === 'featherWindup') run++;
      else if (run) { tucks.push({ s: run / 60, enraged: frames[i - 1].enraged }); run = 0; }
    });
    expect(tucks.find((t) => t.enraged).s).toBeLessThan(tucks.find((t) => !t.enraged).s * 0.8);
    expect(chase(40, true).some((f) => f.enraged)).toBe(false); // hitting the cat, it stays calm
  });
  it('laughs after every attack that hurts him', () => {
    const moods = reactions(chase(40, true));
    expect(moods.length).toBeGreaterThanOrEqual(3);
    expect(new Set(moods)).toEqual(new Set(['laugh']));
  });
  it('laughs as soon as a feather hits him, and the feather is gone', () => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, mistakes: false });
    let now;
    do now = f.update(1 / 60, { catX: CAT_X, catY: GROUND - 40 }); while (!now.events.some((e) => e.type === 'feathers'));
    const before = now.shots.length;
    f.takeShot(0);
    expect(f.scored()).toBe(true);
    now = f.update(1 / 60, { catX: CAT_X, catY: GROUND - 40 });
    expect(now.shots).toHaveLength(before - 1);
    // It laughs as soon as its throw is done, its other feathers still flying.
    let laughed = null;
    for (let i = 0; i < 60 && !laughed; i++) {
      now = f.update(1 / 60, { catX: CAT_X, catY: GROUND - 40 });
      if (now.events.some((e) => e.type === 'react' && e.mood === 'laugh')) laughed = now;
    }
    expect(laughed).not.toBeNull();
    expect(laughed.shots.some((s) => !s.stuck)).toBe(true);
  });
  it('has no feelings about an attack that went wrong (its fight)', () => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [90] });
    const moods = [];
    for (let t = 0; t < 40; t += 1 / 60) {
      const now = f.update(1 / 60, { catX: CAT_X, catY: GROUND - 40 });
      for (const e of now.events) if (e.type === 'react') moods.push({ mood: e.mood, at: t });
    }
    // Its feathers and its guns (fume), then its stuck swoop (none) and its dizzy ram (none).
    expect(moods.map((m) => m.mood)).toEqual(['fume', 'fume']);
  });
});

describe('the Storm Owl chasing in a level', () => {
  const CAT_X = 500;
  const chase = (seconds, attacks = () => true, random = () => 0.5) => {
    const f = new OwlFlight({ view: VIEW, random, ground: 528, mistakes: false, chase: true, start: { x: -200, y: 170 } });
    const frames = [];
    for (let t = 0; t < seconds; t += 1 / 60) frames.push(f.update(1 / 60, { catX: CAT_X, catY: 488, attacks: attacks(t) }));
    return frames;
  };
  it('spends most of its time far away in the background, behind the cat (attacking in stretches, as in a level)', () => {
    const frames = chase(90, (t) => t % 30 < 10);
    const far = frames.filter((f) => f.far);
    expect(far.length / frames.length).toBeGreaterThan(0.6);
    const trailing = frames.filter((f) => f.state === 'trail');
    expect(trailing.filter((f) => f.x < CAT_X).length / trailing.length).toBeGreaterThan(0.9);
  });
  it('overtakes him now and then, still far away, then drops back', () => {
    let n = 0;
    const frames = chase(90, () => false, () => ((n = (n * 9301 + 49297) % 233280) / 233280));
    const ahead = frames.filter((f) => f.state === 'overtake');
    expect(ahead.length).toBeGreaterThan(0);
    expect(ahead.at(-1).x).toBeGreaterThan(CAT_X);
    expect(ahead.every((f) => f.harmful === false)).toBe(true);
    expect(['trail', 'overtake', 'zoom', 'loop', 'taunt', 'spy']).toContain(frames.at(-1).state); // only its background acts
  });
  it('attacks as soon as he reaches a stretch where it may, and often there', () => {
    const frames = chase(50, (t) => t > 20);
    const came = frames.findIndex((f) => f.state === 'come');
    expect(came / 60).toBeGreaterThan(20);
    expect(came / 60).toBeLessThan(26); // ready at once (after its act, if it's in one)
    const attacks = frames.filter((f, i) => ['feathers', 'swoop', 'ram'].includes(f.state) && frames[i - 1].state === 'come');
    expect(attacks.length).toBeGreaterThanOrEqual(2); // in 30 s (its guns' slow rockets take a while)
  });
  it('never attacks where the level says not to', () => {
    const frames = chase(60, () => false);
    expect(frames.some((f) => ['come', 'feathers', 'swoop', 'ram'].includes(f.state))).toBe(false);
    expect(frames.every((f) => f.far)).toBe(true);
  });
  it('comes forward to its full size to attack, once, then retreats into the background', () => {
    const frames = chase(70);
    const states = frames.map((f) => f.state).filter((s, i, all) => s !== all[i - 1]);
    const come = states.indexOf('come');
    expect(come).toBeGreaterThan(-1);
    // It calls out first: stops and shouts at him, far away.
    const coming = frames.filter((f) => f.state === 'come');
    expect(coming[0].move).toBe('shout');
    expect(coming[0].far).toBe(true);
    expect(['feathers', 'swoop', 'ram']).toContain(states[come + 1]);
    expect(states.slice(come + 2, come + 5)).toContain('retreat');
    const attacking = frames.filter((f) => ['feathers', 'swoop', 'ram'].includes(f.state));
    expect(attacking.every((f) => f.size === 1 && !f.far)).toBe(true);
    // Its attacks in turn, not one after another: trailing between them.
    const attacks = states.filter((s) => ['feathers', 'swoop', 'ram'].includes(s));
    expect(attacks.slice(0, 3)).toEqual(['feathers', 'ram', 'feathers']); // no swoop in a chase
    expect(frames.some((f) => f.state === 'swoop')).toBe(false);
  });
});

describe('the Storm Owl\'s acts in the background', () => {
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const run = (seconds, seed, attacks = false) => {
    const f = new OwlFlight({ view: VIEW, random: seeded(seed), ground: 528, mistakes: false, chase: true, start: { x: -200, y: 170 } });
    const frames = [];
    for (let t = 0; t < seconds; t += 1 / 60) frames.push(f.update(1 / 60, { catX: 500, catY: 488, attacks }));
    return frames;
  };
  it('puts on all its acts, far away in the background, harmless', () => {
    const seen = new Set([1, 2, 3, 4].flatMap((seed) => run(120, seed).map((f) => f.state)));
    for (const act of ['overtake', 'zoom', 'loop', 'taunt', 'spy']) expect(seen, act).toContain(act);
    for (const f of run(120, 5)) { expect(f.far).toBe(true); expect(f.harmful).toBe(false); }
  });
  it('zooms and loops cackling; taunts with a shout; spies with its eyes searching, then pops up shocked', () => {
    const frames = [1, 2, 3, 4].flatMap((seed) => run(120, seed));
    const moves = (state) => new Set(frames.filter((f) => f.state === state).map((f) => f.move));
    expect(moves('zoom')).toEqual(new Set(['cackle']));
    expect(moves('loop')).toEqual(new Set(['cackle']));
    expect(moves('taunt')).toContain('shout');
    expect(moves('spy')).toContain('search');
    expect(moves('spy')).toContain('shock');
  });
  it('loops the loop: round a whole circle, its body turning all the way round, and back where it began', () => {
    const frames = run(40, 1);
    const loop = frames.filter((f) => f.state === 'loop');
    expect(loop.length).toBeGreaterThan(0);
    const rolls = loop.map((f) => Math.abs(f.roll));
    expect(Math.max(...rolls)).toBeGreaterThan(Math.PI * 1.9);
    expect(Math.hypot(loop[0].x - loop.at(-1).x, loop[0].y - loop.at(-1).y)).toBeLessThan(10);
    const after = frames[frames.indexOf(loop.at(-1)) + 1];
    expect(after.roll).toBe(0);
  });
  it('favours showing off after a hit, taunting after a miss, spying when embarrassed', () => {
    const f = new OwlFlight({ view: VIEW, random: seeded(9), chase: true });
    const share = (mood, acts) => {
      f.mood = mood;
      const picks = Array.from({ length: 4000 }, () => f.pickAct());
      return picks.filter((a) => acts.includes(a)).length / picks.length;
    };
    expect(share(undefined, ['zoom', 'loop'])).toBeCloseTo(0.4, 1);
    expect(share('laugh', ['zoom', 'loop'])).toBeGreaterThan(0.6);
    expect(share('fume', ['taunt'])).toBeGreaterThan(0.3);
    expect(share('embarrassed', ['spy'])).toBeGreaterThan(0.35);
  });
});

describe('the Storm Owl stays in view', () => {
  it('never flies so high that its crest is cut off by the top of the view', () => {
    const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const chase of [false, true]) for (const seed of [1, 2, 3]) {
      const f = new OwlFlight({ view: VIEW, random: seeded(seed), ground: 528, branch: chase ? null : { x: 1050, y: 300 }, mistakes: false, chase });
      for (let t = 0; t < 90; t += 1 / 60) {
        const now = f.update(1 / 60, { catX: 400, catY: 488 });
        expect(now.y - FLIGHT.room.above * now.size, `${chase ? 'chase' : 'free'} ${now.state} at ${t.toFixed(2)}`).toBeGreaterThanOrEqual(FLIGHT.room.margin - 0.01);
      }
    }
  });
});

describe('the Storm Owl\'s feathers in a chase', () => {
  it('always come at him from the front: it throws them from ahead of him', () => {
    for (const catX of [200, 500, 800, 1000]) {
      const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: 528, mistakes: false, chase: true, start: { x: -200, y: 170 } });
      let thrown = null;
      for (let t = 0; t < 40 && !thrown; t += 1 / 60) {
        const now = f.update(1 / 60, { catX, catY: 488 });
        if (now.events.some((e) => e.type === 'feathers')) thrown = now;
      }
      expect(thrown, `cat at ${catX}`).not.toBeNull();
      expect(thrown.x, `cat at ${catX}`).toBeGreaterThan(catX + 100);
      expect(thrown.x).toBeLessThanOrEqual(VIEW.w * FLIGHT.feathers.edge + 1);
      expect(thrown.facing).toBe(-1); // facing back at him
    }
  });
});

describe('the Storm Owl\'s guns: one in each wing, both forwards', () => {
  it('fires from both wings in turn, towards the cat, every rocket bursting on the ground or flying off the view', () => {
    for (const catX of [260, 600]) {
      const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: 528 });
      const fires = [], booms = [];
      let gone = 0, flewOff = 0, prev = [];
      for (let t = 0; t < 25; t += 1 / 60) {
        const now = f.update(1 / 60, { catX, catY: 488 });
        for (const e of now.events) { if (e.type === 'fire') fires.push(e); if (e.type === 'boom') booms.push(e); }
        const rockets = f.shots.filter((s) => s.kind === 'rocket');
        const lost = prev.filter((p) => !rockets.includes(p) && !p.dead);
        const offView = (p) => p.x < 0 || p.x > VIEW.w || p.y < 0 || p.y > VIEW.h;
        flewOff += lost.filter(offView).length;
        gone += lost.filter((p) => !offView(p)).length;
        prev = rockets;
      }
      expect(fires.map((e) => e.side)).toEqual(['back', 'front', 'back', 'front', 'back', 'front']);
      // Both wings fire towards the cat.
      for (const e of fires) expect(Math.sign(Math.cos(e.angle))).toBe(Math.sign(catX - e.x));
      // Every rocket ends bursting on the ground, or flies on over him off the view (never vanishing).
      expect(booms.length + flewOff).toBe(6);
      expect(booms.length).toBeGreaterThanOrEqual(3);
      expect(gone).toBe(0);
    }
  });
});

describe('the Storm Owl\'s rockets: slow, exploding', () => {
  it('fly slowly, and explode on the cat when one hits him, as they do on the ground', () => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: 528 });
    let rocket = null, now;
    for (let t = 0; t < 20 && !rocket; t += 1 / 60) { now = f.update(1 / 60, { catX: 300, catY: 488 }); rocket = now.shots.find((s) => s.kind === 'rocket'); }
    expect(rocket).toBeTruthy();
    expect(FLIGHT.guns.top).toBeLessThanOrEqual(400); // slow: at most 400 px a second
    const index = now.shots.indexOf(rocket);
    f.takeShot(index);
    now = f.update(1 / 60, { catX: 300, catY: 488 });
    const boom = now.events.find((e) => e.type === 'boom');
    expect(boom).toMatchObject({ on: 'cat' });
    expect(now.shots.includes(rocket)).toBe(false);
  });
});

describe('the Storm Owl\'s rockets: dodgeable', () => {
  it('fly straight, aimed in a pattern round where the cat was (some over him, some short), its guns pointing there first', () => {
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: 528 });
    const aims = [], pointed = [];
    let rocket = null, angle = null;
    for (let t = 0; t < 25; t += 1 / 60) {
      const now = f.update(1 / 60, { catX: 300 + t * 20, catY: 488 }); // he moves: it doesn't follow him
      for (const e of now.events) if (e.type === 'fire') { aims.push(e.angle); pointed.push(now.gunAim); }
      if (!rocket) { rocket = f.shots.find((s) => s.kind === 'rocket'); angle = rocket?.angle; }
    }
    expect(aims).toHaveLength(6);
    // Its shots go different ways: the pattern, not all at him.
    const spread = (Math.max(...aims) - Math.min(...aims)) * 180 / Math.PI;
    expect(spread).toBeGreaterThan(20);
    // Each rocket flies straight.
    expect(rocket.angle).toBe(angle);
    // Its guns point where each shot goes.
    pointed.forEach((p, i) => expect(p).toBeCloseTo(aims[i], 5));
  });
});

describe('the Storm Owl in a chase, drawn', () => {
  // The owner's bug (2026-11-28): taunting him, its flight was played from before its start, and its
  // wings stretched long and thin down the screen. Every part keeps its drawn shape in every move.
  it('never stretches a part out of shape, nor plays a move from before its start', async () => {
    const { readFileSync } = await import('node:fs');
    const { OWL_MOVES, owlMotion, owlPose, stepOwlMotion } = await import('../src/systems/adventure/owlRig.js');
    const { parts } = JSON.parse(readFileSync(new URL('../public/assets/adventure/autumn/storm-owl/owl.json', import.meta.url), 'utf8'));
    for (const start of [1, 2, 3, 4]) {
      let seed = start * 7919;
      const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const f = new OwlFlight({ view: VIEW, random, ground: () => 600, mistakes: false, chase: true, start: { x: -200, y: 160 } });
      const motion = owlMotion();
      for (let i = 0; i < 60 * 30; i++) {
        f.pan(7, 0);
        const now = f.update(1 / 60, { catX: 450, catY: 540, attacks: (i / 60) % 20 > 12 });
        expect(now.moveS).toBeGreaterThanOrEqual(0);
        const m = OWL_MOVES[now.move], pose = m.pose(now.moveS % m.loop);
        const life = stepOwlMotion(motion, { bob: pose.bob, x: now.x, y: now.y, way: now.shown }, 1 / 60);
        for (const p of facingParts(owlPose(parts, pose, undefined, now.moveS, null, life), now.facing)) { // its pose (its turn's squash aside)
          const [a, b] = [Math.abs(p.scaleX), Math.abs(p.scaleY)];
          expect(Math.max(a, b) / Math.min(a, b), `${now.state} ${now.move} ${p.key}`).toBeLessThan(2);
        }
      }
    }
  });
});

describe('the Storm Owl beaten', () => {
  // The owner's choice (2026-11-29): knocked out and falling.
  it('is shocked, falls onto its back, lies knocked out, sits up embarrassed, flaps off and is gone', () => {
    const GROUND = 600;
    const f = new OwlFlight({ view: VIEW, random: () => 0.5, ground: GROUND, trees: [], order: ['hover'], start: { x: 640, y: 250 } });
    f.update(1 / 60, { catX: 300, catY: 560 });
    f.defeat();
    const frames = [];
    for (let t = 0; t < 12; t += 1 / 60) {
      const now = f.update(1 / 60, { catX: 300, catY: 560 });
      frames.push(now);
      if (now.events.some((e) => e.type === 'gone')) break;
    }
    const moves = frames.map((fr) => fr.move).filter((m, i, all) => m !== all[i - 1]);
    expect(moves).toEqual(['shock', 'koFall', 'ko', 'embarrassed', 'weakFly']);
    expect(frames.at(-1).events.some((e) => e.type === 'gone')).toBe(true);
    expect(frames.every((fr) => !fr.harmful && !fr.open)).toBe(true); // harmless, and can't be hit
    // It lands on the ground, on its back (turned back from the way it faces), with a thump.
    const landed = frames.findIndex((fr) => fr.events.some((e) => e.type === 'thud'));
    expect(frames[landed].y).toBeCloseTo(GROUND - FLIGHT.defeat.lieUp, 0);
    const lying = frames.filter((fr) => fr.move === 'ko');
    expect(Math.abs(lying.at(-1).roll)).toBeCloseTo(FLIGHT.defeat.lie, 1);
    // Away into the distance: smaller as it goes.
    expect(frames.at(-1).size).toBeLessThan(0.6);
  });
});
