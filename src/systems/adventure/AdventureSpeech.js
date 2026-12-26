// The characters' speech bubbles in a level (the owner's wish, 2026-12-24): what Rocco shouts in his
// tower, what Sidi says when called. Each speaker has one bubble at a time, over their head and
// following them (speechBubble.js says where, and keeps it on the screen); a new line replaces the
// last. It pops in, stays its time, and fades away. Fixed to the screen, so it keeps its size when
// the level's camera zooms (the tower's): a scene whose camera zooms draws it with its hud camera
// (AdventureCameras.js), as the hints are.
import { STORY_SPEAKERS } from '../../data/adventure/storyOpening.js';
import { FONT } from './storyWords.js';
import { SPEECH, bubblePlace, toScreen } from './speechBubble.js';

/**
 * Draws a bubble placed at `place` (speechBubble.js bubblePlace) into graphics `g`, round its tail's
 * tip (where its container is), outlined in `colour`, and puts its `words` (a text, its origin in the
 * middle) in it. The levels' bubbles and the story's (AdventureStorySpeech.js) look the same.
 */
export function drawSpeechBubble(g, words, place, colour) {
  const ox = place.tail.tipX, oy = place.tail.tipY;
  const { tail, radius, outline, fill } = SPEECH;
  const x = place.x - ox, y = place.y - oy;
  const bx = place.tail.baseX - ox, by = place.tail.baseY - oy;
  const half = tail.width / 2;
  g.clear();
  // The outline first, then the fill over it, so the tail joins the box with no line between them.
  g.lineStyle(outline * 2, colour, 1).strokeRoundedRect(x, y, place.width, place.height, radius);
  g.fillStyle(colour, 1).fillTriangle(bx - half - outline, by, bx + half + outline, by, 0, 0);
  g.fillStyle(fill, 1).fillRoundedRect(x, y, place.width, place.height, radius);
  const inward = place.tail.up ? outline : -outline; // the tail's fill starts just inside the box
  g.fillTriangle(bx - half, by + inward, bx + half, by + inward, (0 - bx) * 0.9 + bx, (0 - by) * 0.9 + by);
  words.setPosition(x + place.width / 2, y + place.height / 2);
}

export class AdventureSpeech {
  constructor(scene, depth) {
    this.scene = scene;
    this.depth = depth;
    this.bubbles = new Map(); // who -> { group, box, words, head, colour }
  }

  /**
   * `who` (a STORY_SPEAKERS name: 'rocco', 'sidi') says `text` for `ms`, from over `speaker`'s head (a
   * sprite: the top middle of what's drawn of it, wherever it goes, in a container too).
   */
  say(who, speaker, text, ms) {
    const scene = this.scene;
    let bubble = this.bubbles.get(who);
    if (!bubble) {
      const box = scene.add.graphics();
      const words = scene.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: `${SPEECH.font.size}px`, fontStyle: SPEECH.font.style, color: SPEECH.font.color,
        align: 'center', wordWrap: { width: SPEECH.wrap },
      }).setOrigin(0.5);
      const group = scene.add.container(0, 0, [box, words]).setScrollFactor(0).setDepth(this.depth);
      bubble = { group, box, words, colour: STORY_SPEAKERS[who]?.color ?? 0x2b2440 };
      this.bubbles.set(who, bubble);
    }
    bubble.speaker = speaker;
    bubble.headDown = SPEECH.headDown[who] ?? 0;
    bubble.words.setText(text);
    bubble.place = null; // drawn again for its new words
    scene.tweens.killTweensOf(bubble.group);
    bubble.group.setAlpha(1).setScale(SPEECH.popFrom);
    scene.tweens.add({ targets: bubble.group, scale: 1, duration: SPEECH.popMs, ease: 'Back.Out' });
    scene.tweens.add({ targets: bubble.group, alpha: 0, delay: ms, duration: SPEECH.fadeMs });
    this.update();
  }

  /** Each frame: every bubble over its speaker's head, where the camera shows it now. */
  update() {
    const cam = this.scene.cameras.main;
    const screen = { width: cam.width, height: cam.height };
    for (const bubble of this.bubbles.values()) {
      if (bubble.group.alpha === 0) continue;
      if (!bubble.speaker?.scene) { bubble.group.setAlpha(0); continue; } // the speaker's gone
      const top = bubble.speaker.getBounds();
      const head = toScreen({ x: top.centerX, y: top.top + top.height * bubble.headDown }, cam.worldView, cam.zoom);
      const place = bubblePlace({ width: bubble.words.width, height: bubble.words.height }, head, screen);
      // It pops from its tail's tip, so it grows out of the speaker's mouth.
      bubble.group.setPosition(place.tail.tipX, place.tail.tipY);
      this.draw(bubble, place);
    }
  }

  // The box, its tail and its words, drawn round the tail's tip (the group's middle), only when they've moved.
  draw(bubble, place) {
    const key = `${place.x},${place.y},${place.width},${place.height},${place.tail.baseX},${place.tail.tipX},${place.tail.tipY}`;
    if (bubble.place === key) return;
    bubble.place = key;
    drawSpeechBubble(bubble.box, bubble.words, place, bubble.colour);
  }

  /** Hides every bubble (the level's over, or Pix is caught). */
  hush() {
    for (const bubble of this.bubbles.values()) {
      this.scene.tweens.killTweensOf(bubble.group);
      bubble.group.setAlpha(0);
    }
  }
}
