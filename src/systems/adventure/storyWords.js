// The story's dialog box, without Phaser: where its box, its speaker's name label and its words go
// on the screen, and their colours and fonts. AdventureStoryScene draws it; tools/story-frame.mjs
// draws the same, to check it in pictures. In the game's look (ui.css): ink-blue, sunny gold,
// the rounded Fredoka font.

// The box sits inside the bottom WORDS_BAND screen pixels (characters stand clear of them), BOX_SIDE
// of the screen's width in from each side, BOX_GAP pixels above the bottom, with BOX_RADIUS corners.
export const WORDS_BAND = 92;
const BOX_SIDE = 0.12;
const BOX_TOP = 8;
const BOX_GAP = 10;
export const BOX_RADIUS = 16;
// Its fill, how see-through, its gold border (and how thick) and the thin line just inside it.
export const BOX_FILL = 0x1e2a4a;
export const BOX_ALPHA = 0.86;
export const BOX_BORDER = 0xf2c75c;
export const BOX_BORDER_WIDTH = 3;
export const BOX_INNER_INSET = 6;
export const BOX_INNER_ALPHA = 0.35;
// The name label: a tab on the box's top edge, LABEL_IN pixels in from its left, LABEL_HEIGHT tall,
// as wide as its name (LABEL_LETTER pixels a letter, about) plus LABEL_PAD either side.
const LABEL_IN = 26;
const LABEL_HEIGHT = 30;
const LABEL_LETTER = 13;
const LABEL_PAD = 18;
export const LABEL_RADIUS = 10;
// The words: spoken lines in cream, narration (no speaker) in pale gold italic, like a storybook.
export const FONT = "Fredoka, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
export const SPOKEN = { size: 26, color: '#fff3d6', style: '500' };
export const NARRATION = { size: 25, color: '#ffe3a3', style: 'italic 500' };
export const LABEL_TEXT = { size: 19, color: '#ffffff', style: '700', stroke: '#1e2a4a', strokeWidth: 4 };
// How long a new line takes to fade in, in seconds.
export const WORDS_FADE = 0.3;

/**
 * Where the dialog box goes on a `view` ({ width, height }) for a line spoken by `speaker`
 * ({ name, color }) or narrated (null): `box` and `label` ({ x, y, width, height }, label null when
 * narrated), the words' middle (`text`: { x, y }) and how wide they may run (`wrap`).
 */
export function wordsLayout(view, speaker) {
  const x = Math.round(view.width * BOX_SIDE);
  const y = view.height - WORDS_BAND + BOX_TOP;
  const box = { x, y, width: view.width - x * 2, height: view.height - BOX_GAP - y };
  const label = speaker
    ? {
      x: box.x + LABEL_IN,
      y: box.y - LABEL_HEIGHT / 2,
      width: speaker.name.length * LABEL_LETTER + LABEL_PAD * 2,
      height: LABEL_HEIGHT,
    }
    : null;
  // Spoken words sit a little lower, clear of the label.
  const text = { x: view.width / 2, y: box.y + box.height / 2 + (speaker ? 4 : 0) };
  return { box, label, text, wrap: box.width - 80 };
}

/** A shot's line at `t` seconds: { text, who } (who null for narration), from its `words`. */
export function lineAt(words, t) {
  if (!words) return { text: '', who: null, t: 0 };
  if (typeof words === 'string') return { text: words, who: null, t: 0 };
  let line = { text: '', who: null, t: 0 };
  for (const entry of words) if (entry.t <= t) line = { text: entry.text, who: entry.who ?? null, t: entry.t };
  return line;
}

// How long the wizard takes to read his lines, until his recorded voice gives the real times: a
// slow storyteller's pace, seconds for each letter, and a little pause after each box.
export const READ_LETTER = 0.072;
export const READ_PAUSE = 0.45;

/** How long it takes to read `lines` aloud (seconds), box after box. */
export const readingSeconds = (lines) => lines.reduce((sum, line) => sum + line.length * READ_LETTER + READ_PAUSE, 0);

/**
 * `lines` read one after the other by `who`, from `start` seconds: the shot's timed lines
 * ([{ t, who, text }]), each shown for as long as it takes to read (readingSeconds), and `end`, when
 * the last one has been read. With `seconds`, they're spread over that long instead, each for its
 * share by length.
 */
export function readLines(who, lines, start, seconds = readingSeconds(lines)) {
  const k = seconds / readingSeconds(lines);
  let t = start;
  const out = lines.map((text) => {
    const line = { t, who, text };
    t += (text.length * READ_LETTER + READ_PAUSE) * k;
    return line;
  });
  return { lines: out, end: start + seconds };
}
