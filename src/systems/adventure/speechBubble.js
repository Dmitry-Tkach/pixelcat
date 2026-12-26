// Where a character's speech bubble goes on the screen (AdventureSpeech.js draws it): plain, with no
// Phaser, so it can be tested. The bubble sits over the speaker's head, its tail pointing down at
// it; kept inside the screen, so a speaker off the screen (Rocco high in his tower, Pix far below)
// still has his bubble at the screen's edge, its tail pointing his way, as comics do. Under a
// speaker too near the top of the screen, it goes under his head instead, its tail pointing up.

// The bubble's look and timing. Sizes in screen px. The owner's rule for drawn things: a thin, soft
// outline, never a bold black one, so it's in the speaker's colour (STORY_SPEAKERS).
export const SPEECH = {
  font: { size: 21, color: '#2b2440', style: '600' },
  wrap: 300, // its words wrap past this width
  pad: { x: 16, y: 10 }, // round the words
  radius: 16,
  fill: 0xfffaf0,
  outline: 2.5,
  tail: { width: 20, length: 18, longest: 46 }, // its base; its usual length, and its longest, when it points off the screen
  above: 10, // its tail's tip, this far over the speaker's head
  // Where each speaker's head starts in their frames: a share of the frame's height from its top
  // (the frames have room over the head: measured from the drawn pixels, the highest any move goes).
  headDown: { rocco: 0.27, sidi: 0.17 },
  margin: 14, // from the screen's edges
  popMs: 180, // it pops in, growing from `popFrom` of its size
  popFrom: 0.6,
  fadeMs: 250, // and fades away when its time is up
};

/** A point in the world (px) on the screen: the camera's view (its world rect's top left) and zoom. */
export function toScreen(point, view, zoom) {
  return { x: (point.x - view.x) * zoom, y: (point.y - view.y) * zoom };
}

/**
 * Where the bubble goes for words `size` ({ width, height }, px) said by a speaker whose head is at
 * `head` (screen px), on a screen `screen` ({ width, height }). The box: { x, y, width, height } (its
 * top left). Its tail: { baseX, baseY } on the box's edge, `tipX`, `tipY` its point, and `up` when the
 * head's over the box (its tail on its top edge, pointing up).
 */
export function bubblePlace(size, head, screen) {
  const { pad, margin, tail, above, radius } = SPEECH;
  const width = Math.ceil(size.width + pad.x * 2), height = Math.ceil(size.height + pad.y * 2);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Over the head, unless there's no room over it on the screen (and the head is on it).
  const overY = head.y - above - tail.length - height;
  const up = overY < margin && head.y >= 0 && head.y + above + tail.length + height <= screen.height - margin;
  const x = clamp(head.x - width / 2, margin, screen.width - margin - width);
  const y = clamp(up ? head.y + above + tail.length : overY, margin, screen.height - margin - height);
  // Its tail on its top edge if the head's over it (put under the head, or held on the screen under a
  // speaker above it), else on its bottom edge.
  const tailUp = head.y < y;
  // The tail: from the box's edge nearest the head, as near under (or over) it as the box's rounded
  // corners allow, pointing at it, no longer than its longest.
  const inset = radius + tail.width / 2;
  const baseX = clamp(head.x, x + inset, x + width - inset);
  const baseY = tailUp ? y : y + height;
  const target = { x: head.x, y: tailUp ? head.y + above : head.y - above };
  let dx = target.x - baseX, dy = target.y - baseY;
  const length = Math.hypot(dx, dy);
  // Pointing back into the box (the head beside or behind it): straight down (or up), its usual length.
  if (length < 1 || (tailUp ? dy > 0 : dy < 0)) { dx = 0; dy = tailUp ? -tail.length : tail.length; }
  else if (length > tail.longest) { dx *= tail.longest / length; dy *= tail.longest / length; }
  return { x, y, width, height, tail: { baseX, baseY, tipX: baseX + dx, tipY: baseY + dy, up: tailUp } };
}
