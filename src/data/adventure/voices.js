// The bosses' voices (the owner's plan, 2026-11-27): their effects are made by the game's own sounds
// (data/sounds.js, data/adventure/sounds.js), but a boss's voice (laughing, shouting, grumbling) is a
// real recording: the owner makes them with an AI sound tool, in the style of Rayman Legends' made-up
// gibberish. tools/adventure-voices.mjs prepares them from the owner's files (mono, trimmed, all at the
// same loudness, small) into VOICE_PATH; systems/adventure/AdventureVoices.js plays them.
//
// VOICES: each boss's voices, each a list of its takes (the game picks one at random each time, so
// it never sounds quite the same twice), by the owner's file (in their sounds folder) it's made from.
export const VOICE_PATH = 'assets/adventure/voices';
export const VOICE_SOURCE = 'images/levels/autumn/boss-design/owl/sounds';

export const VOICES = {
  owl: {
    // Cackling like crazy, showing off in the background.
    cackle: ['Firefly_audio_The_cartoon_rird_laugh_variation2.wav', 'Firefly_audio_The_cartoon_rird_laugh_variation3.wav'],
    // Its big laugh when it hits the cat.
    laugh: ['Firefly_audio_A_big_cartoon_owl_bursting_into_a_loud_triumphant__variation2.wav', 'Firefly_audio_A_big_cartoon_owl_bursting_into_a_loud_triumphant__variation3.wav', 'laughing.wav'],
    // Its battle cry before an attack, and at the cat as it taunts him.
    shout: ['Firefly_audio_use_varint_2_as_a_reference._Create_an_angry_carto_variation1.wav'],
    // Grumbling when the cat gets away, ending "hmph!".
    fume: ['frustrated.wav'],
    // Embarrassed: a sheepish mumble and a sigh.
    embarrassed: ['embarased.wav'],
    // Spying: "found you!".
    foundYou: ['surprised.wav'],
    // A mischievous hoot now and then from far behind.
    hoot: ['hoho.wav'],
  },
};

// A voice take's file in the game: `owl-cackle-1` and so on.
export const voiceKey = (boss, voice, i) => `${boss}-${voice}-${i + 1}`;

// How they're prepared: all brought to the same loudness (rmsDb, dB below full), never louder than
// peakDb at their loudest; what's quieter than `quiet` (dB) at the start and end is trimmed, with a
// fade of fadeMs at each end so it never clicks.
export const VOICE_LEVEL = { rmsDb: -17, peakDb: -1.5, quiet: -40, fadeMs: 8 };
