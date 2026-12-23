// What a thing in a level is, as tags the brains read (utilityBrain.js): one list for every
// character, so a new enemy or trap is understood by all of them at once. No Phaser.
//
// The tags so far:
//   enemy    something that fights Pix (a walker, a gunner, a bird)
//   ground   it walks or stands on the ground; air: it flies (a bomb falls past it)
//   soft     a stomp or a punch knocks it out; spiky: it hurts whoever touches it (no punch)
//   shooter  it shoots (it can be drawn to shoot at a decoy)
//   stunned  dizzy already
//   job      one of Sidi's call spots
//   thrower  a set piece's stone thrower (the Rising Shaft's Rocco): drawn off by a decoy, never
//            fought (he's no enemy: no strike, no bomb)
// A kind's data can add its own (`tags`, in its entry in data/adventure/enemies.js, gunners.js...).

/**
 * The tags of a thing, from a plain description: { type ('walker', 'gunner', 'bird', 'job' or 'thrower'), info
 * (its kind's data, if any), stunned }.
 */
export function tagsOf({ type, info, stunned = false }) {
  info ??= {};
  const tags = [];
  if (type === 'walker' || type === 'gunner') tags.push('enemy', 'ground', info.stompable === false ? 'spiky' : 'soft');
  if (type === 'gunner') tags.push('shooter');
  if (type === 'bird') tags.push('enemy', 'air', 'soft');
  if (type === 'job') tags.push('job');
  if (type === 'thrower') tags.push('thrower');
  if (stunned) tags.push('stunned');
  for (const tag of info.tags ?? []) if (!tags.includes(tag)) tags.push(tag);
  return tags;
}
