// The legend of the crown, told by the old wizard from his book in the opening story: the owner's
// scenario (prompts/story/legend/scenario.md), a page for each of the owner's pictures in
// images/story/legend/, prepared by tools/story-book-art.mjs into STORY_LEGEND_PATH. The book's
// timing and look are in systems/adventure/storyBook.js; AdventureStoryBookScene shows it.
//
// `pages`: in order, each with its `picture` (page-N, the owner's file name) and the wizard's
// `words`, short lines (up to WORDS_FIT letters, so each fits the dialog box), shown one after the
// other as he reads them (storyWords.js readLines); a sentence too long for one box goes on in the
// next, which starts in small letters. The page shows as long as they take to read (storyBook.js
// pageSeconds), or `seconds`. `drawn`: whether the owner has painted it yet; the book shows
// only the drawn pages, so it grows as the pictures come in. He says "Let me show you" in his room
// (the-legend in storyOpening.js), before his book flies off the shelf, so the book has no `intro` of its own.

import { STORY_VOICES } from './storyVoices.js';

export const STORY_LEGEND_PATH = 'assets/adventure/story/legend';
// The most letters a line of the wizard's may have and still fit on one line of the dialog box.
export const WORDS_FIT = 58;

const ALL_PAGES = [
  {
    picture: 'page-1', drawn: true,
    words: [
      'Long, long ago, in a kingdom beyond the mountains,',
      'seven wise wizards joined their magic',
      'to forge a magnificent crown of pure gold.',
      'It was a gift for a kind and noble queen.',
      'But this was no ordinary crown.',
      'Its power could summon the great blue dragon,',
      'guardian of the kingdom.',
    ],
  },
  {
    picture: 'page-2', drawn: true,
    words: [
      'Every year, beneath the silver glow of the full moon,',
      'the kingdom celebrated with music, dancing and feasting.',
      'Lanterns filled the streets,',
      'and songs echoed through the castle halls.',
      'Even the great blue dragon would descend from the clouds,',
      'gathering with the people to share in their joy.',
    ],
  },
  {
    picture: 'page-3', drawn: true,
    words: [
      'But on one such night, while the kingdom danced above,',
      'something stirred beneath the castle.',
      'Through the dark and winding drains',
      'crept a cunning little thief:',
      'a rat bandit with quick paws, sharp eyes',
      'and a heart consumed by greed.',
    ],
  },
  {
    picture: 'page-4', drawn: true,
    words: [
      'Silently, the little thief slipped into the royal chamber.',
      'There, upon its velvet cushion,',
      'lay the queen\'s precious golden crown.',
      'In the blink of an eye, he snatched it away!',
      'And in its place, he left a ridiculous imitation,',
      'fashioned from tin and bottle caps.',
    ],
  },
  {
    picture: 'page-5', drawn: true,
    words: [
      'When morning came, the queen reached for her crown.',
      'But the moment she touched it,',
      'the false crown crumpled in her hands.',
      'Far away, the cunning thief placed the true crown',
      'upon his own head.',
      'A terrible magic awakened.',
      'For whoever wore the crown could command the dragon,',
      'and the great beast could not disobey.',
    ],
  },
  {
    picture: 'page-6', drawn: true,
    words: [
      '"At last! The power is mine!" the thief cried,',
      'raising his paws triumphantly.',
      '"From this day forward, you shall bow before me!',
      'I am the Bandit King!"',
      'And so, from every corner of the land,',
      'thieves, rogues and outlaws gathered beneath his banner.',
      'His little band grew into a mighty army.',
    ],
  },
  {
    picture: 'page-7', drawn: true,
    words: [
      'With the golden crown upon his head,',
      'the Bandit King rode high upon the great blue dragon,',
      'leading his army towards the queen\'s castle.',
      'Above them, dark clouds gathered.',
      'The dragon was bound by the crown\'s terrible magic,',
      'forced to serve the very creature',
      'who had stolen his freedom.',
    ],
  },
  {
    picture: 'page-8', drawn: true,
    words: [
      'Then a mighty storm arose!',
      'The wind from the dragon\'s great wings',
      'swept across the battlefield, scattering all before it.',
      'The queen\'s knights stood bravely against the enemy,',
      'but no shield could withstand such terrible power.',
      'Slowly, they were driven back,',
      'until only the castle walls stood',
      'between the kingdom and ruin.',
    ],
  },
  {
    picture: 'page-9', drawn: true,
    words: [
      'But the kingdom had not yet fallen.',
      'Out onto the battlefield stepped seven wizards,',
      'their robes billowing in the wind.',
      'And the youngest of them... was me.',
      'We raised our staffs together,',
      'and seven beams of brilliant light pierced the storm.',
      'Our magic surrounded the dragon,',
      'holding him fast in the sky.',
    ],
  },
  {
    picture: 'page-10', drawn: true,
    words: [
      'And then... from the shadows came a brave young cat!',
      'With a fearless heart and a mighty leap,',
      'he sprang onto the dragon\'s back,',
      'landing just behind the startled Bandit King!',
    ],
  },
  {
    picture: 'page-11', drawn: true,
    words: [
      'The Bandit King spun around in disbelief.',
      'But before he could utter a word,',
      'the brave little cat delivered one mighty kick!',
      'The wicked thief tumbled through the air,',
      'and the golden crown flew from his head,',
      'spinning and sparkling!',
    ],
  },
  {
    picture: 'page-12', drawn: true,
    words: [
      'The Bandit King had been defeated!',
      'At last, the dragon was free',
      'from the crown\'s terrible command.',
      'The great blue creature spread his mighty wings,',
      'while the golden crown came to rest in the dust below.',
      'Its magic still shimmered...',
      'waiting for someone to wear it again.',
    ],
  },
  {
    picture: 'page-13', drawn: true,
    words: [
      'The bandits scattered in every direction,',
      'fleeing for their lives!',
      'Even their mighty leader turned and ran,',
      'his grand dreams of power crumbling around him.',
      'But as he disappeared into the shadows,',
      'the Bandit King turned back and shouted:',
      '"My time will come! Just you wait!',
      'One day, the kingdom WILL be mine!"',
    ],
  },
  {
    picture: 'page-14', drawn: true,
    words: [
      'The kingdom was saved,',
      'but we seven wizards knew',
      'the danger had not truly passed.',
      'As long as the golden crown remained whole,',
      'its terrible power could one day',
      'fall into the wrong hands again.',
      'And so, we made a difficult decision.',
      'Together, we broke the crown into seven pieces',
      'and scattered them across the land,',
      'hiding each one where no greedy hand could ever find it.',
      'As for the great blue dragon,',
      'he returned to the ancient castle',
      'and settled beneath its oldest foundations,',
      'where he fell into a deep, enchanted sleep.',
      'There he would remain, waiting for the day',
      'when the seven pieces might be found again...',
    ],
  },
];

// Whether the pages are read aloud by the owner's recordings (data/adventure/storyVoices.js). Off:
// the owner's wish (2026-12-25), the legend is told by its words alone, each page as long as it
// takes to read. The recordings are kept, to turn it back on.
export const LEGEND_VOICE = false;

export const STORY_LEGEND = {
  who: 'wizard',
  // With LEGEND_VOICE, each page with its recording, once there is one: the page lasts as long as its
  // voice, and its words change at the voice's pauses (storyBook.js).
  pages: ALL_PAGES.filter((page) => page.drawn)
    .map((page) => (LEGEND_VOICE && STORY_VOICES[page.picture] ? { ...page, voice: page.picture } : page)),
};

// Every page, drawn or not: for the art tool and the tests.
export const STORY_LEGEND_ALL = ALL_PAGES;
