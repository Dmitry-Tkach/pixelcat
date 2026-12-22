// A utility brain: how a character with choices (Sidi now, others later) picks what to do. It knows
// nothing about any one character, so any of them can use it with their own actions and their own
// ways of scoring. No Phaser, so it can be tested.
//
// What it's given:
// - targets: what's around, each a plain object with `tags` (what it is: 'enemy', 'air', 'spiky'...)
//   and whatever its character's considerations read (its distance, its neighbours...). The
//   character's senses make them from the game's things (for Sidi: brain/sidiSenses.js).
// - actions: what the character can do, as data:
//     { id, cost = 0, weight = 1, needs = [], refuses = [], considers = [{ name, ...settings }] }
//   It can be done to a target that has every tag in `needs` and none in `refuses`, and only with
//   at least `cost` energy. Its score is its `weight` times every consideration's answer (each 0 to
//   1, or more for a bonus): a consideration answering 0 rules it out.
// - considerations: the ways of scoring, by name: (target, context, settings) => a number. A new way
//   of scoring is a new entry here, used by name from the actions' data.
// - context: what the character knows of itself (its energy, whether it's resting...).
//
// It scores every action against every target and picks the highest. It also says what it would
// have done with more energy (`wanted`), for "I'm ready in 3 seconds!".

/** Whether `action` can be done to `target` at all, by their tags (energy aside). */
export function fits(action, target) {
  const tags = target.tags ?? [];
  return (action.needs ?? []).every((t) => tags.includes(t)) && !(action.refuses ?? []).some((t) => tags.includes(t));
}

/** An action's score against a target: its weight times every consideration's answer (0: not at all). */
export function scoreOption(action, target, context, considerations) {
  let score = action.weight ?? 1;
  for (const { name, ...settings } of action.considers ?? []) {
    const consider = considerations[name];
    if (!consider) throw new Error(`no consideration named "${name}" (action "${action.id}")`);
    score *= Math.max(0, consider(target, context, settings));
    if (score <= 0) return 0;
  }
  return score;
}

/**
 * Every option worth doing, best first: [{ action, target, score, affordable }]. `affordable`: there's
 * the energy for it (context.energy, compared with the action's cost).
 */
export function rankOptions(actions, targets, context, considerations) {
  const options = [];
  for (const action of actions) {
    for (const target of targets) {
      if (!fits(action, target)) continue;
      const score = scoreOption(action, target, context, considerations);
      if (score > 0) options.push({ action, target, score, affordable: (context.energy ?? Infinity) >= (action.cost ?? 0) });
    }
  }
  return options.sort((a, b) => b.score - a.score);
}

/**
 * What to do now: { best, wanted }. best: the highest-scoring option there's the energy for, or
 * null. wanted: a better one it lacks the energy for, or null.
 */
export function chooseAction(actions, targets, context, considerations) {
  const ranked = rankOptions(actions, targets, context, considerations);
  const best = ranked.find((o) => o.affordable) ?? null;
  const top = ranked[0] ?? null;
  return { best, wanted: top && !top.affordable && (!best || top.score > best.score) ? top : null };
}
