// The level's hint box: the level's name and controls at the start, and short messages after
// ("Checkpoint", "Beam ready! Press C"). It has the legend story's look (storyWords.js): an
// ink-blue box with a gold border and a thin line inside it, and the pale gold italic words of
// the narration. The box grows to fit its words.
import {
  BOX_ALPHA, BOX_BORDER, BOX_BORDER_WIDTH, BOX_FILL, BOX_INNER_ALPHA, BOX_INNER_INSET, BOX_RADIUS, FONT, NARRATION,
} from '../systems/adventure/storyWords.js';

// Where the box sits: near the bottom of the screen (the owner's wish, 2026-12-24), its bottom edge
// this far (px) over the screen's bottom, just over Sidi's help button (data/adventure/sidi.js
// SIDI_BUTTON: its top 96 px up), so the two never cover each other; it grows upwards with more
// lines. And how far its words may run before they wrap onto a new line.
const HINT_BOTTOM = 108;
const HINT_WRAP = 820;
// The room between the words and the box's edge (px), across and up and down.
const PAD_X = 34;
const PAD_Y = 16;
// How long it takes to fade away (ms), once its time is up.
const FADE_MS = 400;
// And how long the level's first message takes, sent away as the player starts to play: at once, nearly.
const DISMISS_MS = 120;

/** The box's size (px) for words `width` by `height` px: the words plus the room round them. */
export function hintBoxSize(width, height) {
  return { width: Math.ceil(width + PAD_X * 2), height: Math.ceil(height + PAD_Y * 2) };
}

/** The box's middle (px from the screen's top) on a screen `screenHeight` tall, for a box `height` tall. */
export function hintBoxY(screenHeight, height) {
  return screenHeight - HINT_BOTTOM - height / 2;
}

export class AdventureHintBox {
  /** Makes the box in `scene`, fixed to the screen at `depth`, hidden until it shows words. */
  constructor(scene, depth, screenWidth, screenHeight) {
    this.scene = scene;
    this.box = scene.add.graphics();
    this.words = scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: `${NARRATION.size}px`, fontStyle: NARRATION.style, color: NARRATION.color,
      align: 'center', wordWrap: { width: HINT_WRAP },
    }).setOrigin(0.5);
    this.group = scene.add.container(0, 0, [this.box, this.words]).setScrollFactor(0).setDepth(depth).setAlpha(0);
    this.layout(screenWidth, screenHeight);
    // The game's font loads from the web: draw the box again once it is in, as its size may change.
    document.fonts?.ready.then(() => {
      if (!this.words.scene) return; // the level has closed
      this.words.updateText();
      this.draw();
    });
  }

  /** Shows `text` for `ms`, then fades it away. */
  show(text, ms) {
    this.opening = false;
    this.words.setText(text);
    this.draw();
    this.scene.tweens.killTweensOf(this.group);
    this.group.setAlpha(1);
    this.scene.tweens.add({ targets: this.group, alpha: 0, delay: ms, duration: FADE_MS });
  }

  /**
   * Shows the level's first message: for `ms`, or until the player's first key or click, whichever is sooner, so
   * it's never there while he plays (the owner's wish, 2026-12-30: it distracts).
   */
  showOpening(text, ms) {
    this.show(text, ms);
    this.opening = true;
    const { input } = this.scene;
    input.keyboard.once('keydown', () => this.dismissOpening());
    input.once('pointerdown', () => this.dismissOpening());
  }

  // Sends the first message away, unless another message has taken its place.
  dismissOpening() {
    if (!this.opening) return;
    this.opening = false;
    this.scene.tweens.killTweensOf(this.group);
    this.scene.tweens.add({ targets: this.group, alpha: 0, duration: DISMISS_MS });
  }

  /** Keeps it in the middle near the bottom of a screen `screenWidth` by `screenHeight` px, as the window changes size. */
  layout(screenWidth, screenHeight) {
    this.screenHeight = screenHeight;
    this.group.setX(screenWidth / 2);
    this.place();
  }

  // Its bottom edge HINT_BOTTOM over the screen's bottom, however tall its words make it.
  place() {
    const { height } = hintBoxSize(this.words.width, this.words.height);
    this.group.setY(hintBoxY(this.screenHeight, height));
  }

  // Draws the box round its words, in the story box's look.
  draw() {
    const { width, height } = hintBoxSize(this.words.width, this.words.height);
    this.place();
    const x = -width / 2;
    const y = -height / 2;
    const i = BOX_INNER_INSET;
    this.box.clear()
      .fillStyle(BOX_FILL, BOX_ALPHA).fillRoundedRect(x, y, width, height, BOX_RADIUS)
      .lineStyle(BOX_BORDER_WIDTH, BOX_BORDER, 1).strokeRoundedRect(x, y, width, height, BOX_RADIUS)
      .lineStyle(1, BOX_BORDER, BOX_INNER_ALPHA)
      .strokeRoundedRect(x + i, y + i, width - i * 2, height - i * 2, BOX_RADIUS - i / 2);
  }
}
