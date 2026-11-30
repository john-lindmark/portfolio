// Makes the web sizes of any new gallery photo.
//
// Drop full-size photos into a section folder, e.g. public/images/wood/Nº12/,
// and this writes each one's two published sizes beside it, the long edge
// scaled down to 1280px and 2560px (never up), then removes the original:
//   DSC7001.jpg -> DSC7001-1280.jpg, DSC7001-2560.jpg
//
// It runs before every `npm run dev` and `npm run build`, so new folders just
// work; run it by hand with `npm run photos`.

import { readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const PAGES = ['wood', 'photo'];
const SIZES = [1280, 2560];
const ROOT = path.join(process.cwd(), 'public', 'images');
const DONE = /-(1280|2560)\.jpe?g$/i;
const PHOTO = /\.(jpe?g|png|tiff?|webp)$/i;

let made = 0;
for (const page of PAGES) {
  for (const folder of readdirSync(path.join(ROOT, page), { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    const dir = path.join(ROOT, page, folder.name);
    for (const file of readdirSync(dir)) {
      if (!PHOTO.test(file) || DONE.test(file)) continue;
      const original = path.join(dir, file);
      const name = file.replace(PHOTO, '');
      for (const size of SIZES) {
        await sharp(original)
          .rotate() // upright, from the camera's orientation tag
          .resize(size, size, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85, progressive: true, mozjpeg: true })
          .toFile(path.join(dir, `${name}-${size}.jpg`));
      }
      rmSync(original);
      made++;
      console.log(`photos: ${page}/${folder.name}/${name}`);
    }
  }
}
if (made) console.log(`photos: made web sizes for ${made} photo${made === 1 ? '' : 's'}`);
