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
      'Long ago, seven wise wizards forged a crown of gold...',
      '...a gift for the good queen of the Lands.',
      'With it, she could call the great blue dragon.',
    ],
  },
  {
    picture: 'page-2', drawn: true,
    words: [
      'Each year, under the silver moon, the kingdom feasted.',
      'Even the dragon came, to listen to the songs.',
    ],
  },
  {
    picture: 'page-3', drawn: true,
    words: [
      'But that night, a shadow crept up through the drains...',
      '...a sly rat bandit, with greed in his heart.',
    ],
  },
  {
    picture: 'page-4', drawn: true,
    words: [
      'Quick as a whisper, he stole the golden crown...',
      '...and left a crown of tin and bottle caps behind!',
    ],
  },
  {
    picture: 'page-5', drawn: true, seconds: 8.5,
    words: [
      'At dawn, the false crown bent in the queen\'s hands.',
      'Far away, the bandit placed the true crown on his head...',
      '...and the dragon could no longer refuse him.',
    ],
  },
  {
    picture: 'page-6', drawn: true,
    words: [
      '"Bow to me!" he cried. "I am the Bandit King!"',
      'Thieves and rogues flocked to him from every corner.',
    ],
  },
  {
    picture: 'page-7', drawn: true,
    words: [
      'Their army marched upon the queen\'s castle...',
      '...and the dragon, bound by the crown, flew with them.',
    ],
  },
  {
    picture: 'page-8', drawn: true,
    words: [
      'Fire filled the sky. No shield could stand against it.',
      'The queen\'s knights fell back to the castle walls.',
    ],
  },
  {
    picture: 'page-9', drawn: true,
    words: [
      'Then the seven wizards raised their staffs as one...',
      '...and their magic held the dragon fast.',
    ],
  },
  {
    picture: 'page-10', drawn: true,
    words: [
      'Then a brave young cat leapt onto the dragon\'s back...',
      '...right behind the Bandit King!',
    ],
  },
  {
    picture: 'page-11', drawn: true,
    words: [
      'With one mighty kick, he sent the bandit tumbling...',
      '...and the crown flew from his head!',
    ],
  },
  {
    picture: 'page-12', drawn: true,
    words: [
      'The Bandit King was beaten.',
      'The golden crown lay shining in the dust.',
    ],
  },
  {
    picture: 'page-13', drawn: true, seconds: 8.5,
    words: [
      'The bandits fled for their lives.',
      'The Bandit King fled too, crying out:',
      'My time will come! The kingdom will be mine!',
    ],
  },
  {
    picture: 'page-14', drawn: true, seconds: 9,
    words: [
      'So that no one could ever misuse its power again...',
      '...the wizards broke it in seven and hid the pieces.',
      'And the dragon sank into sleep beneath the old castle.',
    ],
  },
];

export const STORY_LEGEND = {
  who: 'wizard',
  pages: ALL_PAGES.filter((page) => page.drawn),
};

// Every page, drawn or not: for the art tool and the tests.
export const STORY_LEGEND_ALL = ALL_PAGES;
