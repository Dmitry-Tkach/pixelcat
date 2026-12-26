// The story's speech bubble in a Phaser scene (storySpeech.js says when, speechBubble.js where): a
// spoken line over its speaker's head, in the levels' bubble look (AdventureSpeech.js), popping in as
// the line starts, on the shot's own clock. One at a time: the story's lines come one after another.
import { STORY_SPEAKERS } from '../../data/adventure/storyOpening.js';
import { FONT, lineAt } from './storyWords.js';
import { SPEECH, bubblePlace } from './speechBubble.js';
import { drawSpeechBubble } from './AdventureSpeech.js';
import { bubbleAlpha, bubblePop } from './storySpeech.js';

export class StoryBubble {
  /** Makes the bubble in `scene`, drawn at `depth` (in front of the shot, with the dialog box). */
  constructor(scene, depth) {
    this.scene = scene;
    this.box = scene.add.graphics();
    this.words = scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: `${SPEECH.font.size}px`, fontStyle: SPEECH.font.style, color: SPEECH.font.color,
      align: 'center', wordWrap: { width: SPEECH.wrap },
    }).setOrigin(0.5);
    this.group = scene.add.container(0, 0, [this.box, this.words]).setDepth(depth).setVisible(false);
    this.text = null;
    this.drawn = null;
    // The game's font loads from the web: measure and draw again once it is in.
    document.fonts?.ready.then(() => { this.text = null; });
  }

  /**
   * Shows the spoken line of `words` at `t` seconds in a bubble over its speaker's head, found by
   * `headOf(who)` (its top middle on the screen, or null when they're not in the shot). Returns
   * whether it did: if not (narration, no words, the speaker away, or `on` false), it's hidden and
   * the dialog box shows the line.
   */
  place(words, t, on, headOf) {
    const line = lineAt(words, t);
    const head = on && line.who && line.text ? headOf(line.who) : null;
    if (!head) { this.group.setVisible(false); return false; }
    if (this.text !== line.text) {
      this.text = line.text;
      this.words.setText(line.text);
      this.drawn = null;
    }
    const screen = { width: this.scene.scale.width, height: this.scene.scale.height };
    const place = bubblePlace({ width: this.words.width, height: this.words.height }, head, screen);
    const key = `${line.who},${place.x},${place.y},${place.width},${place.height},${place.tail.baseX},${place.tail.tipX},${place.tail.tipY}`;
    if (this.drawn !== key) {
      this.drawn = key;
      drawSpeechBubble(this.box, this.words, place, STORY_SPEAKERS[line.who]?.color ?? 0x2b2440);
    }
    // It pops from its tail's tip, so it grows out of the speaker's mouth.
    const since = t - line.t;
    this.group.setPosition(place.tail.tipX, place.tail.tipY).setScale(bubblePop(line.t === 0 ? Infinity : since))
      .setAlpha(bubbleAlpha(since, line.t)).setVisible(true);
    return true;
  }
}
