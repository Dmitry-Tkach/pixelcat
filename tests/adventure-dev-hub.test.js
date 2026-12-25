import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HUB_DOC_FILES, HUB_PLACES, HUB_SECTIONS, hubDoc } from '../src/data/devHub.js';
import { ADVENTURE_LEVELS } from '../src/data/adventure/index.js';

describe('the project hub', () => {
  const pages = HUB_SECTIONS.flatMap((s) => s.items);

  it('lists every page in the project\'s folder (but itself), each with what it\'s for', () => {
    const paths = new Set(pages.map((p) => p.url.split('?')[0]));
    for (const file of readdirSync('.').filter((f) => f.endsWith('.html') && f !== 'dev.html')) {
      expect(paths.has(file === 'index.html' ? '/' : `/${file}`), file).toBe(true);
    }
    for (const p of pages) expect(p.about, p.id).toBeTruthy();
  });

  it('has a shortcut into every place of every level', () => {
    const shortcuts = HUB_PLACES.flatMap((l) => l.items.map((i) => i.url));
    for (const level of ADVENTURE_LEVELS) for (const place of Object.keys(level.places ?? {})) expect(shortcuts).toContain(`/adventure.html?at=${place}`);
  });

  it('gives every entry its own id, documents included', () => {
    const docs = [...HUB_DOC_FILES.map((f) => `/${f}`), ...readdirSync('docs').filter((f) => f.endsWith('.md')).map((f) => `/docs/${f}`)].map(hubDoc);
    const ids = [...pages, ...HUB_PLACES.flatMap((l) => l.items), ...docs].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(hubDoc('/docs/sidi-brain.md')).toEqual({ id: 'doc-sidi-brain', label: 'Sidi brain', path: '/docs/sidi-brain.md' });
    expect(hubDoc('/AGENTS.md').label).toBe('Guide for agents');
  });
});
