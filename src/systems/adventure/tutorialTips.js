// When the tutorial's tips show (data/adventure/tutorial.js), without Phaser, so it can be tested:
// which keys the player has learned (kept in the browser), and which tip is due now, from what's
// happening in the level. AdventureTutorial.js shows them.
import { TUTORIAL, TUTORIAL_KEY, TUTORIAL_TIPS } from '../../data/adventure/tutorial.js';

/** The tips learned, kept in `storage` (the browser's localStorage, or a stand-in in tests). */
export class TutorialProgress {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    let saved = [];
    try { saved = JSON.parse(storage?.getItem(TUTORIAL_KEY) ?? '[]'); } catch { saved = []; }
    this.learned = new Set(Array.isArray(saved) ? saved : []);
  }

  has(id) {
    return this.learned.has(id);
  }

  learn(id) {
    if (this.learned.has(id)) return;
    this.learned.add(id);
    try { this.storage?.setItem(TUTORIAL_KEY, JSON.stringify([...this.learned])); } catch { /* private mode: kept for now only */ }
  }

  /** Forgets them all, so every tip shows again (the settings' "Show tips again"). */
  reset() {
    this.learned.clear();
    try { this.storage?.removeItem(TUTORIAL_KEY); } catch { /* nothing kept */ }
  }
}

/**
 * Whether tip `tip`'s moment is now, from `state`: { levelId, col (Pix's column), sinceStartMs,
 * enemyNear (tiles to the nearest enemy, or Infinity), armed, ammoKinds, beamReady, sidiHelp }.
 */
export function tipDue(tip, state) {
  const w = tip.when;
  if (w.start) return state.sinceStartMs >= TUTORIAL.startMs;
  if (w.cols) return state.levelId === w.level && state.col >= w.cols[0] && state.col <= w.cols[1];
  if (w.enemyNear) return state.enemyNear <= TUTORIAL.enemyNear;
  if (w.armed) return !!state.armed;
  if (w.ammoKinds) return state.armed && state.ammoKinds >= w.ammoKinds;
  if (w.beamReady) return !!state.beamReady;
  if (w.sidiHelp) return !!state.sidiHelp;
  return false;
}

/**
 * The tip to show now: the first not learned, not already shown in this level (`shown`, ids), whose
 * moment is now; or null.
 */
export function nextTip(progress, shown, state, tips = TUTORIAL_TIPS) {
  return tips.find((tip) => !progress.has(tip.id) && !shown.has(tip.id) && tipDue(tip, state)) ?? null;
}

/** Whether a key press (its KeyboardEvent.code) uses tip `tip`'s key. */
export const usesTip = (tip, code) => tip.codes.includes(code);
