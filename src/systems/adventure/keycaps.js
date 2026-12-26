// How a key looks when the game shows it (the tutorial's tips over Pix, the controls card in the
// menus): a cream keycap with a golden edge and a little depth under it, in the game's rounded font.
// One look for both, so a key on the card is the key the tips showed. Sizes in screen px.
export const KEYCAP = {
  height: 38, // its face
  depth: 5, // its side, under the face
  minWidth: 38,
  letterWidth: 11, // a label's letters, about, for a wide key (Space, Shift)
  pad: 14, // either side of a wide key's label
  gap: 8, // between keys in a row
  radius: 8,
  outline: 2,
  face: 0xfff6df,
  side: 0xc99a3c,
  edge: 0x8a6424,
  text: '#3a2a18',
  font: "Fredoka, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif",
  fontSize: 20,
};

/** How wide a key with `label` on it is: square for one letter or arrow, wider for a word. */
export const keycapWidth = (label) => Math.max(KEYCAP.minWidth, label.length > 1 ? label.length * KEYCAP.letterWidth + KEYCAP.pad * 2 : 0);

/** A colour (0xrrggbb) as CSS. */
export const cssColour = (colour) => `#${colour.toString(16).padStart(6, '0')}`;
