// Sidi's help button: a small box at the bottom of the screen that pops up whenever the help key
// would send her to do something (whatever her brain chose: data/adventure/sidiBrain.js), so the player knows she
// can help now. It has the story's look (storyWords.js), like the hint box: an ink-blue box with a
// gold border, her face, the key to press as a cream key cap, and what she'd do ("Bomb!"). It
// breathes gently while it shows, and tapping it works like the key. Its settings are
// data/adventure/sidi.js SIDI_BUTTON; what she'd do (its label) comes from AdventureSidi.helpNow().
import { GAME } from '../config/gameConfig.js';
import { touchMode } from '../systems/adventure/touchMode.js';
import { SIDI_BUTTON, SIDI_HELP, sidiFrameKey } from '../data/adventure/sidi.js';
import {
  BOX_ALPHA, BOX_BORDER, BOX_BORDER_WIDTH, BOX_FILL, BOX_INNER_ALPHA, BOX_INNER_INSET, BOX_RADIUS, FONT, NARRATION,
} from '../systems/adventure/storyWords.js';

// Its inside (px): the room round its parts, the gap between them and how tall it is.
const PAD = 14;
const GAP = 12;
const HEIGHT = 64;
// The key cap: its size, corners and colours (cream, with the gold border and an ink letter).
const KEY = { size: 38, radius: 8, fill: 0xfff3d6, shade: 0xd9c49a, letter: '#1e2a4a', letterSize: 24 };
const FADE_OUT_MS = 150;

/** The button's parts across (px), left to right, for a label `labelWidth` px wide: { width, face, key, label } (each part's left edge, from the box's middle). */
export function sidiButtonLayout(labelWidth, button = SIDI_BUTTON) {
  const faceWidth = Math.round(button.face.w * button.faceScale);
  const width = PAD + faceWidth + GAP + KEY.size + GAP + Math.ceil(labelWidth) + PAD;
  const left = -width / 2;
  const face = left + PAD;
  const key = face + faceWidth + GAP;
  const label = key + KEY.size + GAP;
  return { width, face, key, label };
}

