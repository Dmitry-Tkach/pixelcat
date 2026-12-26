// Draws frames of a story shot as pictures, without a browser: the painting's layers and the cast
// where the camera puts them at each time, with the same camera code the game uses
// (systems/adventure/storyParallax.js). For checking a shot: that nothing tears, shows twice or
// leaves a hole as the camera moves, and that the characters stand where they should. The haze,
// chimney smoke, petals and birds are drawn too (systems/adventure/storyLife.js), plainly, to check
// where they are, and the dialog box with its words (storyWords.js; long lines aren't wrapped
// here). Things flying by magic are drawn, and a fade to or from black. Sparkles, glows, a flying
// thing's trail, the water's ripples, breathing and a runner's hop are left out.
//
// Run: node tools/story-frame.mjs <shot> [seconds ...]  (default: its start, middle and end)
// Writes images/story/opening/preview/<shot>-<seconds>.png for each, and with more than one,
// <shot>-sheet.png: all of them side by side, two to a row, at half size. A shot told from a book
// (the wizard's legend) is drawn as AdventureStoryBookScene draws it: the room, the book, its pages,
// a page turning and its cover opening or closing (systems/adventure/storyBook.js).
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import {
  STORY_CHARACTERS, STORY_PATH, STORY_SHOTS, STORY_SPEAKERS,
} from '../src/data/adventure/storyOpening.js';
import {
  BOX_ALPHA, BOX_BORDER, BOX_BORDER_WIDTH, BOX_FILL, BOX_INNER_ALPHA, BOX_INNER_INSET, BOX_RADIUS, FONT,
  LABEL_RADIUS, LABEL_TEXT, NARRATION, SPOKEN, lineAt, wordsLayout,
} from '../src/systems/adventure/storyWords.js';
import {
  cameraAt, castAt, entryAt, layerFor, nearnessAt, pathAt, placeAt,
} from '../src/systems/adventure/storyParallax.js';
import {
  COVER_STRIPS, CURL_STRIPS, bookAt, bookLayout, bookPlace, bookShift, curlAt,
} from '../src/systems/adventure/storyBook.js';
import { STORY_LEGEND_PATH } from '../src/data/adventure/storyLegend.js';
import { fadeAt, flightAt } from '../src/systems/adventure/storyFlight.js';
import { SPEECH, bubblePlace } from '../src/systems/adventure/speechBubble.js';
import { LETTER_WIDTH, bubbleLines, speakerOf } from '../src/systems/adventure/storySpeech.js';
import {
  DUST_COLOR, DUST_PUFFS, FALL_DROPS, FALL_MISTS, FALL_STREAK, FALL_STREAKS, SMOKE_COLOR, SMOKE_PUFFS,
  birdAt, dropAt, dustAt, hazeAt, mistAt, petalAt, puffAt, streakAt,
} from '../src/systems/adventure/storyLife.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const PREVIEW = join(ROOT, 'images/story/opening/preview');
// The game's screen, in pixels.
const VIEW = { width: 1280, height: 720 };
// The sheet's pictures: this many to a row, at this width.
const SHEET_COLUMNS = 2;
const SHEET_WIDTH = 640;

const [id, ...times] = process.argv.slice(2);
const shot = STORY_SHOTS[id];
if (!shot) throw new Error(`No shot named ${id} in data/adventure/storyOpening.js`);
const seconds = times.length ? times.map(Number) : [0, shot.seconds / 2, shot.seconds];
// A shot told from a book has no painting: its frames are drawn by bookFrame.
const dir = shot.book ? null : join(PUBLIC, STORY_PATH, 'opening', shot.painting);
const manifest = shot.book ? null : JSON.parse(readFileSync(join(dir, 'layers.json'), 'utf8'));

/** A picture the size of the screen, as SVG, holding `body`. */
const screenSvg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${VIEW.width}" height="${VIEW.height}">${body}</svg>`;
const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

