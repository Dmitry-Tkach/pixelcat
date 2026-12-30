// The game's icon for a phone's home screen (public/manifest.webmanifest, index.html): Pix running over the home screen's
// landscape, from the prepared home art (tools/adventure-paws-home-art.mjs). Everything that matters is inside the middle
// 80%, as phones cut the corners round. Run: node tools/adventure-app-icon.mjs
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const ART = 'public/assets/ui/adventure-home';
const OUT = 'public/assets/app';
const SIZE = 512;
const SIZES = [512, 192, 180];
const PIX = { w: 380, dy: 16 }; // his size (never bigger than drawn, 386), and how far under the middle
const VIEW = { left: 366, top: 0, size: 941 }; // the square of the landscape behind him

mkdirSync(OUT, { recursive: true });
const back = await sharp(`${ART}/landscape.webp`).extract({ left: VIEW.left, top: VIEW.top, width: VIEW.size, height: VIEW.size }).resize(SIZE, SIZE).toBuffer();
const pix = await sharp(`${ART}/cat.webp`).resize({ width: PIX.w }).png().toBuffer({ resolveWithObject: true });
// A soft light behind him, so he stands out from the hills.
const light = Buffer.from(`<svg width="${SIZE}" height="${SIZE}"><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><circle cx="256" cy="262" r="240" fill="url(#g)"/></svg>`);
const icon = await sharp(back).composite([
  { input: light },
  { input: pix.data, left: Math.round((SIZE - pix.info.width) / 2), top: Math.round((SIZE - pix.info.height) / 2) + PIX.dy },
]).removeAlpha().png().toBuffer();
for (const size of SIZES) await sharp(icon).resize(size, size).png({ palette: true, quality: 95 }).toFile(`${OUT}/icon-${size}.png`);
console.log(`The app's icon: ${OUT}/icon-${SIZES.join(', ')}.png`);
