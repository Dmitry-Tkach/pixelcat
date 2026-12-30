import Phaser from 'phaser';
import { ADVENTURE_HERO } from '../data/adventure/index.js';
import { bossTryOutArena, loadCoreArt, makeCoreAnims } from './adventureLoading.js';
import { devPlace } from '../systems/adventure/devPlaces.js';
import { loadCharacters, makeCharacterAnims } from './characterLoading.js';
import { loadingDone, loadingProgress } from '../ui/adventureLoadingScreen.js';

// The characters the adventure plays: its hero, with bare paws and with the minigun. Nobody from the
// runner, and none of the hero's other looks.
export const ADVENTURE_CHARACTERS = [ADVENTURE_HERO.character, ADVENTURE_HERO.armed];

// The adventure's boot scene, on its page (index.html): loads the art every level shares and its
// battle cats, then opens its home screen. While developing:
//   ?boss=troll1   goes straight to a boss's test arena
//   ?sidi          goes straight to Sidi's test level (data/adventure/sidiTest.js)
//   ?biters        goes straight to the biting traps' test level (data/adventure/bitersTest.js)
//   ?swings        goes straight to the swinging ropes' test level (data/adventure/swingsTest.js)
//   ?rays          goes straight to the crystal ray puzzle's test level (data/adventure/raysTest.js)
//   ?rays=2        goes straight to its second part's, the split crystal (data/adventure/raysSplitTest.js)
//   ?rays=3        goes straight to its third part's, the dark mirrors and the golem (data/adventure/raysGolemTest.js)
//   ?eruption      goes straight to the crystal eruptions' test level (data/adventure/eruptionTest.js)
//   ?mines         goes straight to the geode mines' test level (data/adventure/geodeTest.js)
//   ?cave1         goes straight to the Crystal Cavern's first level, still being built (data/adventure/caves1.js);
//                  ?cave1=mines, rings, eruption, hall or golem starts at that part of it
//   ?chest         goes straight to the monster chest's test level (data/adventure/mimicTest.js)
//   ?bats          goes straight to the bat-dragons' test level (data/adventure/batsTest.js)
//   ?resonance     goes straight to the resonance crystals' test level (data/adventure/resonanceTest.js)
//   ?adventure     goes straight to the first level
//   ?touch         shows the touch buttons on a computer, to try with a mouse (with any of these)
export class AdventureBootScene extends Phaser.Scene {
  constructor() {
    super('AdventureBoot');
  }

  preload() {
    // The page's loading screen shows how far it's got (ui/adventureLoadingScreen.js).
    this.load.on('progress', loadingProgress);
    loadCoreArt(this); // each level loads its own world's as it opens (adventureLevelArt.js)
    loadCharacters(this, ADVENTURE_CHARACTERS);
  }

  create() {
    loadingDone(); // faded away over the first screen
    makeCharacterAnims(this, ADVENTURE_CHARACTERS);
    makeCoreAnims(this);
    const arena = bossTryOutArena();
    if (arena) {
      this.scene.start('Adventure', { level: arena });
      return;
    }
    if (import.meta.env.DEV && (new URLSearchParams(location.search).has('adventure') || devPlace())) {
      this.scene.start('Adventure', { levelIndex: devPlace()?.levelIndex ?? 0 });
      return;
    }
    this.scene.start('AdventureMenu', { screen: 'home' });
  }
}
