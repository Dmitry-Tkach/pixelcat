import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // relative paths, so the build also works from a subfolder (GitHub Pages, itch.io)
  build: {
    chunkSizeWarningLimit: 1600, // Phaser is one large file by design
    // One page: the adventure (index.html). The runner, and the first page's choice of the two
    // games, are stored in legacy/runner since 2026-12-27.
    rollupOptions: { input: { main: 'index.html' } },
  },
  // The runner's stored tests (legacy/runner) aren't run: it's kept, not played.
  test: { exclude: [...configDefaults.exclude, 'legacy/**'] },
});
