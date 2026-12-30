// The story's Skip button, in a Phaser scene: a small box at the top right, in the dialog box's look
// (ink-blue, gold border), with "Skip" and two arrows. A click on it, or the Escape key, skips: the
// scene is told (`onSkip`), and it ends its shot and says so with a 'story-skip' event, so the game
// can leave the whole story. Both story scenes show it.
import { TOUCH_HUD } from '../../data/adventure/touchButtons.js';
import { screenInsets } from '../../ui/screenInsets.js';
import { touchMode } from './touchMode.js';
import { BOX_ALPHA, BOX_BORDER, BOX_BORDER_WIDTH, BOX_FILL, FONT } from './storyWords.js';

// Its size and how far in from the screen's top right corner, in pixels; how see-through it is,
// and when the pointer is over it.
const SKIP_SIZE = { width: 112, height: 42 };
const SKIP_MARGIN = 18;
const SKIP_RADIUS = 12;
const SKIP_ALPHA = 0.7;
const SKIP_HOVER_ALPHA = 1;
const SKIP_TEXT = { size: 21, color: '#fff3d6' };

export class StorySkip {
  /** Makes the button in `scene` at `depth`; `onSkip` runs when it is pressed. */
  constructor(scene, depth, onSkip) {
    const { width: w, height: h } = SKIP_SIZE;
    // Bigger by touch, and clear of a phone's notch.
    const s = touchMode.on ? TOUCH_HUD.skip : 1;
    const insets = screenInsets();
    const x = scene.scale.width - insets.right - SKIP_MARGIN - w * s;
    const y = insets.top + SKIP_MARGIN;
    const g = scene.add.graphics();
    g.fillStyle(BOX_FILL, BOX_ALPHA).fillRoundedRect(0, 0, w, h, SKIP_RADIUS);
    g.lineStyle(BOX_BORDER_WIDTH, BOX_BORDER, 1).strokeRoundedRect(0, 0, w, h, SKIP_RADIUS);
    // Two small arrows after the word, pointing on.
    g.fillStyle(BOX_BORDER, 1);
    for (const ax of [w - 34, w - 24]) g.fillTriangle(ax, h / 2 - 7, ax, h / 2 + 7, ax + 9, h / 2);
    const label = scene.add.text(16, h / 2, 'Skip', {
      fontFamily: FONT, fontSize: `${SKIP_TEXT.size}px`, fontStyle: '600', color: SKIP_TEXT.color,
    }).setOrigin(0, 0.5).setResolution(s);
    this.button = scene.add.container(x, y, [g, label]).setDepth(depth).setAlpha(SKIP_ALPHA).setScale(s);
    // What the pointer presses: an invisible zone over the box.
    const zone = scene.add.zone(x, y, w * s, h * s).setOrigin(0).setDepth(depth).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => this.button.setAlpha(SKIP_HOVER_ALPHA));
    zone.on('pointerout', () => this.button.setAlpha(SKIP_ALPHA));
    zone.on('pointerdown', onSkip);
    // The key goes with the scene: a restarted scene makes a new button.
    const keys = scene.input.keyboard;
    keys?.on('keydown-ESC', onSkip);
    scene.events.once('shutdown', () => keys?.off('keydown-ESC', onSkip));
  }
}
