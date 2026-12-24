// The adventure's recorded music (the owner's own tunes, as audio files), for scenes that have a tune
// of their own instead of the level's composed one (data/music.js). Each: `source`, the owner's file
// (never changed); `file`, the copy the game plays (public/), made smaller by
// tools/adventure-music.mjs (part of npm run assets) at RECORDING_KBPS.
export const ADVENTURE_RECORDINGS = {
  // The Rising Shaft's (autumn-2): from the tower's door shutting behind Pix till he's out of the room.
  'tower-trap': { source: 'images/audio/tower-trap.mp3', file: 'assets/adventure/music/tower-trap.m4a' },
};

// The copies' quality: AAC at this many kbit a second, good for music, a third of the owner's file's size.
export const RECORDING_KBPS = 128;
