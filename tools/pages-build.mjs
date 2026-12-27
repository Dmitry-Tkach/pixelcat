// Builds the game for GitHub Pages (https://dmitry-tkach.github.io/pixelcat/) into a folder: the
// normal build of its one page, the adventure (index.html). The pages the site had before the runner
// moved to legacy/runner (2026-12-27), adventure.html and games.html (the choice of the two games),
// lead on to it, so old links still work. Adds .nojekyll, so GitHub serves the files as they are.
//
// Run: npm run build:pages <out folder>
// Then publish the folder to the gh-pages branch (see the project's notes on deploying).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('Give the folder to build into: npm run build:pages <out folder>');

// The site's old pages, each now leading on to the game.
const OLD_PAGES = ['adventure.html', 'games.html'];

execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { stdio: 'inherit' });
if (!existsSync(join(out, 'index.html'))) throw new Error('The build made no index.html');
// Straight on to the game, keeping anything after the address (?unlockAll).
const leadOn = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Adventure Paws</title>
  <meta http-equiv="refresh" content="0; url=./">
  <style>html, body { background: #000; }</style>
  <script>location.replace('./' + location.search + location.hash);</script>
</head>
<body></body>
</html>
`;
for (const page of OLD_PAGES) writeFileSync(join(out, page), leadOn);
writeFileSync(join(out, '.nojekyll'), '');
// The Mac's folder notes (.DS_Store) copied from public/ have no place on the site.
const clean = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (f === '.DS_Store') rmSync(p); else if (statSync(p).isDirectory()) clean(p); } };
clean(out);
console.log(`GitHub Pages build in ${out}: the game at index.html; ${OLD_PAGES.join(' and ')} lead on to it`);
