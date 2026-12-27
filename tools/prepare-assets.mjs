// Copies the sprites the game uses into public/assets, with web-friendly names and sizes.
// Run: npm run assets
import sharp from 'sharp';
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIDI_MOVES } from '../src/data/adventure/sidi.js';
import { STRIP_CHARACTERS } from '../src/data/adventure/stripCharacters.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'images', 'sprites');
const DEST = join(ROOT, 'public', 'assets', 'sprites');

const SETS = [
  // (The runner's characters, the family, its bosses, the dog and the birds, moved to legacy/runner
  // with the runner on 2026-12-27, and this tool's runner part with them.)
  // The test character for new levels and worlds, tried with ?cat=battle. Cut by tools/cut-battle-cat.mjs,
  // and kept at the size it's drawn, which is the game cat's size.
  { dir: 'battle-cat', out: 'battle-cat', scale: 1, anims: { Idle: 8, Run: 8, Shoot: 8, Hit: 3, Defeated: 5, Jump: 4, Slide: 4, Dash: 4, Climb: 6, ClimbUp: 4, ClimbDown: 6, Hang: 1 } },
  // The same cat with bare paws, as he starts each adventure level. Cut by tools/cut-battle-cat.mjs.
  // (No rage or magic bolt frames for any of the cats: both moves are gone, the owner's choice,
  // 2026-12-27. Their cut frames stay in images/sprites, should they come back.)
  { dir: 'battle-cat-paws', out: 'battle-cat-paws', scale: 1, anims: { Idle: 4, Run: 8, Jump: 4, Slide: 4, Hit: 3, Defeated: 3, Dash: 4, Climb: 6, ClimbUp: 4, ClimbDown: 6, Hang: 1 } },
  // The new Adventure Paws cat, from the owner's ChatGPT strips, cut by tools/cut-paws-cat.mjs to his
  // taller frame (PAWS_FRAME): every move of his own with bare paws.
  { dir: 'paws-cat/frames', out: 'paws-cat', scale: 1, anims: { Idle: 6, Run: 8, Jump: 4, Slide: 4, Swipe: 4, Dash: 4, Hit: 3, Defeated: 5, Victory: 6, Climb: 6, ClimbUp: 4, ClimbDown: 6, Swim: 6, SwimFloat: 4, Dance: 6, ShowOff: 12, RopeHang: 4, RopeGrab: 3 } },
  // With the minigun: the moves drawn only with bare paws (his swipe, pull-up, slide, dash, hit,
  // knock-out, dance and showing off), the minigun gone for that moment, until
  // they're drawn with it.
  { dir: 'paws-cat/frames', out: 'paws-cat-armed', scale: 1, anims: { Swipe: 4, ClimbUp: 4, Slide: 4, Dash: 4, Hit: 3, Defeated: 5, Swim: 6, SwimFloat: 4, Dance: 6, ShowOff: 12, RopeHang: 4, RopeGrab: 3 } },
  // His own standing, running, jumping, shooting and climbing (the minigun on his back) with the minigun.
  { dir: 'paws-cat/frames-minigun', out: 'paws-cat-armed', scale: 1, anims: { Idle: 6, Run: 8, Jump: 4, Shoot: 6, RunShoot: 8, Climb: 6 } },
  // Sidi the fox, Pix's helper: her moves (data/adventure/sidi.js), cut by tools/cut-sidi.mjs.
  {
    dir: 'sidi/frames', out: 'sidi', scale: 1,
    anims: Object.fromEntries(Object.entries(SIDI_MOVES).filter(([, m]) => m.frames).map(([name, m]) => [name, m.frames])),
  },
  // Rocco and his helper rats (data/adventure/stripCharacters.js), cut by tools/cutCharacter.mjs.
  ...STRIP_CHARACTERS.map((ch) => ({ dir: `${ch.folder}/frames`, out: ch.id, scale: 1, anims: ch.moves })),
];

rmSync(DEST, { recursive: true, force: true });
// Several sets can fill one folder (the new cat's own moves and his stand-ins).
for (const set of SETS) {
  const outDir = join(DEST, set.out);
  mkdirSync(outDir, { recursive: true });
  for (const [anim, count] of Object.entries(set.anims)) {
    for (let i = 1; i <= count; i++) {
      const img = sharp(join(SRC, set.dir, `${anim} (${i}).png`));
      const { width } = await img.metadata();
      await img
        .resize({ width: Math.round(width * set.scale) })
        .extend({ top: set.pad ?? 0, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ compressionLevel: 9 })
        .toFile(join(outDir, `${anim.toLowerCase()}-${i}.png`));
    }
  }
}
console.log('Sprites prepared in public/assets/sprites');
