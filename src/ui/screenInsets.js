import { GAME } from '../config/gameConfig.js';

// The edges of a phone's screen that its camera notch, rounded corners and home bar cover, so nothing the player
// needs is drawn under them. The page's own parts use CSS (env(safe-area-inset-...)); this is for what's drawn in the game.

const SIDES = ['top', 'right', 'bottom', 'left'];
let probe = null; // an unseen element whose padding is the covered edges, as only CSS knows them

/** The covered edges in the game's pixels: { top, right, bottom, left }. All 0 on a computer. */
export function screenInsets() {
  if (typeof document === 'undefined' || !document.body) return { top: 0, right: 0, bottom: 0, left: 0 };
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;${SIDES.map((side) => `padding-${side}:env(safe-area-inset-${side},0px)`).join(';')}`;
    document.body.append(probe);
  }
  const css = getComputedStyle(probe);
  return toGame(Object.fromEntries(SIDES.map((side) => [side, parseFloat(css.getPropertyValue(`padding-${side}`)) || 0])), document.getElementById('game')?.clientWidth || window.innerWidth);
}

/** Lengths on the page as lengths in the game, whose picture is GAME.WIDTH wide on a page `pageWidth` wide. */
export function toGame(lengths, pageWidth) {
  const scale = GAME.WIDTH / Math.max(1, pageWidth);
  return Object.fromEntries(Object.entries(lengths).map(([side, px]) => [side, Math.round(px * scale)]));
}
