# Adventure Paws

A 2D platformer for the browser, built with Phaser 3 and plain JavaScript. Pix, the grey tabby cat with the red scarf, and Sidi the fox race Rocco the rat for the crown pieces across seven fantasy worlds. They climb, fight and explore, three levels a world, with a boss at each world's end.

Play it online: https://dmitry-tkach.github.io/pixelcat/

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the game locally, at `/`; the project hub is at `/dev.html` |
| `npm test` | Runs the unit tests, in seconds |
| `npx vite build` | Builds the game into `dist/` |
| `npm run build:pages <folder>` | Builds the game for GitHub Pages |
| `npm run assets` | Prepares every image in `public/assets` from `images/` |

## Controls

- Left and Right (or A and D) to run, Space (or Up, W) to jump, again in the air to jump higher
- Up and Down to climb ladders; Down to slide, or dive in the air
- Shift to dash, X to swipe, or to shoot once Pix has found the minigun (hold for a burst), Q or 1-5 to change rounds
- E to call Sidi where she can help; Esc or P for the menu

## The project

How the game is built, its rules and its traps are in `AGENTS.md`. The old runner game, "Bath Day Escape", is stored in `legacy/runner/`.
