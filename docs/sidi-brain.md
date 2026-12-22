# Sidi's brain, and brains for other characters

Sidi chooses what to do with a **utility brain**: she scores every action she could do against
everything near Pix, and does the best. The help key (E) and the help button both ask it, so the
button always shows what the key will do ("Strike!", "Bomb!", "Stun!").

It's in four layers, each in its own file, so new behaviour is mostly new data.

| Layer | File | What it does |
| --- | --- | --- |
| Tags | `src/systems/adventure/brain/targetTags.js` | What a thing is: `enemy`, `air`, `ground`, `soft`, `spiky`, `shooter`, `biter`, `job`, `stunned`. Shared by every character. |
| Senses | `src/systems/adventure/brain/sidiSenses.js` | Turns the level's things into plain targets (distance from Pix, neighbours, biting), and Sidi's ways of scoring (`SIDI_CONSIDERATIONS`). |
| Brain | `src/systems/adventure/brain/utilityBrain.js` | Scores actions × targets and picks the best she can afford; knows nothing about Sidi. |
| Actions (data) | `src/data/adventure/sidiBrain.js` | Each action: its button word, energy cost, the tags it needs or refuses, its weight and how it scores. |
| Performers | `src/systems/adventure/AdventureSidi.js` (`perform`) | What each action does in the game: her flight, dive, bomb, decoy, jobs. |

None of the first four uses Phaser, so all of them are tested (`tests/adventure-sidi-brain.test.js`).

## How a score is made

An action's score is its `weight` times each of its considerations (each 0 to 1, or above 1 for a
bonus). A consideration answering 0 rules the action out. For example, the strike:

- `near`: 1 beside Pix, less further off, 0 past her reach;
- `alone`: 1 if no other enemy is near it, 0.3 if it's in a group (a punch takes one at a time);
- `flying`: 1.5 for a flyer (Pix can't reach it himself).

The bomb uses `group` instead of `alone`, and refuses `air` (it falls, so it misses a flyer). So a
lone walker gets the strike, a group gets the bomb, and a bird always gets the strike.

## Adding things

- **A new enemy or trap:** describe it in `AdventureSidi.sense()` with a `type`, and give that type
  its tags in `targetTags.js`. Or add `tags: [...]` to the kind's own data (e.g. in `enemies.js`).
  Every action that fits its tags will consider it.
- **A new behaviour for Sidi:** add an action to `SIDI_ACTIONS`, and its move to `perform` in
  `AdventureSidi.js`. If it needs a new way of scoring, add it to `SIDI_CONSIDERATIONS` and use it by
  name. Then add a test of the situation it's for.
- **A brain for another character** (a boss, a new helper): reuse `utilityBrain.js` and
  `targetTags.js`; give it its own senses, considerations, actions (data) and performers, the way
  Sidi's are made.

## Tuning

Change the numbers in `SIDI_ACTIONS` (weights, costs, `crowded`, `bonus`, reaches), then run
`npm test`: the tests in `adventure-sidi-brain.test.js` describe the choices she must still make
(a group gets the bomb, a flyer never does, a call spot comes first...).
