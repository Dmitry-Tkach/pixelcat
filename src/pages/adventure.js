import { ADVENTURE_ROADMAP } from '../data/adventure/roadmap.js';
import { AdventureBootScene } from '../scenes/AdventureBootScene.js';
import { AdventureMenuScene } from '../scenes/AdventureMenuScene.js';
import { AdventureScene } from '../scenes/AdventureScene.js';
import { AdventureStoryScene } from '../scenes/AdventureStoryScene.js';
import { AdventureStoryBookScene } from '../scenes/AdventureStoryBookScene.js';
import { AdventureStoryLoaderScene } from '../scenes/AdventureStoryLoaderScene.js';
import { startGame, unlockAll } from '../startGame.js';
import '../ui/adventure-phone.css'; // after the other styles: the menus on a phone
import { setUpAdventurePerfPanel } from '../ui/adventurePerfPanel.js';
import { Progress } from '../systems/Progress.js';

// The adventure's page, index.html: "Adventure Paws", with only the adventure's scenes, art and
// progress. Its menus have a scene of their own (AdventureMenuScene), which draws nothing, so
// nothing is drawn behind them.

// The canvas's colour while the game loads, before anything's drawn: black, not the runner's sky blue
// (the owner's wish, 2026-11-30).
const LOADING_BACKGROUND = '#000000';

// The opening story's two scenes, and the one that loads their pictures ahead, play it (systems/adventure/AdventureStoryRun.js).
startGame([AdventureBootScene, AdventureMenuScene, AdventureScene, AdventureStoryScene, AdventureStoryBookScene, AdventureStoryLoaderScene], (game) => {
  game.registry.set('adventureProgress', new Progress({
    levelIds: ADVENTURE_ROADMAP.map((stop) => stop.id),
    key: 'cat-escape-adventure',
    unlockAll,
  }));
  // While developing, P shows what makes a level heavy (ui/adventurePerfPanel.js).
  if (import.meta.env.DEV) setUpAdventurePerfPanel(game, { shown: new URLSearchParams(location.search).has('perf') });
}, { background: LOADING_BACKGROUND });
