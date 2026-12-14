import Phaser from 'phaser';
import { STORY_SHOTS } from '../data/adventure/storyOpening.js';
import { STORY_LEGEND_PATH } from '../data/adventure/storyLegend.js';
import {
  BOOK_FAR, COVER_STRIPS, CURL_STRIPS, bookAt, bookLayout, bookPlace, bookShift, curlAt,
} from '../systems/adventure/storyBook.js';
import { StoryDialog } from '../systems/adventure/AdventureStoryDialog.js';
import { playCues } from '../systems/adventure/storySounds.js';
import { StorySkip } from '../systems/adventure/AdventureStorySkip.js';
import { StoryVoice } from '../systems/adventure/AdventureStoryVoice.js';

// Plays a story shot told from a book (data/adventure/storyOpening.js, a shot with `book`): the
// wizard's legend. The book lies closed in his room; the camera moves into it, its cover swings
// open, each page's picture shows while he reads it in the dialog box, and the pages turn one by
// one; at the end the cover swings shut and the camera moves back out. The book itself is
// quiet. Its timing and sizes are in systems/adventure/storyBook.js, its art is prepared by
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
    // The shot's recorded voice (AdventureStoryVoice.js).
    StoryVoice.preload(this, this.shot.voices);
    const at = (file) => `${STORY_LEGEND_PATH}/${file}`;
    this.load.image('book-room', at('room.webp'));
    this.load.image('book-cover', at('book.png'));
    this.load.image('book-front', at('front.png'));
    this.load.image('book-gutter', at('gutter.png'));
    for (const { picture } of this.shot.book.pages) this.load.image(`book-${picture}`, at(`${picture}.webp`));
  }

  create() {
    const { width, height } = this.scale;
    const { paper, cover } = bookLayout();
    this.paper = paper;
    this.cover = cover;
    this.half = paper.width / 2;
    this.room = this.add.image(width / 2, height / 2, 'book-room').setDepth(DEPTH.room);
    this.roomScale = Math.max(width / this.room.width, height / this.room.height);
    for (const { picture } of this.shot.book.pages) this.addFrames(`book-${picture}`);
    this.addCoverFrames();
    // The two open pages lying flat, and over them the page turning: thin strips bent like paper
    // (storyBook.js curlAt), with its shadow on the pages under it.
    const key = `book-${this.shot.book.pages[0].picture}`;
    this.left = this.add.image(paper.x, paper.y, key, 'left').setOrigin(0);
    this.right = this.add.image(0, paper.y, key, 'right').setOrigin(0);
    this.shadow = this.add.graphics();
    this.strips = Array.from({ length: CURL_STRIPS }, () => this.add.image(0, 0, key, 'right').setOrigin(0, 0.5));
    // The front cover swinging over the spine: its outside, then its inside (the left half of the
    // open book's leather and paper) as it comes down on the left.
    this.coverStrips = Array.from({ length: COVER_STRIPS }, () => this.add.image(0, 0, 'book-front').setOrigin(0, 0.5));
    this.base = this.add.image(cover.x, cover.y, 'book-cover').setOrigin(0);
    this.gutter = this.add.image(paper.x, paper.y, 'book-gutter').setOrigin(0);
    this.book = this.add.container(0, 0, [
      this.base, this.left, this.right, this.gutter,
      this.shadow, ...this.strips, ...this.coverStrips,
    ]).setDepth(DEPTH.book);
    this.dialog = new StoryDialog(this, DEPTH.words);
    // Skip (a click or Escape) ends the shot, and tells the game, which may leave the whole story.
    new StorySkip(this, DEPTH.words + 1, () => this.skip());
    this.voice = new StoryVoice(this, this.shot.voices);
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

  /**
   * Cuts the cover's pictures into COVER_STRIPS strips for its swing: the front cover from the spine
   * out (`front-<i>`), and the open book's left half from its outer edge in (`inside-<i>`). The front
   * cover is half the book wide (tools/story-book-art.mjs).
   */
  addCoverFrames() {
    const front = this.textures.get('book-front');
    if (front.has('front-0')) return;
    const inside = this.textures.get('book-cover');
    const half = this.cover.width / 2;
    const w = half / COVER_STRIPS;
    for (let i = 0; i < COVER_STRIPS; i++) {
      front.add(`front-${i}`, 0, i * w, 0, w, this.cover.height);
      inside.add(`inside-${i}`, 0, i * w, 0, w, this.cover.height);
    }
  }

  update(_, delta) {
    if (!this.ready) return;
    if (this.settings.playing) {
      // The sounds whose time comes as it plays on (storySounds.js); starting over, from the start.
      let from = this.time0;
      this.time0 += (delta / 1000) * this.settings.speed;
      if (this.time0 > this.shot.seconds) {
        if (this.loop) {
          this.time0 = 0;
          from = -1;
        } else {
          this.time0 = this.shot.seconds;
          this.events.emit('story-shot-done', this.shotId);
        }
      }
      playCues(this.registry.get('audio'), this.shot.sounds, from, this.time0);
    }
    // The voice keeps in step with the time, and stops when it does (paused, or the slider moved).
    this.voice.update(this.time0, this.settings.playing, this.settings.speed);
    this.place();
  }

  /** Puts the book, its pages and the words where they are now. */
  place() {
    const t = this.time0;
    const { pages } = this.shot.book;
    const b = bookAt(this.shot.book, t);
    const where = bookPlace(this.scale, b.zoom);
    // Closed, only its right half is there: it moves left to stay in the middle until it opens.
    const shift = bookShift(b.cover) * this.cover.width * where.scale;
    this.book.setPosition(where.x - shift, where.y).setScale(where.scale).setAlpha(b.shown);
    // The room behind grows a little as the camera moves in, more slowly than the book: it is
    // further away.
    this.room.setAlpha(b.shown).setScale(this.roomScale * (1 + (b.zoom - BOOK_FAR) * ROOM_GROW));
    const key = (i) => `book-${pages[i].picture}`;
    // While a page turns, the next page lies under it on the right; the turning page's back is the
    // next page's left half, which comes to lie over the old one.
    this.left.setTexture(key(b.page), 'left').setAlpha(b.left);
    this.right.setTexture(key(b.turn === null ? b.page : b.next), 'right');
    // While the cover is closed or swinging, the book's left half isn't there yet: the cover's
    // inside comes down over it.
    const closed = b.cover !== null;
    if (closed) {
      this.base.setCrop(this.cover.width / 2, 0, this.cover.width / 2, this.cover.height);
      this.gutter.setCrop(this.half, 0, this.half, this.paper.height);
    } else {
      this.base.setCrop();
      this.gutter.setCrop();
    }
    this.left.setVisible(!closed);
    const g = this.shadow.clear();
    this.placeCover(closed ? curlAt(b.cover, COVER_STRIPS, 0) : [], g);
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

  /**
   * The front cover, a stiff board swinging over the spine (storyBook.js curlAt with no bend): its
   * outside while it faces up, its inside once it has passed upright, and its shadow on the page.
   */
  placeCover(strips, g) {
    const half = this.cover.width / 2;
    const middle = this.cover.y + this.cover.height / 2;
    this.coverStrips.forEach((image, i) => {
      const strip = strips[i];
      image.setVisible(!!strip);
      if (!strip) return;
      const shade = Math.round(255 * (1 - strip.shade));
      const x = Math.min(strip.x0, strip.x1) * half;
      const w = Math.abs(strip.x1 - strip.x0) * half;
      image.setTexture(strip.back ? 'book-cover' : 'book-front', strip.back ? `inside-${COVER_STRIPS - 1 - i}` : `front-${i}`)
        .setPosition(x, middle)
        .setDisplaySize(w + STRIP_OVERLAP, this.cover.height * strip.scale)
        .setTint(Phaser.Display.Color.GetColor(shade, shade, shade));
      if (strip.lift > 0 && !strip.back) {
        g.fillStyle(0x2a1a0a, SHADOW_ALPHA * Math.min(1, strip.lift * 4) * (1 - strip.lift * 0.5))
          .fillRect(x + strip.lift * SHADOW_REACH * half, this.paper.y, w + STRIP_OVERLAP, this.paper.height);
      }
    });
  }

  /** Skips to the shot's end (its Skip button): the game hears 'story-skip'. */
  skip() {
    this.time0 = this.shot.seconds;
    this.events.emit('story-skip', this.shotId);
  }

  /** The shot's time, in seconds, for the preview's slider. */
  get seconds() {
    return this.time0;
  }

  set seconds(t) {
    this.time0 = Math.min(this.shot.seconds, Math.max(0, t));
  }
}
