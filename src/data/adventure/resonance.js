// The resonance crystal, one of the Crystal Cavern's traps (the owner's choice, 2026-12-30): a big crystal between two stone
// arms that rings like a bell, over and over. It fills with light first, then rings, and each ring sends a wave
// along its floor to both sides. Pix jumps over the waves. The crystal itself never hurts him.
// A level lists them as `resonators`: [{ col, row, periodMs?, phaseMs?, rings? }]: standing in the middle of its cell; periodMs: from one
// ring to the next; phaseMs: how far into that it starts, so that two take turns; rings: how many waves, one close behind the other.
// How the waves run is systems/adventure/resonanceLogic.js; they're shown by systems/adventure/AdventureResonance.js.
export const RESONANCE = {
  periodMs: 2600, fillMs: 900, ringMs: 450, // it fills for the last fillMs before it rings, and shines for ringMs after
  gapMs: 380, // between the waves of one ring
  wave: {
    speed: 340, // px a second: slower than Pix runs
    from: 100, // px from the crystal's middle, where a wave's front starts: right by the crystal he's safe
    cells: 13, // how far it runs, if no wall or edge ends its floor sooner
    fadePx: 110, // it sinks away over the last of its way, and doesn't hurt once it's half gone
    hurts: { back: 58, front: 6, tall: 44 }, // only its tall front: from this far behind its tip to this far, and how high
    frameMs: 80, depth: 3.3,
  },
  shakePx: 2, depth: 2.6, glow: 0xff4fc8,
};

// Its pictures, cut from the owner's sheet by tools/adventure-resonance-art.mjs, at the size they're shown. middles: the middle of
// each crystal's foot on the sheet (px), all standing on `foot`; waves: each wave's floor on it, all three with their tips at `tip`.
export const RESONANCE_ART = {
  file: 'images/levels/cristal-cave/traps/resonance-crystal.png', path: 'assets/adventure/caves/resonance',
  looks: { quiet: 173, filling: 496, ringing: 819 }, foot: 695, scale: 0.45, crystal: { w: 134, h: 184 },
  waves: { 'wave-0': 368, 'wave-1': 596, 'wave-2': 867 }, tip: 1518, waveScale: 0.38, wave: { w: 196, h: 83 },
};
export const resonancePictures = () => [...Object.keys(RESONANCE_ART.looks), ...Object.keys(RESONANCE_ART.waves)];
export const resonanceKey = (name) => `adventure-resonance-${name}`;
