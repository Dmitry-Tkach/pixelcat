// Sidi's senses and her ways of scoring, for her brain (utilityBrain.js; her actions are data in
// data/adventure/sidiBrain.js). No Phaser: AdventureSidi.js describes the level's things plainly
// and these turn them into targets and score them, so her choices can be tested.
import { tagsOf } from './targetTags.js';

/**
 * Her targets: the things near Pix she could do something to, as plain targets: { ref (the thing
 * itself), tags, x, y, distance (cells from Pix), neighbours (other enemies within `crowd` cells of
 * it), biting (a biter: open, or about to be) }. `things`: [{ ref, type, info, x, y, stunned, biting }],
 * dead and frozen ones already left out. Further from Pix than `reach` cells, a thing isn't seen.
 */
export function senseTargets(pix, things, { tile, reach, crowd }) {
  const near = things.map((t) => ({ ...t, distance: Math.hypot(t.x - pix.x, t.y - pix.y) / tile })).filter((t) => t.distance <= reach);
  const enemies = near.filter((t) => t.type !== 'biter' && t.type !== 'job');
  return near.map((t) => ({
    ref: t.ref,
    tags: tagsOf(t),
    x: t.x,
    y: t.y,
    distance: t.distance,
    neighbours: t.type === 'job' || t.type === 'biter' ? 0
      : enemies.filter((e) => e !== t && Math.hypot(e.x - t.x, e.y - t.y) <= crowd * tile).length,
    biting: Boolean(t.biting),
  }));
}

// Her ways of scoring (each: target, context, settings => 0 to 1, or more for a bonus), used by
// name from her actions' data.
export const SIDI_CONSIDERATIONS = {
  // The nearer Pix, the more it matters: 1 beside him, falling to `floor` at `reach` cells, and
  // nothing past it.
  near: (t, c, { reach, floor = 0.3 }) => (t.distance > reach ? 0 : 1 - (1 - floor) * (t.distance / reach)),
  // Alone: 1; with other enemies near it, `crowded` (a punch takes one at a time).
  alone: (t, c, { crowded }) => (t.neighbours === 0 ? 1 : crowded),
  // With others near it: 1, more for each up to `most`; alone, `single` (a blast for a group).
  group: (t, c, { single, each = 0.2, most = 3 }) => (t.neighbours === 0 ? single : 1 + each * (Math.min(t.neighbours, most) - 1)),
  // Out of Pix's reach (flying): `bonus` times as much, as he can't deal with it himself.
  flying: (t, c, { bonus }) => (t.tags.includes('air') ? bonus : 1),
  // Biting now or about to: 1; calm, `calm` (it matters less while it's safe).
  biting: (t, c, { calm }) => (t.biting ? 1 : calm),
  // Not while she's catching her breath (after the decoy).
  rested: (t, c) => (c.resting ? 0 : 1),
};
