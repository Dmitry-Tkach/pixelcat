// Sidi's brain, as data: what she can do, to what, at what cost, and how much each matters. Her
// brain (systems/adventure/brain/utilityBrain.js) scores every action against everything near Pix
// and the help key sends her to do the best one; the help button shows its `label` first. How it
// scores is by name from systems/adventure/brain/sidiSenses.js (SIDI_CONSIDERATIONS); what each
// action does in the game is her `perform` in systems/adventure/AdventureSidi.js.
//
// To give her a new behaviour: add an action here, and its move in AdventureSidi.js's performers.
// To make her understand a new enemy or trap: give it its tags (brain/targetTags.js).
import { SIDI_BOMB, SIDI_HELP } from './sidi.js';

// What she sees: things within `reach` cells of Pix; enemies within `crowd` cells of each other
// count as a group.
export const SIDI_SENSES = { reach: SIDI_BOMB.reach, crowd: 3 };

// Her actions. cost: the share of her energy bar it uses (1: all of it). needs / refuses: the tags a
// target must have / mustn't (brain/targetTags.js). weight and considers: how its score is made.
export const SIDI_ACTIONS = [
  // A call spot near Pix: always first (its weight is far above any other).
  { id: 'job', label: 'Help!', cost: 0, weight: 100, needs: ['job'] },
  // Her air strike: a dive and a punch, for one enemy alone that a punch knocks out. It follows its
  // target as it moves, so it's the one for flying enemies (and the more welcome there: Pix can't
  // reach them).
  {
    id: 'strike', label: 'Strike!', cost: 1, weight: 1, needs: ['enemy', 'soft'],
    considers: [{ name: 'near', reach: SIDI_SENSES.reach }, { name: 'alone', crowded: 0.3 }, { name: 'flying', bonus: 1.5 }],
  },
  // Her bomb: it stuns every enemy near where it bursts, for a group, or for a spiky one she can't
  // punch. It falls, so it misses anything flying; and one already dizzy needs no bomb.
  {
    id: 'bomb', label: 'Bomb!', cost: 1, weight: 1, needs: ['enemy', 'ground'], refuses: ['air', 'stunned'],
    considers: [{ name: 'near', reach: SIDI_SENSES.reach }, { name: 'group', single: 0.6 }],
  },
  // Stunning a biter: a punch on its head, and it stays shut, safe to stand or bounce on, for
  // `stunMs`. Cheaper than an attack: it only makes a moment safe, and Pix still has the jump to do.
  {
    id: 'stun', label: 'Stun!', cost: 0.5, weight: 1.2, needs: ['biter'], refuses: ['stunned'], stunMs: 5000,
    considers: [{ name: 'near', reach: 5 }, { name: 'biting', calm: 0.7 }],
  },
  // The decoy: she draws a gunner's fire. Free, but she must catch her breath after it; it's what
  // she does when there's no energy for more.
  {
    id: 'decoy', label: 'Decoy!', cost: 0, weight: 0.5, needs: ['shooter'],
    considers: [{ name: 'near', reach: SIDI_HELP.decoy.reach }, { name: 'rested' }],
  },
];

/** One of her actions, by its id. */
export const sidiAction = (id) => SIDI_ACTIONS.find((a) => a.id === id);