/** The shot's haze, smoke, petals and birds at `t` seconds, as items drawn in their place in the order. */
function life(t, cam) {
  const { layers } = manifest;
  const items = [];
  const far = placeAt(layers[0].near, cam, manifest, VIEW);
  if (shot.haze) {
    const stops = Array.from({ length: 11 }, (_, i) => `<stop offset="${i / 10}" stop-color="${hex(shot.haze.color)}" `
      + `stop-opacity="${hazeAt(shot.haze, (i / 10) * manifest.height)}"/>`);
    items.push({
      order: 1,
      svg: screenSvg(`<defs><linearGradient id="h" x1="0" y1="0" x2="0" y2="1">${stops.join('')}</linearGradient></defs>`
        + `<rect x="${far.left}" y="${far.top}" width="${manifest.width * far.scale}" height="${manifest.height * far.scale}" fill="url(#h)"/>`),
    });
  }
  if (shot.smoke) {
    const on = layers.findIndex((l) => l.object === shot.smoke.on || l.prop === shot.smoke.on);
    const p = placeAt(layers[on].near, cam, manifest, VIEW);
    const puffs = shot.smoke.chimneys.flatMap((chimney) => Array.from({ length: SMOKE_PUFFS }, (_, k) => {
      const f = puffAt(chimney, k, t);
      return `<circle cx="${p.left + f.x * p.scale}" cy="${p.top + f.y * p.scale}" r="${(f.size * p.scale) / 2}" `
        + `fill="${hex(SMOKE_COLOR)}" fill-opacity="${f.alpha}" filter="url(#s)"/>`;
    }));
    items.push({ order: on * 2 + 1, svg: screenSvg(`<defs><filter id="s"><feGaussianBlur stdDeviation="4"/></filter></defs>${puffs.join('')}`) });
  }
  // Petals and birds from fixed seeds: where they are matters here, not which.
  const seeds = (count) => Array.from({ length: count }, (_, i) => ({
    x: (i * 0.61) % 1, y: (i * 0.37) % 1, phase: (i * 0.29) % 1, speed: (i * 0.53) % 1,
  }));
  if (shot.petals) {
    const p = placeAt(shot.petals.near, cam, manifest, VIEW);
    const petals = seeds(shot.petals.count).map((seed) => {
      const f = petalAt(shot.petals.area, seed, t);
      return `<ellipse cx="${p.left + f.x * p.scale}" cy="${p.top + f.y * p.scale}" rx="${4.5 * p.scale}" `
        + `ry="${2.7 * p.scale * Math.max(0.15, Math.abs(f.flutter))}" fill="${hex(shot.petals.color)}" fill-opacity="${f.alpha}"/>`;
    });
    items.push({ order: layerFor(layers, shot.petals.near) * 2 + 1, svg: screenSvg(petals.join('')) });
  }
  for (const castSpot of shot.cast) {
    if (!castSpot.dust || (castSpot.path && t < castSpot.path[0].t)) continue;
    const spot = castSpot.path ? { ...castSpot, ...pathAt(castSpot.path, t) } : castSpot;
    const near = nearnessAt(manifest.depth, spot.x, spot.y);
    const p = placeAt(near, cam, manifest, VIEW);
    const tall = spot.height ?? 100;
    const dust = Array.from({ length: DUST_PUFFS }, (_, k) => {
      const d = dustAt([spot.x, spot.y], k, t, tall, spot.flip ? 1 : -1);
      return `<ellipse cx="${p.left + d.x * p.scale}" cy="${p.top + d.y * p.scale}" rx="${(d.size * p.scale) / 2}" `
        + `ry="${(d.size * 0.35 * p.scale)}" fill="${hex(DUST_COLOR)}" fill-opacity="${d.alpha}" filter="url(#d)"/>`;
    });
    // Under the character: just before it in the drawing order.
    items.push({ order: layerFor(layers, near) * 2 + 0.5, svg: screenSvg(`<defs><filter id="d"><feGaussianBlur stdDeviation="3"/></filter></defs>${dust.join('')}`) });
  }
  for (const fall of shot.falls ?? []) {
    const near = nearnessAt(manifest.depth, (fall.left + fall.right) / 2, fall.foot);
    const p = placeAt(near, cam, manifest, VIEW);
    const X = (x) => p.left + x * p.scale;
    const Y = (y) => p.top + y * p.scale;
    const shapes = [
      ...Array.from({ length: FALL_MISTS }, (_, k) => mistAt(fall, k, t)).map((f) => `<ellipse cx="${X(f.x)}" cy="${Y(f.y)}" `
        + `rx="${(f.size * p.scale) / 2}" ry="${(f.size * 0.3 * p.scale)}" fill="#f4fbff" fill-opacity="${f.alpha}" filter="url(#m)"/>`),
      ...Array.from({ length: FALL_STREAKS }, (_, k) => streakAt(fall, k, t)).map((f) => `<rect x="${X(f.x) - p.scale}" `
        + `y="${Y(f.y - FALL_STREAK / 2)}" width="${2 * p.scale}" height="${FALL_STREAK * p.scale}" fill="#fff" fill-opacity="${f.alpha}"/>`),
      ...Array.from({ length: FALL_DROPS }, (_, k) => dropAt(fall, k, t)).map((f) => `<circle cx="${X(f.x)}" cy="${Y(f.y)}" `
        + `r="${1.5 * p.scale}" fill="#fff" fill-opacity="${f.alpha}"/>`),
    ];
    items.push({ order: layerFor(layers, near) * 2 + 1, svg: screenSvg(`<defs><filter id="m"><feGaussianBlur stdDeviation="3"/></filter></defs>${shapes.join('')}`) });
  }
  if (shot.birds) {
    const birds = seeds(shot.birds.count).map((seed) => {
      const b = birdAt(shot.birds.area, seed, t);
      const x = far.left + b.x * far.scale;
      const y = far.top + b.y * far.scale;
      const w = 8 * far.scale;
      const dip = 5 * far.scale * b.flap;
      return `<path d="M${x - w} ${y - dip / 2} L${x} ${y + dip / 2} L${x + w} ${y - dip / 2}" stroke="#3d4250" stroke-width="2" fill="none"/>`;
    });
    items.push({ order: 1, svg: screenSvg(birds.join('')) });
  }
  return items;
}

