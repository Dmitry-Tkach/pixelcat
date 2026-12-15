// The story's dialog box in a Phaser scene: the box, its speaker's name label and the words, laid
// out by storyWords.js. AdventureStoryScene (the painted shots) and AdventureStoryBookScene (the
// wizard's book) both show their lines with it, so they look the same.
import { STORY_SPEAKERS } from '../../data/adventure/storyOpening.js';
import {
  BOX_ALPHA, BOX_BORDER, BOX_BORDER_WIDTH, BOX_FILL, BOX_INNER_ALPHA, BOX_INNER_INSET, BOX_RADIUS, FONT,
  LABEL_RADIUS, LABEL_TEXT, NARRATION, SPOKEN, WORDS_FADE, lineAt, wordsLayout,
} from './storyWords.js';

export class StoryDialog {
  /** Makes the box's parts in `scene`, drawn at `depth` (in front of the shot). */
  constructor(scene, depth) {
    this.scene = scene;
    this.box = scene.add.graphics().setDepth(depth);
    this.words = scene.add.text(0, 0, '', { fontFamily: FONT, align: 'center' }).setOrigin(0.5).setDepth(depth);
    this.speakerName = scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: `${LABEL_TEXT.size}px`, fontStyle: LABEL_TEXT.style, color: LABEL_TEXT.color,
      stroke: LABEL_TEXT.stroke, strokeThickness: LABEL_TEXT.strokeWidth,
    }).setOrigin(0.5).setDepth(depth);
    this.line = null;
    // The game's font loads from the web: draw the line again once it is in.
    document.fonts?.ready.then(() => { this.line = null; });
  }

  /**
   * Shows the line of `words` (a shot's words: one line, or lines that change at set times) at `t`
   * seconds, fading in as it changes; hidden when `on` is false or there are no words.
   */
  place(words, t, on) {
    const line = lineAt(words, t);
    if (!this.line || this.line.text !== line.text || this.line.who !== line.who) this.show(line);
    const fade = Math.min(1, Math.max(0, (t - line.t) / WORDS_FADE));
    const shown = on && !!line.text;
    this.box.setVisible(shown);
    this.words.setVisible(shown).setAlpha(line.t === 0 ? 1 : fade);
    this.speakerName.setVisible(shown && !!line.who);
  }

  /** Draws the box for `line` ({ text, who }): its box, its speaker's label and its words. */
  show(line) {
    this.line = line;
    const speaker = line.who ? STORY_SPEAKERS[line.who] : null;
    const { box, label, text, wrap } = wordsLayout(this.scene.scale, speaker);
    const g = this.box.clear();
    g.fillStyle(BOX_FILL, BOX_ALPHA).fillRoundedRect(box.x, box.y, box.width, box.height, BOX_RADIUS);
    g.lineStyle(BOX_BORDER_WIDTH, BOX_BORDER, 1).strokeRoundedRect(box.x, box.y, box.width, box.height, BOX_RADIUS);
    const i = BOX_INNER_INSET;
    g.lineStyle(1, BOX_BORDER, BOX_INNER_ALPHA)
      .strokeRoundedRect(box.x + i, box.y + i, box.width - i * 2, box.height - i * 2, BOX_RADIUS - i / 2);
    if (label) {
      g.fillStyle(speaker.color, 1).fillRoundedRect(label.x, label.y, label.width, label.height, LABEL_RADIUS);
      g.lineStyle(BOX_BORDER_WIDTH, BOX_BORDER, 1).strokeRoundedRect(label.x, label.y, label.width, label.height, LABEL_RADIUS);
      this.speakerName.setText(speaker.name).setPosition(label.x + label.width / 2, label.y + label.height / 2);
    }
    const look = speaker ? SPOKEN : NARRATION;
    this.words.setText(line.text).setPosition(text.x, text.y).setStyle({
      fontFamily: FONT, fontSize: `${look.size}px`, fontStyle: look.style, color: look.color,
      align: 'center', wordWrap: { width: wrap },
    });
  }
}
