import { touchMode } from './touchMode.js';

// On a phone, the moments a level should stop by itself: the phone turned upright (the page then asks to turn it back), or
// the game left for another app or a call. Calls pause() then. Gives a function that stops watching.
const UPRIGHT = '(orientation: portrait) and (pointer: coarse)'; // as ui.css shows its message

export function watchPhoneBreaks(pause) {
  const upright = window.matchMedia(UPRIGHT);
  const onTurn = () => { if (upright.matches) pause(); };
  const onLeave = () => { if (document.hidden && touchMode.on) pause(); };
  upright.addEventListener('change', onTurn);
  document.addEventListener('visibilitychange', onLeave);
  return () => {
    upright.removeEventListener('change', onTurn);
    document.removeEventListener('visibilitychange', onLeave);
  };
}
