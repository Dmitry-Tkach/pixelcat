// The story scenes' camera, without Phaser: where each layer of a painting goes on screen as the
// camera moves, so near layers slide and grow more than far ones and the flat painting looks deep.
// A painting's layers are cut by tools/story-layers.mjs; each has a nearness, 0 (the sky) to 1 (the
// nearest flowers). Characters, sparkles and glows use the same rule, from how near their spot is.

// How much of the painting's height the screen shows before any zoom: the rest is room to move.
export const STORY_VIEW_PART = 0.8;
// How much a layer moves with the camera: MOTION_FLOOR for the sky, plus its nearness. The floor
// keeps the far hills from standing quite still, which looks like a painted backdrop.
const MOTION_FLOOR = 0.03;

/** Eases from 0 to 1, slow at both ends, as a camera operator would move. */
export const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/**
 * The camera at `t` seconds, between its keys ({ t, x, y, zoom, push }), each step eased.
 * x, y: how far the camera has moved, in painting pixels, as the nearest layer sees it.
 * zoom: the lens, the same for every layer. push: the camera moving in, which grows near layers more.
 * pan: the camera turning to look aside, in painting pixels: every layer slides the same, near or
 * far, so it can travel across the whole painting (x alone moves far layers only a little).
 * tilt: the same, up and down: the camera looking lower (positive) or higher.
 */
export function cameraAt(keys, t) {
  const at = (k) => ({
    x: k.x ?? 0, y: k.y ?? 0, zoom: k.zoom ?? 1, push: k.push ?? 0, pan: k.pan ?? 0, tilt: k.tilt ?? 0,
  });
  if (t <= keys[0].t) return at(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = at(keys[i - 1]);
      const b = at(keys[i]);
      const k = ease((t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t));
      return {
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        zoom: a.zoom + (b.zoom - a.zoom) * k,
        push: a.push + (b.push - a.push) * k,
        pan: a.pan + (b.pan - a.pan) * k,
        tilt: a.tilt + (b.tilt - a.tilt) * k,
      };
    }
  }
  return at(keys[keys.length - 1]);
}

/** How much something of this nearness follows the camera. `strength` 1 is as painted. */
export const motion = (near, strength = 1) => MOTION_FLOOR + near * strength;

/**
 * Where a thing of nearness `near` goes on screen: `scale`, and `left`, `top`, the screen spot of the
 * painting's corner (0, 0) as that thing sees it. A painting point (px, py) is then at
 * (left + px * scale, top + py * scale).
 */
export function placeAt(near, cam, painting, view, strength = 1) {
  const m = motion(near, strength);
  const fit = view.height / (painting.height * STORY_VIEW_PART);
  const scale = fit * cam.zoom * (1 + cam.push * m);
  const lookX = painting.width / 2 + (cam.pan ?? 0) + cam.x * m;
  const lookY = painting.height / 2 + (cam.tilt ?? 0) + cam.y * m;
  return { scale, left: view.width / 2 - lookX * scale, top: view.height / 2 - lookY * scale };
}

/** Whether a layer's picture (at box.x, box.y, box.width x box.height in the painting) fills the screen. */
export function fillsView(place, box, view) {
  const left = place.left + box.x * place.scale;
  const top = place.top + box.y * place.scale;
  return left <= 0 && top <= 0
    && left + box.width * place.scale >= view.width
    && top + box.height * place.scale >= view.height;
}

/** How near a painting spot is, from the small depth map tools/story-layers.mjs saves. */
export function nearnessAt(depth, x, y) {
  const row = depth.grid[Math.min(depth.grid.length - 1, Math.max(0, Math.floor(y / depth.cell)))];
  return row[Math.min(row.length - 1, Math.max(0, Math.floor(x / depth.cell)))];
}

/**
 * The layer something of this nearness stands in: the nearest layer that starts at or behind it.
 * It is drawn just in front of that layer, so the ground under its feet never covers it.
 */
export function layerFor(layers, near) {
  let index = 0;
  for (let i = 0; i < layers.length; i++) if (layers[i].from <= near) index = i;
  return index;
}

/**
 * What a shot's timed list ([{ t, ... }], in time order) holds at `t` seconds: its last entry that
 * has begun, or `before` until the first begins. For poses and words that change during a shot.
 */
export function entryAt(list, t, before = null) {
  let found = before;
  for (const entry of list ?? []) if (entry.t <= t) found = entry;
  return found;
}

/** How far a glow's flare ({ t, seconds }) has risen at `t` seconds: 0 before it, 1 once full. */
export const flareAt = (flare, t) => (flare ? ease((t - flare.t) / flare.seconds) : 0);

/**
 * Where a character running along a path ([{ t, x, y, height }], in time order) is at `t` seconds:
 * at an even pace between its keys, so a run doesn't speed up and slow down at each one. Before the
 * first key and after the last it waits there. `moving`: whether it is between its first and last.
 */
export function pathAt(path, t) {
  const at = (k) => ({ x: k.x, y: k.y, height: k.height, moving: false });
  if (t <= path[0].t) return at(path[0]);
  for (let i = 1; i < path.length; i++) {
    if (t <= path[i].t) {
      const a = path[i - 1];
      const b = path[i];
      const k = (t - a.t) / (b.t - a.t);
      return {
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        height: a.height + (b.height - a.height) * k,
        moving: true,
      };
    }
  }
  return at(path[path.length - 1]);
}
