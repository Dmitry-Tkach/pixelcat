// Cuts Rocco's helper rat's moves from the owner's strips (data/adventure/ratHelper.js) into his
// frames.
//
//   node tools/cut-rat-helper.mjs
//
// then npm run assets (all of it). See tools/cutCharacter.mjs.
import { RAT_HELPER } from '../src/data/adventure/ratHelper.js';
import { cutCharacter } from './cutCharacter.mjs';

await cutCharacter(RAT_HELPER);
