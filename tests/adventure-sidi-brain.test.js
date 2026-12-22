import { describe, expect, it } from 'vitest';
import { chooseAction, fits, rankOptions, scoreOption } from '../src/systems/adventure/brain/utilityBrain.js';
import { tagsOf } from '../src/systems/adventure/brain/targetTags.js';
import { SIDI_CONSIDERATIONS, senseTargets } from '../src/systems/adventure/brain/sidiSenses.js';
import { SIDI_ACTIONS, SIDI_SENSES, sidiAction } from '../src/data/adventure/sidiBrain.js';
import { biterStep, biterThreat } from '../src/systems/adventure/biterLogic.js';

const TILE = 64;

describe('the utility brain', () => {
  const considerations = { half: () => 0.5, never: () => 0, double: () => 2 };
  const target = { tags: ['enemy', 'air'] };

  it('fits an action to a target by its tags', () => {
    expect(fits({ needs: ['enemy'] }, target)).toBe(true);
    expect(fits({ needs: ['enemy', 'ground'] }, target)).toBe(false);
    expect(fits({ needs: ['enemy'], refuses: ['air'] }, target)).toBe(false);
    expect(fits({}, target)).toBe(true);
  });

  it('scores by weight times every consideration, and 0 rules it out', () => {
    expect(scoreOption({ id: 'a', weight: 2, considers: [{ name: 'half' }] }, target, {}, considerations)).toBe(1);
    expect(scoreOption({ id: 'a', considers: [{ name: 'half' }, { name: 'double' }] }, target, {}, considerations)).toBe(1);
    expect(scoreOption({ id: 'a', considers: [{ name: 'never' }, { name: 'double' }] }, target, {}, considerations)).toBe(0);
    expect(() => scoreOption({ id: 'a', considers: [{ name: 'nope' }] }, target, {}, considerations)).toThrow(/nope/);
  });

  it('picks the best it can afford, and says what it wanted', () => {
    const actions = [
      { id: 'big', cost: 1, weight: 3 },
      { id: 'small', cost: 0, weight: 1 },
    ];
    expect(chooseAction(actions, [target], { energy: 1 }, considerations).best.action.id).toBe('big');
    const poor = chooseAction(actions, [target], { energy: 0 }, considerations);
    expect(poor.best.action.id).toBe('small');
    expect(poor.wanted.action.id).toBe('big');
    expect(chooseAction(actions, [], { energy: 1 }, considerations)).toEqual({ best: null, wanted: null });
    expect(rankOptions(actions, [target], { energy: 1 }, considerations).map((o) => o.action.id)).toEqual(['big', 'small']);
  });
});

describe('the tags of what is in a level', () => {
  it('tells walkers, spiky ones, gunners, birds, biters and jobs apart', () => {
    expect(tagsOf({ type: 'walker', info: { stompable: true } })).toEqual(['enemy', 'ground', 'soft']);
    expect(tagsOf({ type: 'walker', info: { stompable: false } })).toEqual(['enemy', 'ground', 'spiky']);
    expect(tagsOf({ type: 'gunner', info: { stompable: true } })).toEqual(['enemy', 'ground', 'soft', 'shooter']);
    expect(tagsOf({ type: 'bird' })).toEqual(['enemy', 'air', 'soft']);
    expect(tagsOf({ type: 'biter' })).toEqual(['trap', 'biter']);
    expect(tagsOf({ type: 'job' })).toEqual(['job']);
    expect(tagsOf({ type: 'walker', info: { stompable: true }, stunned: true })).toContain('stunned');
    expect(tagsOf({ type: 'walker', info: { stompable: true, tags: ['heavy'] } })).toContain('heavy');
  });
});

