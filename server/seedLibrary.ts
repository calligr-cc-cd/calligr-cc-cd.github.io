import fs from 'fs';
import path from 'path';
import {
  LIBRARY_DB_PATH,
  PAID_FILES_DIR,
  PUBLIC_FILES_DIR,
  createLiterarySamplePdf,
  encryptBufferWithKey,
  ensureVaultDirectories,
  hashUnlockKey,
  sealKeyForVault,
} from './fileVault.ts';
import type { BookRecord, LibraryDatabase } from './types.ts';

export function readLibraryDb(): LibraryDatabase {
  ensureVaultDirectories();
  if (!fs.existsSync(LIBRARY_DB_PATH)) {
    return { books: [], purchases: [] };
  }
  try {
    const raw = fs.readFileSync(LIBRARY_DB_PATH, 'utf8');
    return JSON.parse(raw) as LibraryDatabase;
  } catch {
    return { books: [], purchases: [] };
  }
}

export function writeLibraryDb(db: LibraryDatabase): void {
  ensureVaultDirectories();
  fs.writeFileSync(LIBRARY_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

export async function seedInitialLibraryIfEmpty(): Promise<void> {
  ensureVaultDirectories();
  const existing = readLibraryDb();
  if (existing.books.length > 0) return;

  const books: BookRecord[] = [];

  // 1. Public PDF: The Glass Meridian
  const glassPdf = await createLiterarySamplePdf({
    title: 'The Glass Meridian',
    authorName: 'Clara Vance',
    category: 'Fiction & Novels',
    chapters: [
      {
        heading: 'Chapter I — The Limestone Courtyard',
        body: 'Morning light arrived in long geometric blades across the travertine colonnade before the bells of the harbor rang seven. Mara set her satchel on the third step, watching dust motes turn slowly inside each pale arch. She had crossed three borders with nothing more than two notebooks of surveyor measurements and an undated letter from an architect who claimed the city had been built half a degree west of its true meridian.',
      },
      {
        heading: 'Chapter II — Measurements at Noon',
        body: 'By midday the shadows retreated into narrow seams along the marble floor. Every column in the eastern gallery bore a faint chisel mark at eye level, scarcely deeper than a fingernail, aligned so precisely that a taut linen cord stretched from the fountain to the archive doorway touched every single notch without bending.',
      },
      {
        heading: 'Chapter III — The Unbound Folio',
        body: 'In the basement vault beneath the reading room, the archivist produced a sheaf of cotton paper tied with faded violet ribbon. On the flyleaf was drawn the exact curve of the breakwater as it had stood two centuries prior, annotated in calm, unmistakable ink.',
      },
    ],
  });
  const glassFilename = 'the-glass-meridian.pdf';
  fs.writeFileSync(path.join(PUBLIC_FILES_DIR, glassFilename), glassPdf);
  books.push({
    id: 'bk-glass-meridian',
    slug: 'the-glass-meridian',
    title: 'The Glass Meridian',
    authorName: 'Clara Vance',
    authorId: 'author-clara-vance',
    category: 'Fiction & Novels',
    visibility: 'public',
    price: 0,
    format: 'PDF',
    originalFilename: glassFilename,
    storedFilename: glassFilename,
    coverUrl: '',
    presetCoverKey: 'glass_meridian',
    pages: 4,
    fileSizeBytes: glassPdf.byteLength,
    summary:
      'An architectural literary novel tracing a surveyor’s search for a mismeasured coastal city hidden in plain sight.',
    excerpt:
      'Morning light arrived in long geometric blades across the travertine colonnade before the bells of the harbor rang seven. Mara set her satchel on the third step, watching dust motes turn slowly inside each pale arch.',
    ratingAvg: 4.9,
    ratingCount: 38,
    downloads: 1240,
    createdAt: '2026-10-14T09:30:00.000Z',
    reviews: [
      {
        id: 'rev-1',
        reviewerName: 'Nadia Patel',
        rating: 5,
        comment: 'Luminous prose and unforgettable architectural imagery.',
        createdAt: '2026-10-20T14:15:00.000Z',
      },
    ],
  });

  // 2. Public TXT: Letters Under the Olive Tree
  const oliveText = `LETTERS UNDER THE OLIVE TREE
By Julian Thorne

I. On Slow Correspondence

When ink touches textured rag paper, thought slows to the pace of the hand. A letter written beneath summer olive branches carries the hush of dry grass, distant cicadas, and unhurried attention.

II. The Pressed Iris

Enclosed in the fourth envelope was a pressed purple iris collected from the upper terrace after rain. Even dried, its petals kept the deep violet edge of dusk. Remember, the note read, that permanence belongs less to stone than to what is carefully witnessed.

III. Evening Return

We walked down the limestone lane as lanterns flickered along the orchard wall. Every story worth keeping begins as a quiet observation someone refused to let vanish.`;
  const oliveBuf = Buffer.from(oliveText, 'utf8');
  const oliveFilename = 'letters-under-the-olive-tree.txt';
  fs.writeFileSync(path.join(PUBLIC_FILES_DIR, oliveFilename), oliveBuf);
  books.push({
    id: 'bk-olive-letters',
    slug: 'letters-under-the-olive-tree',
    title: 'Letters Under the Olive Tree',
    authorName: 'Julian Thorne',
    authorId: 'author-julian-thorne',
    category: 'Poetry & Essays',
    visibility: 'public',
    price: 0,
    format: 'TXT',
    originalFilename: oliveFilename,
    storedFilename: oliveFilename,
    coverUrl: '',
    presetCoverKey: 'botanical_letters',
    pages: 12,
    fileSizeBytes: oliveBuf.byteLength,
    summary:
      'A meditative collection of epistolary essays and pastoral reflections written across Mediterranean seasons.',
    excerpt:
      'When ink touches textured rag paper, thought slows to the pace of the hand. A letter written beneath summer olive branches carries the hush of dry grass and unhurried attention.',
    ratingAvg: 4.8,
    ratingCount: 24,
    downloads: 890,
    createdAt: '2026-10-28T11:00:00.000Z',
    reviews: [
      {
        id: 'rev-2',
        reviewerName: 'Daniel Kim',
        rating: 5,
        comment: 'Quiet, restorative reading for late evenings.',
        createdAt: '2026-11-02T19:40:00.000Z',
      },
    ],
  });

  // 3. Public MD: Notes on Quiet Craft
  const craftMd = `# Notes on Quiet Craft
*By Elena Rostova*

## 1. The Discipline of the Blank Sheet

Every durable manuscript begins with deliberate restraint. Before setting a single chapter in motion, an author must decide what the reader does *not* need explained.

## 2. Rhythm in Long-Form Prose

Short sentences anchor moments of revelation. Longer, measured clauses carry the reader across distance, memory, and weather.

## 3. Preparing Manuscripts for Independent Readers

When publishing independently on Calligr, treat typography, page pacing, and cover composition as extensions of the narrative voice itself.`;
  const craftBuf = Buffer.from(craftMd, 'utf8');
  const craftFilename = 'notes-on-quiet-craft.md';
  fs.writeFileSync(path.join(PUBLIC_FILES_DIR, craftFilename), craftBuf);
  books.push({
    id: 'bk-quiet-craft',
    slug: 'notes-on-quiet-craft',
    title: 'Notes on Quiet Craft',
    authorName: 'Elena Rostova',
    authorId: 'author-elena-rostova',
    category: 'Academic & Research',
    visibility: 'public',
    price: 0,
    format: 'MD',
    originalFilename: craftFilename,
    storedFilename: craftFilename,
    coverUrl: '',
    presetCoverKey: 'calligr_desk',
    pages: 18,
    fileSizeBytes: craftBuf.byteLength,
    summary:
      'A practical writer’s handbook on narrative pacing, structural revision, and independent digital publishing.',
    excerpt:
      'Every durable manuscript begins with deliberate restraint. Before setting a single chapter in motion, an author must decide what the reader does not need explained.',
    ratingAvg: 4.7,
    ratingCount: 19,
    downloads: 645,
    createdAt: '2026-11-05T15:20:00.000Z',
    reviews: [],
  });

  // 4. Paid PDF (Locked in /files/paid): The Midnight Scriptorium
  const scriptoriumPdf = await createLiterarySamplePdf({
    title: 'The Midnight Scriptorium',
    authorName: 'Clara Vance',
    category: 'Mystery & Thriller',
    chapters: [
      {
        heading: 'Prologue — The Observatory Bell',
        body: 'No boat crossed the fjord after dusk unless summoned by the lantern in the upper dome. Inside the stone library, three translation desks remained lit until two in the morning while rain drummed steadily against the leaded glass.',
      },
      {
        heading: 'Chapter I — Missing Marginalia',
        body: 'When Henrik unlocked the east cabinet, he saw immediately that the third codex had been returned out of order—and someone had traced an unfamiliar cipher along the margin of folio forty-two in fresh violet ink.',
      },
    ],
  });
  const key1 = 'CLG-74M9-K2P8-V3X5-W9Q2';
  const lockedScriptorium = encryptBufferWithKey(scriptoriumPdf, key1);
  const scriptoriumFile = 'the-midnight-scriptorium.pdf.locked';
  fs.writeFileSync(path.join(PAID_FILES_DIR, scriptoriumFile), lockedScriptorium);
  books.push({
    id: 'bk-midnight-scriptorium',
    slug: 'the-midnight-scriptorium',
    title: 'The Midnight Scriptorium',
    authorName: 'Clara Vance',
    authorId: 'author-clara-vance',
    category: 'Mystery & Thriller',
    visibility: 'paid',
    price: 12.0,
    format: 'PDF',
    originalFilename: 'the-midnight-scriptorium.pdf',
    storedFilename: scriptoriumFile,
    coverUrl: '',
    presetCoverKey: 'midnight_scriptorium',
    pages: 214,
    fileSizeBytes: scriptoriumPdf.byteLength,
    summary:
      'In a cliffside observatory archive, a manuscript restorer discovers a cipher written in fresh ink inside a three-hundred-year-old codex.',
    excerpt:
      'No boat crossed the fjord after dusk unless summoned by the lantern in the upper dome. Inside the stone library, three translation desks remained lit until two in the morning.',
    ratingAvg: 4.9,
    ratingCount: 52,
    downloads: 780,
    createdAt: '2026-11-10T08:45:00.000Z',
    keyHash: hashUnlockKey(key1),
    vaultKeyEncrypted: sealKeyForVault(key1),
    reviews: [
      {
        id: 'rev-3',
        reviewerName: 'Hannah Brooks',
        rating: 5,
        comment: 'Atmospheric mystery that kept me turning pages past midnight.',
        createdAt: '2026-11-14T22:10:00.000Z',
      },
    ],
  });

  // 5. Paid PDF (Locked in /files/paid): Northern Cartography
  const cartographyPdf = await createLiterarySamplePdf({
    title: 'Northern Cartography: An Atlas of Forgotten Coasts',
    authorName: 'Marcus Hale',
    category: 'History & Biography',
    chapters: [
      {
        heading: 'Part I — Brass Astrolabes & Winter Soundings',
        body: 'Before satellite altimetry smoothed every shoreline into uniform lines, northern hydrographers charted tides by hand from wooden decks pitched by winter swells. Their copperplate maps recorded shoals, lighthouses, and vanished fishing coves with extraordinary devotion.',
      },
      {
        heading: 'Part II — The Amethyst Meridians',
        body: 'In archival collections from Bergen to Reykjavik, surviving proof sheets reveal hand-drawn correction arcs traced in delicate violet wash where captains disputed old compass bearings.',
      },
    ],
  });
  const key2 = 'CLG-92R4-N6T7-B8M2-J5C4';
  const lockedCartography = encryptBufferWithKey(cartographyPdf, key2);
  const cartographyFile = 'northern-cartography.pdf.locked';
  fs.writeFileSync(path.join(PAID_FILES_DIR, cartographyFile), lockedCartography);
  books.push({
    id: 'bk-northern-cartography',
    slug: 'northern-cartography',
    title: 'Northern Cartography: An Atlas of Forgotten Coasts',
    authorName: 'Marcus Hale',
    authorId: 'author-marcus-hale',
    category: 'History & Biography',
    visibility: 'paid',
    price: 18.5,
    format: 'PDF',
    originalFilename: 'northern-cartography.pdf',
    storedFilename: cartographyFile,
    coverUrl: '',
    presetCoverKey: 'northern_cartography',
    pages: 320,
    fileSizeBytes: cartographyPdf.byteLength,
    summary:
      'An illustrated historical monograph exploring nineteenth-century maritime surveying, brass instruments, and vanished coastal charts.',
    excerpt:
      'Before satellite altimetry smoothed every shoreline into uniform lines, northern hydrographers charted tides by hand from wooden decks pitched by winter swells.',
    ratingAvg: 4.9,
    ratingCount: 41,
    downloads: 512,
    createdAt: '2026-11-16T14:00:00.000Z',
    keyHash: hashUnlockKey(key2),
    vaultKeyEncrypted: sealKeyForVault(key2),
    reviews: [],
  });

  // 6. Paid TXT (Locked in /files/paid): The Paper Observatory
  const observatoryText = `THE PAPER OBSERVATORY
By Soren Lindqvist

Chapter 1: Orbits Drawn by Hand

Every autumn, the astronomers in the southern wing replaced their brass lenses with sheets of heavy linen paper ruled in silverpoint. They believed that a star charted by memory revealed distances no glass optic could measure.

Chapter 2: The Locked Folio

When Linnea arrived as apprentice draughtswoman, she was handed a heavy ledger sealed with a five-part cipher key. Only those who swore to preserve its diagrams without copying them for rival academies were given the unlocking code.`;
  const obsBuf = Buffer.from(observatoryText, 'utf8');
  const key3 = 'CLG-45H6-Y8L3-P2D9-Z7V6';
  const lockedObs = encryptBufferWithKey(obsBuf, key3);
  const obsFile = 'the-paper-observatory.txt.locked';
  fs.writeFileSync(path.join(PAID_FILES_DIR, obsFile), lockedObs);
  books.push({
    id: 'bk-paper-observatory',
    slug: 'the-paper-observatory',
    title: 'The Paper Observatory',
    authorName: 'Soren Lindqvist',
    authorId: 'author-soren-lindqvist',
    category: 'Fantasy & Sci-Fi',
    visibility: 'paid',
    price: 9.5,
    format: 'TXT',
    originalFilename: 'the-paper-observatory.txt',
    storedFilename: obsFile,
    coverUrl: '',
    presetCoverKey: 'northern_cartography',
    pages: 164,
    fileSizeBytes: obsBuf.byteLength,
    summary:
      'A speculative novella set in a clockwork sky-charting guild where celestial maps alter the tides below.',
    excerpt:
      'Every autumn, the astronomers in the southern wing replaced their brass lenses with sheets of heavy linen paper ruled in silverpoint.',
    ratingAvg: 4.6,
    ratingCount: 27,
    downloads: 430,
    createdAt: '2026-11-20T10:15:00.000Z',
    keyHash: hashUnlockKey(key3),
    vaultKeyEncrypted: sealKeyForVault(key3),
    reviews: [],
  });

  writeLibraryDb({ books, purchases: [] });
}
