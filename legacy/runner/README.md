# Bath Day Escape (stored)

The project's first game, a runner: the home cat runs from the family (the girl, the boy, grandma) through four worlds (City, Village, Farm, Sunset), with three bosses (Crown Cat, Bomber Rat, Ginger Gunner). It was frozen on 2026-11-12, when work moved to the adventure, and stored here on 2026-12-27, with the first page that let players choose between the two games (the owner's choice). It's kept, not played.

## Playing it again

This folder isn't playable on its own: it needs the files it shared with the adventure as they were then. The git tag `runner-legacy` keeps the whole project as it last worked, so:

```
git checkout runner-legacy
npm install
npm run dev
```

then open `/runner.html` (the runner) or `/` (the choice of the two games). Come back with `git checkout dev`.

## What's here

The paths are the ones the files had in the project, under this folder:

- `src/`: the runner's own code (its scenes, levels, chasers, bosses, obstacles, home screen and HUD), the first page (`src/pages/choice.js`, `src/ui/GameChoice.js`), and copies of the files it shared with the adventure, as they were when it was stored (`src/audio`, `src/config`, `src/entities/Cat.js`, `src/data/characters.js` and others). The copies are for reading: the adventure's own copies have changed since.
- `index.html` (the choice of the two games) and `runner.html`.
- `tests/`: its unit tests, and the play and real-time tests that ran it in headless Chrome.
- `tools/`: the tools that drew and cut its art (the city and world art, the home art, the chasers' and bosses' cutting), and copies of `prepare-assets.mjs` and `outline-art.mjs` as they were, with the runner's part.
- `public/assets/`: its prepared art: the family, the bosses, the dog and the birds (`sprites/`), the City, worlds and home pictures, and the first page's pictures (`ui/`). The owner's source art is still in `images/`.
- `README-original.md`: the project's README from the runner's time.
- `package.json`, `vite.config.js`: as they were, with the runner's commands and pages.
