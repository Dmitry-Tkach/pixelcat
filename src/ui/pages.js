// The game's three pages: the first page, the choice of games (index.html), and each game's own
// page, which loads only that game. Plain code with no Phaser, so the first page stays small.
// The GitHub Pages build (tools/pages-build.mjs) opens on the adventure instead, the owner's wish
// (2026-12-26): there the choice of games is games.html, which it names in VITE_CHOICE_PAGE.
export const PAGES = { choice: import.meta.env?.VITE_CHOICE_PAGE ?? './', runner: 'runner.html', adventure: 'adventure.html' };

// Leaves for another page, after the screen wipe closes, if there's one.
export function goToPage(page, screenFx) {
  const leave = () => { location.href = page; };
  if (screenFx) screenFx.cover(leave);
  else leave();
}
