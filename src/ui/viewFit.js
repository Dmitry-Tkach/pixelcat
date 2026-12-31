import { setViewAspect } from '../config/gameConfig.js';

// Keeps the game's picture filling the page. Its shape and its size are both taken from one thing, the box it's in (#game,
// which ui.css stretches over the whole screen). They once came from two, the window and the box, and on an iPad, where the
// browser's bars come and go, the two differ: the picture had the wrong shape, with black bars at its sides.

/** The shape (width / height) of a box on the page, or null while it has no size. */
export function boxAspect(box) {
  const { width, height } = box.getBoundingClientRect();
  return width > 0 && height > 0 ? width / height : null;
}

/** Fits `game` to `box` now, and whenever the box changes size: the phone turned, the browser's bars moved, or its window. */
export function keepFitting(game, box) {
  let fitted = null; // the box's size it was last fitted to
  const fit = () => {
    const aspect = boxAspect(box);
    if (!aspect) return;
    const { width, height } = box.getBoundingClientRect();
    if (fitted?.width === width && fitted.height === height) return;
    fitted = { width, height };
    const size = setViewAspect(aspect);
    game.scale.getParentBounds(); // otherwise Phaser fits the canvas to the box as it was
    game.scale.setGameSize(size.width, size.height);
  };
  // The box says when it changes, which the window's own resize event doesn't always do on an iPad.
  new ResizeObserver(fit).observe(box);
  window.addEventListener('resize', fit);
}
