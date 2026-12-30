// The monster chest, the Crystal Cavern's surprise (the owner's, prompts/crystal-cave/characters/08 and 13): it stands there
// like a treasure chest, the crystals on its lid the only sign, until Pix is close. Then it wakes, hops after him, and springs
// at him to bite. When it has lost him, it sits down and is a chest again, wherever it is by then.
// It's one of the enemies (data/adventure/enemies.js, mimic; map letter i). Its steps are systems/adventure/mimicLogic.js;
// entities/AdventureMimic.js plays them.
export const MIMIC = {
  wakes: { across: 150, level: 80 }, // px: how near Pix must be, across and up or down, for it to wake
  wakeMs: 520, // waking up; it's harmless till it's done
  hop: { squatMs: 180, speed: 230, up: 420, landMs: 120 }, // px a second, along and up
  bite: { sees: 230, windupMs: 450, speed: 480, up: 460, snapMs: 220 }, // it leans back (his warning), springs, and its lid snaps shut
  restMs: 850, // after a bite, its lid shut: the time to hit it
  loses: { across: 9 * 64, afterMs: 2500 }, // Pix this far, or not at its level, for this long: it gives up
};

// Which pictures show each of its steps: played once over the step, by its time (`over` its length in ms).
export const MIMIC_FRAMES = {
  waking: ['wake-0', 'wake-1', 'wake-2', 'wake-3', 'wake-4', 'wake-5'],
  squat: ['walk-5', 'walk-0'], hopping: ['walk-1', 'walk-2', 'walk-3'], landed: ['walk-4'],
  windup: ['attack-0', 'attack-1', 'attack-2'], leaping: ['attack-3'], snapping: ['attack-4', 'attack-5'], resting: ['attack-6', 'attack-6', 'attack-7'],
};

// Its drawings: two sheets, the second drawn bigger (`scale` brings it to the first's size). Each frame: the sheet, and where the
// chest's middle and its feet are on it, in px; in the air, its lowest foot. Cut by tools/adventure-mimic-art.mjs.
const CHARACTERS = 'images/levels/cristal-cave/characters';
const first = (x, feet) => ({ sheet: 0, x, feet }), second = (x, feet) => ({ sheet: 1, x, feet });
const STANDS = second(188, 316);
export const MIMIC_ART = {
  sheets: [{ file: `${CHARACTERS}/monster-chest.png`, scale: 1 }, { file: `${CHARACTERS}/monster-checs-2.png`, scale: 0.76 }],
  frames: {
    idle: [STANDS, second(1343, 632)],
    wake: [first(131, 224), first(388, 218), first(643, 215), first(898, 228), first(1167, 228), first(1421, 232)],
    walk: [first(124, 478), first(380, 461), first(642, 446), first(890, 485), first(1152, 487), first(1411, 481)],
    attack: [STANDS, second(583, 316), second(966, 306), second(1340, 291), second(175, 641), second(573, 627), second(960, 627), second(1343, 632)],
    dead: [second(193, 957), second(581, 951), second(960, 964), second(1341, 972)],
  },
};
