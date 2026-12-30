// The adventure's loading screen (in index.html, styled by adventure-loading.css): it's there from
// the page's first moment, so the player never waits on a black screen. The boot scene tells it how
// far the art has loaded (progress), and takes it away once the game shows (done): it fades out.
// A level whose own art isn't here yet shows it again (loadingStart).

// How long (ms) after done() the screen waits before fading, so the home screen is drawn under it.
const SETTLE_MS = 120;
// How long its fade lasts (as adventure-loading.css's transition), before it's put away.
const FADE_MS = 450;

let leaving = []; // the timers of its fade

/** What the screen shows for `share` (0 to 1) loaded: the percent, and the bar's fill as a share. */
export function loadingShown(share) {
  const fill = Math.min(1, Math.max(0, Number.isFinite(share) ? share : 0));
  const percent = Math.floor(fill * 100);
  return { fill, percent, words: `Loading… ${percent}%` };
}

const screen = () => document.getElementById('loading');

/** Shows it again, empty, at once. */
export function loadingStart() {
  const root = screen();
  if (!root) return;
  leaving.forEach(clearTimeout);
  root.hidden = false;
  root.classList.remove('done');
  loadingProgress(0);
}

/** Shows how far it's got: `share`, 0 to 1. */
export function loadingProgress(share) {
  const root = screen();
  if (!root) return;
  const { fill, percent, words } = loadingShown(share);
  const bar = root.querySelector('.loading-bar');
  const inner = bar.clientWidth - 6; // the gold's room, inside its 3 px margins
  root.querySelector('.loading-fill').style.width = `${fill * inner}px`;
  root.querySelector('.loading-words').textContent = words;
  root.setAttribute('aria-valuenow', String(percent));
}

/** The game shows: the screen fades away. */
export function loadingDone() {
  const root = screen();
  if (!root || root.hidden || root.classList.contains('done')) return;
  loadingProgress(1);
  leaving = [
    setTimeout(() => root.classList.add('done'), SETTLE_MS),
    setTimeout(() => { root.hidden = true; }, SETTLE_MS + FADE_MS),
  ];
}
