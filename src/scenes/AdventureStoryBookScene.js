import Phaser from 'phaser';
import { STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { STORY_LEGEND_PATH } from '../data/adventure/storyLegend.js';
import {
  BOOK_FAR, bookAt, bookLayout, bookPlace, turnAt,
} from '../systems/adventure/storyBook.js';
import { StoryDialog } from '../systems/adventure/AdventureStoryDialog.js';

// Plays a story shot told from a book (data/adventure/storyOpening.js, a shot with `book`): the
// wizard's legend. The book lies in his room; the camera moves into it, each page's picture shows
// while he reads it in the dialog box, and the pages turn one by one; at the end the camera moves
// back out. Its timing and sizes are in systems/adventure/storyBook.js, its art is prepared by
// tools/story-book-art.mjs. Like AdventureStoryScene, story-preview.html changes its settings.

// The pictures are kept at this size (story-book-art.mjs PAGE_SIZE); the book shows them smaller.
const PAGE_TEXTURE = { width: 1280, height: 720 };
// How much the room behind grows as the camera moves in (of the book's zoom change).
const ROOM_GROW = 0.12;
// Draw order: the room, the book, the dialog box.
const DEPTH = { room: 0, book: 1, words: 10 };

export class AdventureStoryBookScene extends Phaser.Scene {
  constructor() {
    super('AdventureStoryBook');
  }

  init(data) {
    this.shotId = data.shot;
    this.shot = STORY_SHOTS[this.shotId];
    this.loop = data.loop ?? false;
    this.settings = data.settings ?? { playing: true, speed: 1, shown: { words: true } };
    this.time0 = 0;
    this.ready = false;
  }

  preload() {
    const at = (file) => `${STORY_LEGEND_PATH}/${file}`;
    this.load.image('book-room', at('room.webp'));
    this.load.image('book-cover', at('book.png'));
    this.load.image('book-sheet', at('sheet.png'));
    this.load.image('book-gutter', at('gutter.png'));
    for (const { picture } of this.shot.book.pages) this.load.image(`book-${picture}`, at(`${picture}.webp`));
  }

  create() {
    const { width, height } = this.scale;
    const { picture, paper, cover } = bookLayout();
    this.room = this.add.image(width / 2, height / 2, 'book-room').setDepth(DEPTH.room);
    this.roomScale = Math.max(width / this.room.width, height / this.room.height);
    this.book = this.add.container(0, 0).setDepth(DEPTH.book);
    const k = picture.width / PAGE_TEXTURE.width;
    const half = PAGE_TEXTURE.width / 2;
    // A page's half: its picture, cropped to its left or right half (cropHalf), in its place.
    const pageHalf = () => this.add.image(picture.x, picture.y, 'book-cover').setOrigin(0).setScale(k);
    this.cropHalf = (image, key, side) => image.setTexture(key)
      .setCrop(side === 'left' ? 0 : half, 0, half, PAGE_TEXTURE.height);
    this.left = pageHalf();
    this.right = pageHalf();
    // The page turning: its paper and its picture, in a container hinged on the gutter (x 0), so
    // squeezing it sideways folds it toward the middle.
    this.sheetPaper = this.add.image(0, paper.y, 'book-sheet').setOrigin(0);
    this.sheetPicture = this.add.image(picture.x, picture.y, 'book-cover').setOrigin(0).setScale(k);
    this.sheet = this.add.container(0, 0, [this.sheetPaper, this.sheetPicture]);
    this.book.add([
      this.add.image(cover.x, cover.y, 'book-cover').setOrigin(0),
      this.left, this.right,
      this.add.image(paper.x, paper.y, 'book-gutter').setOrigin(0),
      this.sheet,
    ]);
    this.paper = paper;
    this.dialog = new StoryDialog(this, DEPTH.words);
    this.ready = true;
    this.place();
  }

  update(_, delta) {
    if (!this.ready) return;
    if (this.settings.playing) {
      this.time0 += (delta / 1000) * this.settings.speed;
      if (this.time0 > this.shot.seconds) {
        if (this.loop) this.time0 = 0;
        else {
          this.time0 = this.shot.seconds;
          this.events.emit('story-shot-done', this.shotId);
        }
      }
    }
    this.place();
  }

  /** Puts the book, its pages and the words where they are now. */
  place() {
    const t = this.time0;
    const { pages } = this.shot.book;
    const b = bookAt(this.shot.book, t);
    const where = bookPlace(this.scale, b.zoom);
    this.book.setPosition(where.x, where.y).setScale(where.scale).setAlpha(b.shown);
    // The room behind grows a little as the camera moves in, more slowly than the book: it is
    // further away.
    this.room.setAlpha(b.shown).setScale(this.roomScale * (1 + (b.zoom - BOOK_FAR) * ROOM_GROW));
    const key = (i) => `book-${pages[i].picture}`;
    // While a page turns, the next page shows under it on the right; its left half unfolds over
    // the old page's left half.
    this.cropHalf(this.left, key(b.page), 'left');
    this.cropHalf(this.right, key(b.turn === null ? b.page : b.next), 'right');
    if (b.turn === null) {
      this.sheet.setVisible(false);
    } else {
      const turn = turnAt(b.turn);
      const shade = Math.round(255 * (1 - turn.shade));
      const tint = Phaser.Display.Color.GetColor(shade, shade, shade);
      this.cropHalf(this.sheetPicture, key(turn.side === 'right' ? b.page : b.next), turn.side);
      this.sheetPaper.setX(turn.side === 'right' ? 0 : this.paper.x);
      this.sheetPaper.setTint(tint);
      this.sheetPicture.setTint(tint);
      this.sheet.setVisible(true).setScale(Math.max(0.001, turn.width), 1);
    }
    this.dialog.place(this.shot.words, t, this.settings.shown.words);
  }

  /** The shot's time, in seconds, for the preview's slider. */
  get seconds() {
    return this.time0;
  }

  set seconds(t) {
    this.time0 = Math.min(this.shot.seconds, Math.max(0, t));
  }
}
