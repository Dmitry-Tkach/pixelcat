// The project hub (dev.html, only in development: npm run dev, then /dev.html): one page with a menu
// down its side for everything made to look at the game while it's built: the games themselves, the
// preview pages, the characters, a shortcut into every place in every level, and the project's
// documents. A page opens in the hub; a document is shown as a page to read.
//
// Pages are listed here, by hand, with a line on what each is for (a test checks every page in the
// project's folder is listed). The levels' places come from the levels themselves
// (data/adventure/index.js, `places`), and the documents from the docs folder, so new ones show up
// by themselves.
import { ADVENTURE_LEVELS } from './adventure/index.js';

// The menu's sections, in order. Each item: { id, label, about, url } for a page; the documents'
// section is filled by the page from the files (HUB_DOCS).
export const HUB_SECTIONS = [
  {
    title: 'Games',
    items: [
      { id: 'adventure', label: 'Adventure Paws', url: '/', about: 'The adventure, from its home screen.' },
      { id: 'adventure-all', label: 'Adventure, every level open', url: '/?unlockAll', about: 'The adventure with every level open on the road map.' },
      // The game as players get it, online (published from main by tools/pages-build.mjs).
      { id: 'live', label: 'Live game (GitHub Pages)', url: 'https://dmitry-tkach.github.io/pixelcat/', about: 'The published game, online, as players see it: it opens on the adventure. It changes only when it\'s published again.' },
    ],
  },
  {
    title: 'Characters',
    items: [
      { id: 'characters', label: 'Sprites', url: '/characters.html', about: 'Every character played as frames, at its size in the game, with all its moves; and the character packs\' characters not in the game yet.' },
      { id: 'puppets', label: 'Puppets', url: '/puppets.html', about: 'The characters built from parts: the Storm Owl and its little owls, the Rootbreaker, Rocco\'s puppet.' },
      { id: 'cat-preview', label: 'Pix\'s moves', url: '/cat-preview.html', about: 'The hero cat\'s moves, on the Autumn world\'s ground.' },
      { id: 'sidi-preview', label: 'Sidi\'s moves', url: '/sidi-preview.html', about: 'Sidi\'s moves and whole jobs, beside Pix for size.' },
      { id: 'owl-preview', label: 'Storm Owl', url: '/owl-preview.html', about: 'The Storm Owl\'s puppet: its moves, faces, flight and attacks.' },
      { id: 'rocco-rig-preview', label: 'Rocco\'s puppet', url: '/rocco-rig-preview.html', about: 'Rocco\'s puppet up close: his idle, faces and feelings, his joints, and the drawing he was cut from.' },
      { id: 'knight-preview', label: 'Practice knight', url: '/knight-preview.html', about: 'The practice puppet the puppet rules were tried on, before Rocco.' },
    ],
  },
  {
    title: 'Story',
    items: [
      { id: 'story-preview', label: 'Story preview', url: '/story-preview.html', about: 'The opening story\'s shots, one by one.' },
      { id: 'story-talking', label: 'Talking at the rune', url: '/story-talking-preview.html', about: 'The story\'s talking scene at the rune stone.' },
    ],
  },
  {
    title: 'Sound',
    items: [
      { id: 'audio-test', label: 'Audio test', url: '/audio-test.html', about: 'Every tune and sound in the game, to play and compare.' },
    ],
  },
  {
    title: 'Test levels',
    items: [
      { id: 'first-level', label: 'Straight into level 1', url: '/?adventure', about: 'The adventure\'s first level, skipping the menus.' },
      { id: 'cave-1', label: 'Crystal Cavern 1 (being built)', url: '/?cave1', about: 'Glittering Deep, the whole way down. Add =mines, =rings, =eruption, =hall or =golem to start at a part.' },
      { id: 'sidi-test', label: 'Sidi\'s test level', url: '/?sidi', about: 'Her help: a scene, a call spot, and her strike and bomb at the gunners.' },
      { id: 'biters-test', label: 'Biting traps', url: '/?biters', about: 'The angry flower and the angry mushroom.' },
      { id: 'swings-test', label: 'Swinging ropes', url: '/?swings', about: 'Rope to rope, swinging.' },
      { id: 'rays-test', label: 'Crystal ray puzzle', url: '/?rays', about: 'One light, two lifts and a door: turn the crystals in the right order.' },
      { id: 'rays-split-test', label: 'Crystal ray puzzle 2: the split crystal', url: '/?rays=2', about: 'One crystal cuts the light in two: every lift, and the door, needs two lights at once.' },
      { id: 'rays-golem-test', label: 'Crystal ray puzzle 3: the dark mirrors', url: '/?rays=3', about: 'Dark mirrors stop the light. Get the Stone Golem to charge, and he smashes them.' },
      { id: 'eruption-test', label: 'Crystal eruption', url: '/?eruption', about: 'Crystals shoot up out of the floor: pink ones hurt, green ones throw Pix up high.' },
      { id: 'geode-test', label: 'Geode mines', url: '/?mines', about: 'Stones that wake as Pix comes near, and explode: run, lead an enemy to one, or break a cracked wall.' },
      { id: 'resonance-test', label: 'Resonance crystals', url: '/?resonance', about: 'Crystals that ring like bells: jump over the waves they send along the floor.' },
      { id: 'bats-test', label: 'Bat-dragons', url: '/?bats', about: 'They scream, then dive at Pix: over a flat floor, over erupting crystals, and in a gap.' },
      { id: 'mimic-test', label: 'Monster chest', url: '/?chest', about: 'A treasure chest with crystals on its lid: it wakes, hops after Pix, and bites.' },
      { id: 'troll-test', label: 'The troll\'s arena', url: '/?boss=troll1', about: 'The troll\'s fight, in a test arena.' },
    ],
  },
];

// A shortcut into each place a level names (`places`): the level starts there (?at=<place>).
export const HUB_PLACES = ADVENTURE_LEVELS.filter((level) => level.places).map((level) => ({
  title: `${level.title} (${level.id})`,
  items: Object.keys(level.places).map((place) => ({
    id: `at-${place}`, label: place, url: `/?at=${place}`, about: `${level.title}, starting at "${place}".`,
  })),
}));

// The documents: the project's guide and README in its folder, and everything in docs/. The page
// reads them as text (Vite's import.meta.glob); each is { id, label, path }.
export const HUB_DOC_FILES = ['AGENTS.md', 'README.md'];

/** A document's menu entry from its path ('docs/sidi-brain.md' -> "Sidi brain"). */
export function hubDoc(path) {
  const name = path.split('/').pop().replace(/\.md$/, '');
  const label = name === 'AGENTS' ? 'Guide for agents' : name === 'README' ? 'README' : name.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
  return { id: `doc-${name.toLowerCase()}`, label, path };
}
