// Cuts Rocco's moves from the owner's sheet (data/adventure/rocco.js) into his frames.
//
//   node tools/cut-rocco.mjs
//
// then npm run assets (all of it). See tools/cutCharacter.mjs.
import { ROCCO } from '../src/data/adventure/rocco.js';
import { cutCharacter } from './cutCharacter.mjs';

await cutCharacter(ROCCO);