describe("Sidi's brain", () => {
  const pix = { x: 0, y: 0 };
  const at = (cells, more = {}) => ({ ref: {}, x: cells * TILE, y: 0, ...more });
  const walker = (cells, more) => at(cells, { type: 'walker', info: { stompable: true }, ...more });
  const spiky = (cells) => at(cells, { type: 'walker', info: { stompable: false } });
  const gunner = (cells) => at(cells, { type: 'gunner', info: { stompable: true } });
  const bird = (cells) => at(cells, { type: 'bird', info: {} });
  const biter = (cells, biting = true) => at(cells, { type: 'biter', biting });
  const decide = (things, context = {}) => {
    const targets = senseTargets(pix, things, { tile: TILE, ...SIDI_SENSES });
    return chooseAction(SIDI_ACTIONS, targets, { energy: 1, resting: false, ...context }, SIDI_CONSIDERATIONS);
  };
  const choice = (things, context) => decide(things, context).best?.action.id ?? null;

  it('punches an enemy alone, and bombs a group', () => {
    expect(choice([walker(4)])).toBe('strike');
    expect(choice([walker(4), walker(5)])).toBe('bomb');
  });

  it("bombs a spiky one (no punch on spikes), and never bombs a flyer (it'd miss)", () => {
    expect(choice([spiky(4)])).toBe('bomb');
    expect(choice([bird(4)])).toBe('strike');
    expect(choice([bird(4), bird(5)])).toBe('strike'); // a flock: still no bomb
    // A flyer matters more than a walker as far away: Pix can't reach it.
    expect(decide([walker(4), bird(-4)]).best.target.tags).toContain('air');
    // Together, they're a group: the bomb for the walker.
    expect(choice([walker(4), bird(4)])).toBe('bomb');
  });

  it('a call spot comes first, whatever else is near', () => {
    expect(choice([walker(2), at(0, { type: 'job' })])).toBe('job');
  });

  it('stuns a biter near Pix for half a bar, and not one already stunned', () => {
    expect(choice([biter(2)], { energy: 0.5 })).toBe('stun');
    expect(choice([at(2, { type: 'biter', biting: true, stunned: true })], { energy: 1 })).toBe(null);
    expect(choice([biter(8)])).toBe(null); // too far from Pix to matter
  });

  it('with too little energy, draws a gunner as a decoy, or says when she is ready', () => {
    expect(choice([gunner(5)], { energy: 0.2 })).toBe('decoy');
    expect(choice([gunner(5)], { energy: 0.2, resting: true })).toBe(null);
    const waiting = decide([walker(4)], { energy: 0.4 });
    expect(waiting.best).toBe(null);
    expect(waiting.wanted.action.id).toBe('strike');
  });

  it('with a full bar, punches a lone gunner rather than draw its fire', () => {
    expect(choice([gunner(5)])).toBe('strike');
  });

  it("doesn't bomb an enemy already dizzy from her bomb", () => {
    const dizzy = walker(4, { stunned: true });
    expect(choice([dizzy, walker(5, { stunned: true })])).toBe('strike');
  });

  it('sees nothing past her reach', () => {
    expect(choice([walker(SIDI_SENSES.reach + 1)])).toBe(null);
  });

  it('names a known consideration in every action, and a performer id for each', () => {
    for (const action of SIDI_ACTIONS) {
      for (const { name } of action.considers ?? []) expect(SIDI_CONSIDERATIONS[name], `${action.id}: ${name}`).toBeTypeOf('function');
    }
    expect(SIDI_ACTIONS.map((a) => a.id).sort()).toEqual(['bomb', 'decoy', 'job', 'strike', 'stun']);
    expect(sidiAction('stun').stunMs).toBeGreaterThan(0);
  });
});

describe('a biter stunned by Sidi', () => {
  it('is held shut at the start of its calm until the stun runs out, then goes on', () => {
    expect(biterStep(1000, 0, 16)).toEqual({ ms: 1016, stunLeft: 0 });
    expect(biterStep(3000, 500, 16)).toEqual({ ms: 0, stunLeft: 484 });
    expect(biterStep(0, 10, 16)).toEqual({ ms: 0, stunLeft: 0 });
    expect(biterThreat({ phase: 'open' })).toBe(true);
    expect(biterThreat({ phase: 'warn' })).toBe(true);
    expect(biterThreat({ phase: 'calm' })).toBe(false);
  });
});

describe('tags of a thing with no data', () => {
  it("doesn't trip over a missing info", () => {
    expect(tagsOf({ type: 'bird', info: null })).toEqual(['enemy', 'air', 'soft']);
  });
});
