import Phaser from 'phaser';
import { STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { STORY_LEGEND_PATH } from '../data/adventure/storyLegend.js';
import {
  BOOK_FAR, CURL_STRIPS, bookAt, bookLayout, bookPlace, curlAt,
} from '../systems/adventure/storyBook.js';
import { StoryDialog } from '../systems/adventure/AdventureStoryDialog.js';

// Plays a story shot told from a book (data/adventure/storyOpening.js, a shot with `book`): the
// wizard's legend. The book lies in his room; the camera moves into it, each page's picture shows
// while he reads it in the dialog box, and the pages turn one by one; at the end the camera moves
// back out. Its timing and sizes are in systems/adventure/storyBook.js, its art is prepared by
// tools/story-book-art.mjs. Like AdventureStoryScene, story-preview.html changes its settings.

// A turning page's strips overlap by this much (pixels), so no gap shows between them; its shadow
// is this dark at most, and falls this far (of a half page) for each half page it lifts.
const STRIP_OVERLAP = 1.5;
const SHADOW_ALPHA = 0.28;
const SHADOW_REACH = 0.25;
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
    this.load.image('book-gutter', at('gutter.png'));
    for (const { picture } of this.shot.book.pages) this.load.image(`book-${picture}`, at(`${picture}.webp`));
  }

  create() {
    const { width, height } = this.scale;
    const { paper, cover } = bookLayout();
    this.paper = paper;
    this.half = paper.width / 2;
    this.room = this.add.image(width / 2, height / 2, 'book-room').setDepth(DEPTH.room);
    this.roomScale = Math.max(width / this.room.width, height / this.room.height);
    for (const { picture } of this.shot.book.pages) this.addFrames(`book-${picture}`);
    // The two open pages lying flat, and over them the page turning: thin strips bent like paper
    // (storyBook.js curlAt), with its shadow on the pages under it.
    const key = `book-${this.shot.book.pages[0].picture}`;
    this.left = this.add.image(paper.x, paper.y, key, 'left').setOrigin(0);
    this.right = this.add.image(0, paper.y, key, 'right').setOrigin(0);
    this.shadow = this.add.graphics();
    this.strips = Array.from({ length: CURL_STRIPS }, () => this.add.image(0, 0, key, 'right').setOrigin(0, 0.5));
    this.book = this.add.container(0, 0, [
      this.add.image(cover.x, cover.y, 'book-cover').setOrigin(0),
      this.left, this.right,
      this.add.image(paper.x, paper.y, 'book-gutter').setOrigin(0),
      this.shadow, ...this.strips,
    ]).setDepth(DEPTH.book);
    this.dialog = new StoryDialog(this, DEPTH.words);
    this.ready = true;
    this.place();
  }

  /**
   * Cuts a page's picture (its two pages of paper) into frames: its left and right halves, and each
   * half in CURL_STRIPS strips for turning (`left-<i>`, `right-<i>`, from the spine out on the
   * right, from the outer edge in on the left).
   */
  addFrames(key) {
    const texture = this.textures.get(key);
    if (texture.has('left')) return;
    const { width, height } = texture.getSourceImage();
    const half = width / 2;
    texture.add('left', 0, 0, 0, half, height);
    texture.add('right', 0, half, 0, half, height);
    const w = half / CURL_STRIPS;
    for (let i = 0; i < CURL_STRIPS; i++) {
      texture.add(`left-${i}`, 0, i * w, 0, w, height);
      texture.add(`right-${i}`, 0, half + i * w, 0, w, height);
    }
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
    // While a page turns, the next page lies under it on the right; the turning page's back is the
    // next page's left half, which comes to lie over the old one.
    this.left.setTexture(key(b.page), 'left');
    this.right.setTexture(key(b.turn === null ? b.page : b.next), 'right');
    const g = this.shadow.clear();
    const strips = b.turn === null ? [] : curlAt(b.turn);
    this.strips.forEach((image, i) => {
      const strip = strips[i];
      image.setVisible(!!strip);
      if (!strip) return;
      // Its front shows this page's right half, its back the next page's left half (from the outer
      // edge in, so strip i from the spine is the left half's strip counted from the middle).
      const frame = strip.back ? `left-${CURL_STRIPS - 1 - i}` : `right-${i}`;
      const shade = Math.round(255 * (1 - strip.shade));
      const x = Math.min(strip.x0, strip.x1) * this.half;
      const w = Math.abs(strip.x1 - strip.x0) * this.half;
      image.setTexture(key(strip.back ? b.next : b.page), frame)
        .setPosition(x, 0)
        .setDisplaySize(w + STRIP_OVERLAP, this.paper.height * strip.scale)
        .setTint(Phaser.Display.Color.GetColor(shade, shade, shade));
      // Its shadow falls on the page below, away from the light (from the upper left), softer as
      // it lifts higher.
      if (strip.lift > 0) {
        g.fillStyle(0x2a1a0a, SHADOW_ALPHA * Math.min(1, strip.lift * 4) * (1 - strip.lift * 0.5))
          .fillRect(x + strip.lift * SHADOW_REACH * this.half, this.paper.y, w + STRIP_OVERLAP, this.paper.height);
      }
    });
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
