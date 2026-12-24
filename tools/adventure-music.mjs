// Makes the copies of the adventure's recorded music the game plays (data/adventure/recordings.js):
// each owner's file made into AAC at RECORDING_KBPS, smaller to download, in public/. The owner's file
// is only read. Uses macOS's own afconvert; elsewhere, or with no change to the owner's file since the
// copy was made, the copy is kept as it is.
// Run: node tools/adventure-music.mjs (part of npm run assets).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADVENTURE_RECORDINGS, RECORDING_KBPS } from '../src/data/adventure/recordings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const hasAfconvert = (() => { try { execFileSync('which', ['afconvert'], { stdio: 'ignore' }); return true; } catch { return false; } })();

for (const [name, { source, file }] of Object.entries(ADVENTURE_RECORDINGS)) {
  const from = join(ROOT, source), to = join(ROOT, 'public', file);
  if (!existsSync(from)) { console.log(`${name}: no ${source} yet`); continue; }
  if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs) { console.log(`${name}: up to date`); continue; }
  if (!hasAfconvert) { console.log(`${name}: afconvert (macOS) is needed to make ${file}: kept as it is`); continue; }
  mkdirSync(dirname(to), { recursive: true });
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(RECORDING_KBPS * 1000), from, to]);
  console.log(`${name}: ${(statSync(from).size / 1e6).toFixed(1)} MB -> ${(statSync(to).size / 1e6).toFixed(1)} MB`);
}
