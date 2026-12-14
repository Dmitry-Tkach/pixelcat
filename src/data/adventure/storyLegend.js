// The legend of the crown, told by the old wizard from his book in the opening story: the owner's
// scenario (prompts/story/legend/scenario.md), a page for each of the owner's pictures in
// images/story/legend/, prepared by tools/story-book-art.mjs into STORY_LEGEND_PATH. The book's
// timing and look are in systems/adventure/storyBook.js; AdventureStoryBookScene shows it.
//
// `pages`: in order, each with its `picture` (page-N, the owner's file name) and the wizard's
// `words`, short lines (up to WORDS_FIT letters, so each fits the dialog box), shown one after the
// other while the page shows (`seconds`, else storyBook.js BOOK_PAGE_SECONDS). `drawn`: whether the owner has painted it yet; the book shows
// only the drawn pages, so it grows as the pictures come in. He says "Let me show you" in his room
// (the-legend in storyOpening.js), before his book flies off the shelf, so the book has no `intro` of its own.

export const STORY_LEGEND_PATH = 'assets/adventure/story/legend';
// The most letters a line of the wizard's may have and still fit on one line of the dialog box.
export const WORDS_FIT = 58;

const ALL_PAGES = [
  {
    picture: 'page-1', drawn: true, seconds: 8.5,
    words: [
      'Long ago, seven wise wizards made a golden crown...',
      '...for the good queen, so she could call the dragon...',
      '...whenever the Lands needed his help.',
    ],
  },
  {
    picture: 'page-2', drawn: true,
    words: ['Every year, at the Moon Feast, the whole kingdom danced.', 'Even the dragon came to listen.'],
  },
  {
    picture: 'page-3', drawn: true,
    words: ['But that night, a sly rat bandit crept in...', '...through the drains, where nobody was watching.'],
  },
  {
    picture: 'page-4', drawn: true,
    words: ['He took the golden crown...', '...and left one of tin and bottle caps in its place!'],
  },
  {
    picture: 'page-5', drawn: true, seconds: 8.5,
    words: [
      'In the morning, the crown bent in the queen\'s hands.',
      'Far away, the bandit put on the real one...',
      '...and the dragon had to obey him.',
    ],
  },
  {
    picture: 'page-6', drawn: true,
    words: ['He called himself the Bandit King.', 'Bandits came from all over the kingdom to join him.'],
  },
  {
    picture: 'page-7', drawn: true,
    words: ['They marched against the queen...', '...and the dragon had to fight for them.'],
  },
  {
    picture: 'page-8', drawn: true,
    words: ['The dragon was too strong.', 'The knights were pushed back to the castle walls.'],
  },
  {
    picture: 'page-9', drawn: true,
    words: ['Then the seven wizards raised their staffs...', '...and their magic held the dragon still.'],
  },
  {
    picture: 'page-10', drawn: true,
    words: ['Then a brave young cat leapt onto the dragon\'s back...', '...right behind the Bandit King!'],
  },
  {
    picture: 'page-11', drawn: true,
    words: ['He kicked the Bandit King off the dragon...', '...and the crown flew from his head!'],
  },
  {
    picture: 'page-12', drawn: true,
    words: ['The Bandit King was beaten.', 'The golden crown lay in the dust.'],
  },
  {
    picture: 'page-13', drawn: true, seconds: 8.5,
    words: [
      'The bandits ran for their lives.',
      'The Bandit King ran too, shouting:',
      '"My time will come! The kingdom will be mine!"',
    ],
  },
  {
    picture: 'page-14', drawn: true, seconds: 9,
    words: [
      'So no one could ever use it again, they broke the crown...',
      '...and sent its pieces to hide in the magic worlds.',
      'And the dragon fell asleep under the old castle.',
    ],
  },
];

export const STORY_LEGEND = {
  who: 'wizard',
  pages: ALL_PAGES.filter((page) => page.drawn),
};

// Every page, drawn or not: for the art tool and the tests.
export const STORY_LEGEND_ALL = ALL_PAGES;
