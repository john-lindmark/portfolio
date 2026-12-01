import 'server-only';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// The galleries are built from the folders under public/images/<page>/, read
// when the site is built. Each sub-folder is one section of the page:
//
//   public/images/wood/Nº12/IMG_1915-1280.jpg   -> the section "Nº12"
//   public/images/wood/Nº12/IMG_1915-2560.jpg
//   public/images/photo/Paris/IMG_0846-1280.jpg -> the section "Paris"
//
// Every photo is published in two sizes, its long edge scaled down to 1280px
// and 2560px (never up): <name>-1280.jpg and <name>-2560.jpg. Photos in a
// section run in file-name order, unless an entry in NOTES below says
// otherwise (it can also lay a section's photos out one to a row, full width). A section is titled with its folder's name; numbered folders
// run highest first.
//
// To add a piece, add a folder; to add a photo, drop its two sizes into one.

export type Source = { url: string; width: number; height: number };
export type Photo = { name: string; width: number; height: number; sources: Source[] };
export type Section = {
  id: string;
  title: string;
  /** Under the photo in the single-photo view; the title if there's none. */
  caption?: string;
  /** One photo to a row, full width and uncropped, instead of the grid. */
  wide?: boolean;
  photos: Photo[];
};

type Note = { title?: string; caption?: string; order?: string[]; wide?: boolean };

/** Optional extras for a section, by "<page>/<folder>". */
const NOTES: Record<string, Note> = {
  'photo/Paris': {
    caption: 'Paris • Canon A1 • Canon 35mm f2.8 TS S.S.C. • Raw scans',
    order: [
      'IMG_0846', 'IMG_0571', 'IMG_0825', 'IMG_0862', 'IMG_0923', 'IMG_1092', 'IMG_1239',
      'IMG_1242', 'IMG_1206', 'IMG_1277', 'IMG_1298', 'IMG_1314', 'IMG_1511',
    ],
  },
  'photo/Wilderness': {
    wide: true,
    order: ['mt-hood-pano-01_4096'],
  },
};

/** Names compared loosely: "Mt Hood", "mt_hood" and "mt-hood" are the same. */
const loose = (name: string) => name.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** The note for a folder, whatever the case of its name. */
function noteFor(page: string, folder: string): Note {
  const key = loose(`${page}/${folder}`);
  return Object.entries(NOTES).find(([k]) => loose(k) === key)?.[1] ?? {};
}

const ROOT = path.join(process.cwd(), 'public', 'images');
const FILE = /^(.+)-(1280|2560)\.jpe?g$/i;

/** A JPEG's pixel size, read from its frame header. */
function jpegSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = b[i + 1];
    // Start-of-frame markers, other than DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`Couldn't read the size of ${file}`);
}

const number = (folder: string) => {
  const m = folder.match(/\d+/);
  return m ? Number(m[0]) : null;
};

/** The folder's own name ("Nº12", "Paris"); a bare number reads as "Nº<n>". */
function titleFor(folder: string) {
  const name = folder.normalize('NFC').replace(/[-_]+/g, ' ').trim();
  if (/^\d+$/.test(name)) return `Nº${name}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function loadSection(page: string, folder: string): Section {
  const dir = path.join(ROOT, page, folder);
  const byName = new Map<string, Source[]>();
  for (const file of readdirSync(dir)) {
    const m = file.match(FILE);
    if (!m) continue;
    const size = jpegSize(path.join(dir, file));
    const url = `/images/${encodeURIComponent(page)}/${encodeURIComponent(folder)}/${encodeURIComponent(file)}`;
    byName.set(m[1], [...(byName.get(m[1]) ?? []), { url, ...size }]);
  }

  const note = noteFor(page, folder);
  const order = note.order?.map(loose);
  const rank = (name: string) => {
    const at = order?.indexOf(loose(name)) ?? -1;
    return at === -1 ? Infinity : at;
  };
  const names = [...byName.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }));

  return {
    id: folder,
    title: note.title ?? titleFor(folder),
    caption: note.caption,
    wide: note.wide,
    photos: names.map((name) => {
      const sources = byName.get(name)!.sort((a, b) => a.width - b.width);
      const largest = sources[sources.length - 1];
      return { name, width: largest.width, height: largest.height, sources };
    }),
  };
}

/** Every section of a gallery page, in the order they appear. */
export function loadGallery(page: string): Section[] {
  const folders = readdirSync(path.join(ROOT, page), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);

  // Numbered folders highest first; any others after them, A to Z.
  folders.sort((a, b) => {
    const na = number(a);
    const nb = number(b);
    if (na !== null && nb !== null) return nb - na;
    if (na !== null) return -1;
    if (nb !== null) return 1;
    return a.localeCompare(b);
  });

  return folders.map((folder) => loadSection(page, folder)).filter((section) => section.photos.length > 0);
}
