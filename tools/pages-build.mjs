// Builds the game for GitHub Pages (https://dmitry-tkach.github.io/pixelcat/) into a folder: the
// normal build, opening on the adventure, the owner's wish (2026-12-26). The site's address shows the
// adventure (its index.html goes straight to adventure.html), and the choice of games, the project's
// own first page, is games.html there (the adventure's Exit leads to it: VITE_CHOICE_PAGE). Adds
// .nojekyll, so GitHub serves the files as they are.
//
// Run: node tools/pages-build.mjs <out folder>
// Then publish the folder to the gh-pages branch (see the project's notes on deploying).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('Give the folder to build into: node tools/pages-build.mjs <out folder>');

// The page the site opens on, and where the choice of games goes.
const FIRST = 'adventure.html';
const CHOICE = 'games.html';

execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_CHOICE_PAGE: CHOICE },
});
if (!existsSync(join(out, 'index.html'))) throw new Error('The build made no index.html');
renameSync(join(out, 'index.html'), join(out, CHOICE)); // its assets are relative (./assets), so it works as it is
// The site's front door: straight on to the adventure, keeping anything after the address (?unlockAll).
writeFileSync(join(out, 'index.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Adventure Paws</title>
  <meta http-equiv="refresh" content="0; url=${FIRST}">
  <style>html, body { background: #000; }</style>
  <script>location.replace('${FIRST}' + location.search + location.hash);</script>
</head>
<body></body>
</html>
`);
writeFileSync(join(out, '.nojekyll'), '');
// The Mac's folder notes (.DS_Store) copied from public/ have no place on the site.
const clean = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (f === '.DS_Store') rmSync(p); else if (statSync(p).isDirectory()) clean(p); } };
clean(out);
console.log(`GitHub Pages build in ${out}: opens on ${FIRST}, the choice of games at ${CHOICE}`);