/** The dialog box with the shot's line at `t` seconds, as SVG over the whole screen ('' if none). */
function wordsSvg(t) {
  const line = lineAt(shot.words, t);
  if (!line.text) return '';
  const speaker = line.who ? STORY_SPEAKERS[line.who] : null;
  const { box, label, text } = wordsLayout(VIEW, speaker);
  const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const font = FONT.replace(/"/g, "'");
  const i = BOX_INNER_INSET;
  const look = speaker ? SPOKEN : NARRATION;
  let body = `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${BOX_RADIUS}" fill="${hex(BOX_FILL)}" `
    + `fill-opacity="${BOX_ALPHA}" stroke="${hex(BOX_BORDER)}" stroke-width="${BOX_BORDER_WIDTH}"/>`
    + `<rect x="${box.x + i}" y="${box.y + i}" width="${box.width - i * 2}" height="${box.height - i * 2}" rx="${BOX_RADIUS - i / 2}" `
    + `fill="none" stroke="${hex(BOX_BORDER)}" stroke-opacity="${BOX_INNER_ALPHA}"/>`
    + `<text x="${text.x}" y="${text.y}" text-anchor="middle" dominant-baseline="central" font-family="${font}" `
    + `font-size="${look.size}" font-weight="500" ${look.style.includes('italic') ? 'font-style="italic" ' : ''}fill="${look.color}">${esc(line.text)}</text>`;
  if (label) {
    body += `<rect x="${label.x}" y="${label.y}" width="${label.width}" height="${label.height}" rx="${LABEL_RADIUS}" `
      + `fill="${hex(speaker.color)}" stroke="${hex(BOX_BORDER)}" stroke-width="${BOX_BORDER_WIDTH}"/>`
      + `<text x="${label.x + label.width / 2}" y="${label.y + label.height / 2}" text-anchor="middle" dominant-baseline="central" `
      + `font-family="${font}" font-size="${LABEL_TEXT.size}" font-weight="700" fill="${LABEL_TEXT.color}" stroke="${LABEL_TEXT.stroke}" `
      + `stroke-width="${LABEL_TEXT.strokeWidth}" paint-order="stroke">${esc(speaker.name)}</text>`;
  }
  return screenSvg(body);
}

/**
 * A spoken line's speech bubble over its speaker's head (`head`: its top middle on the screen), as
 * SVG over the whole screen, in the game's look (AdventureSpeech.js drawSpeechBubble). The words'
 * size is a guess from their letters (storySpeech.js bubbleLines), as there's no browser to measure.
 */
function bubbleSvg(line, head) {
  const lines = bubbleLines(line.text);
  const { size } = SPEECH.font;
  const lineHeight = size * 1.2;
  const width = Math.max(...lines.map((l) => l.length)) * size * LETTER_WIDTH;
  const place = bubblePlace({ width, height: lines.length * lineHeight }, head, VIEW);
  const { tail, radius, outline, fill } = SPEECH;
  const colour = hex(STORY_SPEAKERS[line.who]?.color ?? 0x2b2440);
  const { baseX: bx, baseY: by, tipX, tipY, up } = place.tail;
  const half = tail.width / 2;
  const inward = up ? outline : -outline;
  const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const font = FONT.replace(/"/g, "'");
  const top = place.y + place.height / 2 - ((lines.length - 1) * lineHeight) / 2;
  const words = lines.map((l, i) => `<text x="${place.x + place.width / 2}" y="${top + i * lineHeight}" text-anchor="middle" dominant-baseline="central" `
    + `font-family="${font}" font-size="${size}" font-weight="${SPEECH.font.style}" fill="${SPEECH.font.color}">${esc(l)}</text>`).join('');
  return screenSvg(
    `<rect x="${place.x}" y="${place.y}" width="${place.width}" height="${place.height}" rx="${radius}" fill="none" stroke="${colour}" stroke-width="${outline * 2}"/>`
    + `<polygon points="${bx - half - outline},${by} ${bx + half + outline},${by} ${tipX},${tipY}" fill="${colour}"/>`
    + `<rect x="${place.x}" y="${place.y}" width="${place.width}" height="${place.height}" rx="${radius}" fill="${hex(fill)}"/>`
    + `<polygon points="${bx - half},${by + inward} ${bx + half},${by + inward} ${(tipX - bx) * 0.9 + bx},${(tipY - by) * 0.9 + by}" fill="${hex(fill)}"/>`
    + words,
  );
}

/** One frame at `t` seconds, as a PNG buffer. */
async function frame(t) {
  const cam = cameraAt(shot.camera, t);
  // Everything to draw, in the game's order: each layer (in the pose the shot gives it now), and
  // each character just in front of the layer under its feet.
  const items = manifest.layers.map((layer, i) => {
    const look = layer.poses ? { ...layer, ...layer.poses[entryAt(shot.poses, t)?.pose ?? layer.pose] } : layer;
    return { order: i * 2, near: layer.near, file: join(dir, look.file), box: look };
  });
  for (const spot of shot.cast) {
    if (spot.path && t < spot.path[0].t) continue; // a runner shows up at its first key
    const at = spot.path ? { ...spot, ...pathAt(spot.path, t) } : { ...spot };
    at.height = castAt(spot, t).height ?? at.height;
    const near = nearnessAt(manifest.depth, at.x, at.y);
    const character = STORY_CHARACTERS[castAt(spot, t).who];
    items.push({
      order: layerFor(manifest.layers, near) * 2 + 1, near, file: join(PUBLIC, character.frames[Math.floor(t * (character.fps ?? 0)) % character.frames.length]), at, character,
      who: castAt(spot, t).who,
    });
  }
  // Things flying by magic (the wizard's book), without their glow and trail.
  for (const fly of shot.flying ?? []) {
    const f = flightAt(fly.path, t, fly.away, fly.into);
    if (f.alpha <= 0) continue;
    const near = nearnessAt(manifest.depth, ...fly.ground);
    items.push({ order: layerFor(manifest.layers, near) * 2 + 1, near, file: join(PUBLIC, fly.picture), flight: f });
  }
  items.push(...life(t, cam));
  items.sort((a, b) => a.order - b.order);
  const heads = {}; // each speaker's head on the screen, as their pictures are placed

  const parts = [];
  for (const item of items) {
    if (item.svg) {
      parts.push({ input: Buffer.from(item.svg), left: 0, top: 0 });
      continue;
    }
    const place = placeAt(item.near, cam, manifest, VIEW);
    const meta = await sharp(item.file).metadata();
    let scale;
    let left;
    let top;
    if (item.flight) {
      // Its middle at its spot, as wide as its flight says, turned as it tips.
      const { flight } = item;
      const w0 = Math.max(1, Math.round(flight.width * place.scale));
      const turned = await sharp(await sharp(item.file).resize(w0).png().toBuffer())
        .rotate((flight.tip * 180) / Math.PI, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .ensureAlpha().composite([{ input: { create: { width: 1, height: 1, channels: 4, background: { r: 0, g: 0, b: 0, alpha: flight.alpha } } }, tile: true, blend: 'dest-in' }])
        .png().toBuffer();
      const tm = await sharp(turned).metadata();
      const x = Math.round(place.left + flight.x * place.scale - tm.width / 2);
      const y = Math.round(place.top + flight.y * place.scale - tm.height / 2);
      const cl = Math.max(0, -x);
      const ct = Math.max(0, -y);
      const cw = Math.min(tm.width - cl, VIEW.width - Math.max(0, x));
      const chh = Math.min(tm.height - ct, VIEW.height - Math.max(0, y));
      if (cw > 0 && chh > 0) {
        parts.push({ input: await sharp(turned).extract({ left: cl, top: ct, width: cw, height: chh }).png().toBuffer(), left: Math.max(0, x), top: Math.max(0, y) });
      }
      continue;
    }
    if (item.character) {
      const { at, character } = item;
      scale = place.scale * (at.height ? at.height / meta.height : character.scale);
      const middle = at.flip ? meta.width - character.middle : character.middle;
      left = place.left + at.x * place.scale - middle * scale;
      top = place.top + at.y * place.scale - character.feet * scale;
    } else {
      // A layer's picture may be sharper than the painting (a drawn character): its size there is
      // its box's width.
      scale = (place.scale * item.box.width) / meta.width;
      left = place.left + item.box.x * place.scale;
      top = place.top + item.box.y * place.scale;
    }
    const w = Math.round(meta.width * scale);
    const h = Math.round(meta.height * scale);
    const speaker = speakerOf(item.character ? item.who : item.box?.who);
    if (speaker && !heads[speaker]) heads[speaker] = { x: item.character ? place.left + item.at.x * place.scale : left + w / 2, y: top };
    let picture = sharp(item.file);
    if (item.at?.flip) picture = picture.flop();
    const resized = await picture.resize(w, h).png().toBuffer();
    // sharp needs whole offsets and pieces inside the canvas: clip what's off screen.
    const x = Math.round(left);
    const y = Math.round(top);
    const cropLeft = Math.max(0, -x);
    const cropTop = Math.max(0, -y);
    const cropWidth = Math.min(w - cropLeft, VIEW.width - Math.max(0, x));
    const cropHeight = Math.min(h - cropTop, VIEW.height - Math.max(0, y));
    if (cropWidth <= 0 || cropHeight <= 0) continue;
    const input = await sharp(resized)
      .extract({ left: cropLeft, top: cropTop, width: cropWidth, height: cropHeight }).png().toBuffer();
    parts.push({ input, left: Math.max(0, x), top: Math.max(0, y) });
  }
  // The words over everything: a spoken line in a bubble over its speaker, if they're in the shot;
  // narration, and a speaker who isn't, in the dialog box.
  const line = lineAt(shot.words, t);
  const words = line.who && heads[line.who] ? bubbleSvg(line, heads[line.who]) : wordsSvg(t);
  if (words) parts.push({ input: Buffer.from(words), left: 0, top: 0 });
  // Magenta under it all: any hole the layers leave shows at once. A shot fading to or from black
  // is darkened as it fades.
  const dark = fadeAt(shot.fade, shot.seconds, t);
  if (dark > 0) parts.push({ input: { create: { ...VIEW, channels: 4, background: { r: 0, g: 0, b: 0, alpha: dark } } }, left: 0, top: 0 });
  return sharp({ create: { ...VIEW, channels: 4, background: '#ff00ff' } }).composite(parts).png().toBuffer();
}

/** One frame of a shot told from a book, at `t` seconds, as a PNG buffer. */
async function bookFrame(t) {
  const legend = (file) => join(PUBLIC, STORY_LEGEND_PATH, file);
  const { paper, cover } = bookLayout();
  const half = paper.width / 2;
  const b = bookAt(shot.book, t);
  const pages = shot.book.pages;
  // A part of a page (its picture on its paper), `left` px from the page's left, `width` wide.
  const pagePart = (i, left, width) => sharp(legend(`${pages[i].picture}.webp`))
    .extract({ left: Math.round(left), top: 0, width: Math.max(1, Math.round(width)), height: paper.height }).toBuffer();
  // The book at zoom 1, its top left at the cover's corner.
  const at = (x, y) => ({ left: Math.round(x - cover.x), top: Math.round(y - cover.y) });
  const closed = b.cover !== null;
  // Closed or opening, only the book's right half is there, and the left page's picture fades in
  // as it opens (b.left).
  const leftPage = b.left > 0 && !closed
    ? [{ input: await sharp(await pagePart(b.page, 0, half)).ensureAlpha().composite([{
      input: { create: { width: Math.round(half), height: paper.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: b.left } } }, blend: 'dest-in',
    }]).png().toBuffer(), ...at(paper.x, paper.y) }]
    : [];
  const gutter = closed
    ? await sharp(legend('gutter.png')).extract({ left: Math.round(half), top: 0, width: Math.floor(half), height: paper.height }).toBuffer()
    : legend('gutter.png');
  const parts = [
    ...leftPage,
    { input: await pagePart(b.turn === null ? b.page : b.next, half, half), ...at(0, paper.y) },
    { input: gutter, ...at(closed ? 0 : paper.x, paper.y) },
  ];
  if (closed) {
    // The front cover, a stiff board swinging over the spine: its outside, then its inside.
    const ch = cover.width / 2;
    const sw = ch / COVER_STRIPS;
    for (const [i, strip] of curlAt(b.cover, COVER_STRIPS, 0).entries()) {
      const x = Math.floor(Math.min(strip.x0, strip.x1) * ch);
      const w = Math.max(1, Math.ceil(Math.max(strip.x0, strip.x1) * ch) - x + 1);
      const h = Math.round(cover.height * strip.scale);
      const piece = await sharp(await sharp(legend(strip.back ? 'book.png' : 'front.png'))
        .extract({ left: Math.floor((strip.back ? COVER_STRIPS - 1 - i : i) * sw), top: 0, width: Math.floor(sw), height: cover.height }).toBuffer())
        .resize(w, h, { fit: 'fill' }).modulate({ brightness: 1 - strip.shade }).toBuffer();
      parts.push({ input: piece, ...at(x, cover.y + cover.height / 2 - h / 2) });
    }
  }
  if (b.turn !== null) {
    // The turning page, strip by strip, as the scene draws it (storyBook.js curlAt); its shadow too.
    const strips = curlAt(b.turn);
    const sw = half / CURL_STRIPS;
    for (const strip of strips) {
      if (strip.lift <= 0) continue;
      const x = Math.min(strip.x0, strip.x1) * half + strip.lift * 0.25 * half;
      const w = Math.max(1, Math.round(Math.abs(strip.x1 - strip.x0) * half + 1));
      const alpha = 0.28 * Math.min(1, strip.lift * 4) * (1 - strip.lift * 0.5);
      parts.push({ input: { create: { width: w, height: paper.height, channels: 4, background: { r: 42, g: 26, b: 10, alpha } } }, ...at(x, paper.y) });
    }
    for (const [i, strip] of strips.entries()) {
      // Whole pixels, each strip reaching a pixel over the next, so no line shows between them.
      const x = Math.floor(Math.min(strip.x0, strip.x1) * half);
      const w = Math.max(1, Math.ceil(Math.max(strip.x0, strip.x1) * half) - x + 1);
      const h = Math.round(paper.height * strip.scale);
      const from = strip.back ? (CURL_STRIPS - 1 - i) * sw : half + i * sw;
      const piece = await sharp(await pagePart(strip.back ? b.next : b.page, from, sw))
        .resize(w, h, { fit: 'fill' }).modulate({ brightness: 1 - strip.shade }).toBuffer();
      parts.push({ input: piece, ...at(x, -h / 2) });
    }
  }
  // Pieces lifted toward the viewer may reach past the cover: draw on a canvas with room round it.
  const pad = 130;
  const canvas = await sharp({ create: { width: cover.width + pad * 2, height: cover.height + pad * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: closed ? await sharp(legend('book.png')).extract({ left: cover.width / 2, top: 0, width: cover.width / 2, height: cover.height }).toBuffer() : legend('book.png'), left: pad + (closed ? cover.width / 2 : 0), top: pad },
      ...parts.map((p) => ({ ...p, left: p.left + pad, top: p.top + pad }))]).png().toBuffer();
  const where = bookPlace(VIEW, b.zoom);
  where.x -= bookShift(b.cover) * cover.width * where.scale;
  const w = Math.round((cover.width + pad * 2) * where.scale);
  const h = Math.round((cover.height + pad * 2) * where.scale);
  const scaled = await sharp(canvas).resize(w, h).toBuffer();
  const room = await sharp(legend('room.webp')).resize(VIEW.width, VIEW.height).toBuffer();
  const left = Math.round(where.x + (cover.x - pad) * where.scale);
  const top = Math.round(where.y + (cover.y - pad) * where.scale);
  // Clip to the screen (sharp wants every piece inside the canvas).
  const cut = { left: Math.max(0, -left), top: Math.max(0, -top) };
  const piece = await sharp(scaled).extract({
    left: cut.left, top: cut.top,
    width: Math.min(w - cut.left, VIEW.width - Math.max(0, left)), height: Math.min(h - cut.top, VIEW.height - Math.max(0, top)),
  }).toBuffer();
  const framed = await sharp(room).composite([{ input: piece, left: Math.max(0, left), top: Math.max(0, top) }])
    .modulate({ brightness: Math.max(0.001, b.shown) }).png().toBuffer();
  const words = wordsSvg(t);
  return words ? sharp(framed).composite([{ input: Buffer.from(words), left: 0, top: 0 }]).png().toBuffer() : framed;
}

mkdirSync(PREVIEW, { recursive: true });
const frames = [];
for (const t of seconds) {
  const png = await (shot.book ? bookFrame(t) : frame(t));
  const file = join(PREVIEW, `${id}-${t}.png`);
  await sharp(png).toFile(file);
  frames.push(png);
  console.log(file);
}
if (frames.length > 1) {
  const cellHeight = Math.round((SHEET_WIDTH * VIEW.height) / VIEW.width);
  const rows = Math.ceil(frames.length / SHEET_COLUMNS);
  const parts = await Promise.all(frames.map(async (png, i) => ({
    input: await sharp(png).resize(SHEET_WIDTH).toBuffer(),
    left: (i % SHEET_COLUMNS) * SHEET_WIDTH,
    top: Math.floor(i / SHEET_COLUMNS) * cellHeight,
  })));
  const file = join(PREVIEW, `${id}-sheet.png`);
  await sharp({ create: { width: SHEET_WIDTH * SHEET_COLUMNS, height: cellHeight * rows, channels: 3, background: '#000' } })
    .composite(parts).png().toFile(file);
  console.log(file);
}
