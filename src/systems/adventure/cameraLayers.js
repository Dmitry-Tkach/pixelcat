// Which of the adventure's cameras draws a thing (systems/adventure/AdventureCameras.js): plain code,
// no Phaser, so the tests can check it.
//   back:  the backdrop behind the level, fixed to the screen (marked with inBack);
//   world: the level itself, moving with the camera;
//   hud:   the screen's own things over it, fixed to the screen.

// zoom: the level's camera as a level starts (1 as drawn; below 1 shows more, the level smaller).
// A level's camera zone can zoom it out while he's in it (AdventureCameraShots.zoomAt: the Rising
// Shaft's, to see the tower and the stones coming); easeMs: how gently it zooms there and back.
export const VIEW = { zoom: 1, easeMs: 700 };

// Whether a level's camera ever zooms (one of its zones says zoom): only then does it get the
// backdrop's and the screen's own cameras (AdventureCameras.js), which zooming needs.
export const cameraZooms = (camera) => (camera?.zones ?? []).some((zone) => zone.zoom !== undefined && zone.zoom !== 1);

// Marks something fixed to the screen as the backdrop's, behind the level. Returns it.
export const inBack = (object) => Object.assign(object, { screenLayer: 'back' });

// 'back', 'world' or 'hud'.
/**
 * Whether a camera layer is chosen for `object` itself: not for one inside a container, which is
 * drawn by its container's cameras (marking it apart would hide it from them: a bubble's words, made
 * before they're put in their bubble, would count as the world's, and the hud would never draw them).
 */
export function sortsOwnLayer(object) {
  return !object.parentContainer;
}

export function layerOf(object) {
  if (object.screenLayer) return object.screenLayer;
  return object.scrollFactorX === 0 && object.scrollFactorY === 0 ? 'hud' : 'world';
}

/** The zoom `ms` later, easing from `from` to `to` (VIEW.easeMs); settled once it's very near. */
export function easedZoom(from, to, ms) {
  const next = from + (to - from) * (1 - Math.exp(-ms / VIEW.easeMs));
  return Math.abs(to - next) < 0.002 ? to : next;
}
