// Character manifests. To swap a character's art, replace its frames in public/assets/sprites
// and update its entry here. Game code only uses the role names (run, catch, lose, ...).
//
// `file` is the frame name prefix, `frames` the frame count. `frameList` plays only those frames.
// `face` is where the face is in the first idle frame, as a square, for the HUD's little portraits.

import { BATTLE_CATS } from './adventure/heroes.js';

export const CHARACTERS = {
  // The adventure's hero, with the minigun and with bare paws: see data/adventure/heroes.js. (The
  // runner's characters, the family, its bosses, the dog and the birds, are in legacy/runner since
  // 2026-12-27.)
  ...BATTLE_CATS,
};

export const animKey = (character, role) => `${character}-${role}`;

// The texture key of a character's first idle frame, which their `face` is measured on.
export function idleFrameKey(character) {
  const { file, frameList } = CHARACTERS[character].anims.idle;
  return `${character}-${file}-${frameList?.[0] ?? 1}`;
}
export const frameKey = (character, file, index) => `${character}-${file}-${index}`;
