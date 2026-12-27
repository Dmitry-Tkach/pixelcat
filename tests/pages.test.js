import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

// The game's one page, index.html: the adventure. (The runner and the first page's choice of the two
// games are stored in legacy/runner since 2026-12-27.)
const ENTRY = 'src/pages/adventure.js';

// Every file the page pulls in, by following the imports, and any it names that isn't there.
function imports(entry) {
  const seen = new Set();
  const missing = new Set();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop();
    if (seen.has(file)) continue;
    if (!existsSync(file)) { missing.add(file); continue; }
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const [, staticFrom, lazyFrom] of src.matchAll(/(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      const from = staticFrom ?? lazyFrom;
      if (from.startsWith('.')) stack.push(normalize(join(dirname(file), from)));
    }
  }
  return { files: seen, missing };
}

describe('the game\'s page', () => {
  it('is index.html, starting the adventure, the only page the build makes', () => {
    expect(readFileSync('index.html', 'utf8')).toContain(`<script type="module" src="/${ENTRY}"></script>`);
    expect(readFileSync('vite.config.js', 'utf8')).toContain("input: { main: 'index.html' }");
    for (const gone of ['runner.html', 'adventure.html']) expect(existsSync(gone), gone).toBe(false);
  });

  it('pulls in nothing from the stored runner, and every file it needs is there', () => {
    const { files, missing } = imports(ENTRY);
    for (const file of files) expect(file.startsWith('legacy/'), file).toBe(false);
    expect([...missing]).toEqual([]);
    expect(files.size).toBeGreaterThan(100);
  });
});