export class AdventureSidiButton {
  /**
   * Makes the button in `scene`, hidden. `choice()` says what the help key would do now, as its
   * label ("Strike!"), or null; `onPress()` is what a tap does (the same as the key).
   */
  constructor(scene, choice, onPress) {
    this.scene = scene;
    this.choice = choice;
    this.shown = null; // what it shows now: a choice, or null when hidden
    this.sinceCheck = SIDI_BUTTON.checkMs; // check on the first frame
    const { face, faceScale } = SIDI_BUTTON;

    this.box = scene.add.graphics();
    // Her face: the head of her first standing frame. A cropped picture still has its whole
    // frame's size, so it's placed by the frame's corner (origin 0, 0).
    this.face = scene.add.image(0, 0, sidiFrameKey('Stand', 1)).setOrigin(0, 0).setScale(faceScale)
      .setCrop(face.x, face.y, face.w, face.h);
    this.key = scene.add.graphics();
    this.letter = scene.add.text(0, 0, SIDI_HELP.key, {
      fontFamily: FONT, fontSize: `${KEY.letterSize}px`, fontStyle: '700', color: KEY.letter,
    }).setOrigin(0.5);
    this.label = scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: `${NARRATION.size}px`, fontStyle: NARRATION.style, color: NARRATION.color,
    }).setOrigin(0, 0.5);
    this.group = scene.add.container(0, 0, [this.box, this.face, this.key, this.letter, this.label])
      .setScrollFactor(0).setDepth(SIDI_BUTTON.depth).setAlpha(0).setVisible(false);
    // The tap area: kept apart from the container, as a fixed object of its own, so the tap is
    // read where the button is drawn. The controls skip taps that land on it (InputController).
    this.zone = scene.add.zone(0, 0, 10, HEIGHT).setScrollFactor(0).setDepth(SIDI_BUTTON.depth).setInteractive();
    this.zone.input.enabled = false;
    this.zone.on('pointerdown', () => onPress());
    // When the window changes size, it moves to the new bottom middle.
    const resize = () => { if (this.shown && !touchMode.on) this.draw(); };
    scene.scale.on('resize', resize);
    scene.events.once('shutdown', () => scene.scale.off('resize', resize));
    // The game's font loads from the web: draw it again once it's in, as the label's width may change.
    document.fonts?.ready.then(() => {
      if (!this.label.scene || !this.shown || touchMode.on) return; // the level has closed, or it's hidden
      this.label.updateText();
      this.draw();
    });
  }

  /** Each frame: every `checkMs`, shows, changes or hides the button by what she'd do now. */
  update(ms) {
    this.sinceCheck += ms;
    if (this.sinceCheck < SIDI_BUTTON.checkMs) return;
    this.sinceCheck = 0;
    const choice = this.choice();
    if (choice === this.shown) return;
    if (choice) this.show(choice);
    else this.hide();
  }

  // Pops in with what she'd do, then breathes in and out while it shows.
  show(choice) {
    const { scene, group } = this;
    const fresh = !this.shown;
    this.shown = choice;
    if (touchMode.on) return; // by touch she has a button of her own (AdventureTouchPad.js)
    this.label.setText(choice);
    this.draw();
    this.zone.input.enabled = true;
    scene.tweens.killTweensOf(group);
    group.setVisible(true);
    if (fresh) group.setAlpha(0).setScale(0.6);
    scene.tweens.add({
      targets: group, alpha: 1, scale: 1, duration: SIDI_BUTTON.popMs, ease: 'Back.easeOut',
      onComplete: () => scene.tweens.add({
        targets: group, scale: SIDI_BUTTON.pulse, duration: SIDI_BUTTON.pulseMs, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      }),
    });
  }

  hide() {
    const { scene, group } = this;
    this.shown = null;
    this.zone.input.enabled = false;
    scene.tweens.killTweensOf(group);
    scene.tweens.add({ targets: group, alpha: 0, duration: FADE_OUT_MS, onComplete: () => group.setVisible(false) });
  }

  /** The player changed between touch and keys: shown again, or not, on the next check. */
  reset() {
    if (this.shown) this.hide();
  }

  // Lays out its parts round its label and draws its box and key cap, at the bottom of the screen.
  draw() {
    const { face, faceScale } = SIDI_BUTTON;
    const at = sidiButtonLayout(this.label.width);
    const x = GAME.WIDTH / 2;
    const y = GAME.HEIGHT - SIDI_BUTTON.fromBottom;
    this.group.setPosition(x, y);
    this.zone.setPosition(x, y).setSize(at.width, HEIGHT);

    const top = -HEIGHT / 2;
    const i = BOX_INNER_INSET;
    this.box.clear()
      .fillStyle(BOX_FILL, BOX_ALPHA).fillRoundedRect(-at.width / 2, top, at.width, HEIGHT, BOX_RADIUS)
      .lineStyle(BOX_BORDER_WIDTH, BOX_BORDER, 1).strokeRoundedRect(-at.width / 2, top, at.width, HEIGHT, BOX_RADIUS)
      .lineStyle(1, BOX_BORDER, BOX_INNER_ALPHA)
      .strokeRoundedRect(-at.width / 2 + i, top + i, at.width - i * 2, HEIGHT - i * 2, BOX_RADIUS - i / 2);

    // Her face, its middle on the box's middle line.
    this.face.setPosition(at.face - face.x * faceScale, -(face.h * faceScale) / 2 - face.y * faceScale);

    // The key cap: a darker edge under it, so it looks pressable.
    const s = KEY.size;
    this.key.clear()
      .fillStyle(KEY.shade, 1).fillRoundedRect(at.key, -s / 2 + 3, s, s, KEY.radius)
      .fillStyle(KEY.fill, 1).fillRoundedRect(at.key, -s / 2, s, s - 3, KEY.radius)
      .lineStyle(2, BOX_BORDER, 1).strokeRoundedRect(at.key, -s / 2, s, s, KEY.radius);
    this.letter.setPosition(at.key + s / 2, -2);
    this.label.setPosition(at.label, 0);
  }
}
