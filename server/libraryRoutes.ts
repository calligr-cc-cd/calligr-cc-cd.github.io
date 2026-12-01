import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import type { Express, Request, Response } from 'express';
import { getAuthenticatedUser } from './authRoutes.ts';
import {
  COVERS_DIR,
  PAID_FILES_DIR,
  PUBLIC_FILES_DIR,
  createUnlockKeyPdf,
  decryptBufferWithKey,
  detectDocumentFormat,
  encryptBufferWithKey,
  generateUnlockKey,
  getMimeTypeForFormat,
  hashUnlockKey,
  inspectDocumentContent,
  sealKeyForVault,
  unsealKeyFromVault,
  verifyUnlockKey,
} from './fileVault.ts';
import { resolveAuthorUsername } from './profileRoutes.ts';
import { readLibraryDb, writeLibraryDb } from './seedLibrary.ts';
import type { BookRecord, BookVisibility } from './types.ts';

const UNLOCK_COOKIE_NAME = 'calligr_unlocks';
const UNLOCK_SECRET =
  process.env.SESSION_SECRET || 'calligr-dev-session-secret-change-in-production';

const CATEGORY_CATALOG = [
  {
    name: 'Fiction & Novels',
    description: 'Contemporary literary fiction, character studies, and long-form novels.',
  },
  {
    name: 'Mystery & Thriller',
    description: 'Atmospheric whodunits, archival mysteries, and suspense narratives.',
  },
  {
    name: 'Fantasy & Sci-Fi',
    description: 'Speculative worldbuilding, celestial tales, and mythic fiction.',
  },
  {
    name: 'Poetry & Essays',
    description: 'Lyrical verse, epistolary correspondence, and contemplative essays.',
  },
  {
    name: 'History & Biography',
    description: 'Historical monographs, maritime studies, memoirs, and biographies.',
  },
  {
    name: 'Academic & Research',
    description: 'Craft handbooks, technical papers, criticism, and field studies.',
  },
  {
    name: 'Short Stories',
    description: 'Standalone short fiction, anthologies, and serialized chapters.',
  },
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 35 * 1024 * 1024, // 35MB max
  },
});

function getSignedUnlockMap(req: Request): Record<string, string> {
  const raw = req.cookies?.[UNLOCK_COOKIE_NAME] as string | undefined;
  if (!raw || !raw.includes('.')) return {};
  const [encoded, sig] = raw.split('.');
  const expected = crypto.createHmac('sha256', UNLOCK_SECRET).update(encoded).digest('base64url');
  if (sig !== expected) return {};
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

function saveUnlockInCookie(res: Response, req: Request, bookId: string, rawKey: string): void {
  const current = getSignedUnlockMap(req);
  current[bookId] = rawKey;
  const encoded = Buffer.from(JSON.stringify(current), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', UNLOCK_SECRET).update(encoded).digest('base64url');
  res.cookie(UNLOCK_COOKIE_NAME, `${encoded}.${sig}`, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);
}

function toPublicBookDto(book: BookRecord, unlockedIds: Set<string>, currentUserId?: string) {
  const isOwner = Boolean(currentUserId && book.authorId === currentUserId);
  const isUnlocked =
    book.visibility === 'public' || isOwner || unlockedIds.has(book.id);

  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    authorName: book.authorName,
    authorId: book.authorId,
    authorUsername: resolveAuthorUsername(book.authorId, book.authorName),
    category: book.category,
    visibility: book.visibility,
    price: book.price,
    format: book.format,
    originalFilename: book.originalFilename,
    coverUrl: book.coverUrl,
    presetCoverKey: book.presetCoverKey,
    pages: book.pages,
    fileSizeBytes: book.fileSizeBytes,
    summary: book.summary,
    excerpt: book.excerpt,
    ratingAvg: book.ratingAvg,
    ratingCount: book.ratingCount,
    downloads: book.downloads,
    createdAt: book.createdAt,
    reviews: book.reviews,
    isUnlocked,
    isOwner,
    storageLocation: book.visibility === 'public' ? '/files/public' : '/files/paid',
  };
}

function resolveUnlockedKeyForBook(
  req: Request,
  book: BookRecord,
  explicitKey?: string
): string | null {
  if (book.visibility === 'public') return null;
  if (explicitKey && verifyUnlockKey(explicitKey, book.keyHash)) {
    return explicitKey;
  }
  const cookieUnlocks = getSignedUnlockMap(req);
  if (cookieUnlocks[book.id] && verifyUnlockKey(cookieUnlocks[book.id], book.keyHash)) {
    return cookieUnlocks[book.id];
  }
  const user = getAuthenticatedUser(req);
  if (user) {
    const db = readLibraryDb();
    const isOwner = book.authorId === user.id;
    const hasPurchased = db.purchases.some(
      (p) => p.bookId === book.id && p.userId === user.id
    );
    if ((isOwner || hasPurchased) && book.vaultKeyEncrypted) {
      return unsealKeyFromVault(book.vaultKeyEncrypted);
    }
  }
  return null;
}

function readDecryptedOrPublicBuffer(book: BookRecord, unlockKey: string | null): Buffer {
  if (book.visibility === 'public') {
    const fullPath = path.join(PUBLIC_FILES_DIR, book.storedFilename);
    return fs.readFileSync(fullPath);
  }
  if (!unlockKey) {
    throw new Error('BOOK_LOCKED');
  }
  const lockedPath = path.join(PAID_FILES_DIR, book.storedFilename);
  const lockedBuf = fs.readFileSync(lockedPath);
  return decryptBufferWithKey(lockedBuf, unlockKey);
}

export function registerLibraryRoutes(app: Express): void {
  // List & filter books
  app.get('/api/books', (req, res) => {
    const db = readLibraryDb();
    const user = getAuthenticatedUser(req);
    const cookieUnlocks = getSignedUnlockMap(req);
    const unlockedIds = new Set<string>(Object.keys(cookieUnlocks));
    if (user) {
      for (const p of db.purchases) {
        if (p.userId === user.id) unlockedIds.add(p.bookId);
      }
    }

    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || 'All').trim();
    const access = String(req.query.access || 'all').trim().toLowerCase();
    const format = String(req.query.format || 'All').trim().toUpperCase();
    const author = String(req.query.author || '').trim().toLowerCase();

    const filtered = db.books.filter((book) => {
      if (book.visibility === 'private' && (!user || book.authorId !== user.id)) {
        return false;
      }
      if (category && category !== 'All' && book.category !== category) {
        return false;
      }
      if (access === 'public' && book.visibility !== 'public') {
        return false;
      }
      if (access === 'paid' && book.visibility !== 'paid') {
        return false;
      }
      if (format && format !== 'ALL' && book.format !== format) {
        return false;
      }
      if (author && book.authorName.toLowerCase() !== author) {
        return false;
      }
      if (q) {
        const haystack = `${book.title} ${book.authorName} ${book.category} ${book.summary} ${book.format}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({
      books: filtered.map((b) => toPublicBookDto(b, unlockedIds, user?.id)),
    });
  });

  // Categories with live counts
  app.get('/api/categories', (req, res) => {
    const db = readLibraryDb();
    const user = getAuthenticatedUser(req);
    const visibleBooks = db.books.filter(
      (b) => b.visibility !== 'private' || (user && b.authorId === user.id)
    );

    const categories = CATEGORY_CATALOG.map((cat) => {
      const matching = visibleBooks.filter((b) => b.category === cat.name);
      return {
        name: cat.name,
        description: cat.description,
        totalCount: matching.length,
        publicCount: matching.filter((b) => b.visibility === 'public').length,
        paidCount: matching.filter((b) => b.visibility === 'paid').length,
      };
    });

    res.json({ categories });
  });

  // Top Authors ranking
  app.get('/api/authors', (_req, res) => {
    const db = readLibraryDb();
    const authorMap = new Map<
      string,
      {
        authorName: string;
        authorId: string;
        booksCount: number;
        publicCount: number;
        paidCount: number;
        totalDownloads: number;
        ratingSum: number;
        ratingWeight: number;
        featuredTitle: string;
        categories: Set<string>;
      }
    >();

    for (const book of db.books) {
      if (book.visibility === 'private') continue;
      const key = book.authorName.toLowerCase();
      const existing = authorMap.get(key) || {
        authorName: book.authorName,
        authorId: book.authorId,
        booksCount: 0,
        publicCount: 0,
        paidCount: 0,
        totalDownloads: 0,
        ratingSum: 0,
        ratingWeight: 0,
        featuredTitle: book.title,
        categories: new Set<string>(),
      };

      existing.booksCount += 1;
      if (book.visibility === 'public') existing.publicCount += 1;
      if (book.visibility === 'paid') existing.paidCount += 1;
      existing.totalDownloads += book.downloads;
      const weight = Math.max(book.ratingCount, 1);
      existing.ratingSum += book.ratingAvg * weight;
      existing.ratingWeight += weight;
      existing.categories.add(book.category);
      authorMap.set(key, existing);
    }

    const authors = Array.from(authorMap.values())
      .map((a) => ({
        authorName: a.authorName,
        authorId: a.authorId,
        authorUsername: resolveAuthorUsername(a.authorId, a.authorName),
        booksCount: a.booksCount,
        publicCount: a.publicCount,
        paidCount: a.paidCount,
        totalDownloads: a.totalDownloads,
        avgRating: Number((a.ratingSum / Math.max(a.ratingWeight, 1)).toFixed(2)),
        featuredTitle: a.featuredTitle,
        categories: Array.from(a.categories),
      }))
      .sort((a, b) => {
        if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
        return b.totalDownloads - a.totalDownloads;
      });

    res.json({ authors });
  });

  // Single book details & reader pages
  app.get('/api/books/:id', async (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    const user = getAuthenticatedUser(req);
    if (book.visibility === 'private' && (!user || book.authorId !== user.id)) {
      res.status(403).json({ error: 'This manuscript is private.' });
      return;
    }

    const explicitKey = req.header('x-unlock-key') || (req.query.key as string | undefined);
    const unlockKey = resolveUnlockedKeyForBook(req, book, explicitKey);
    const isUnlocked = book.visibility === 'public' || Boolean(unlockKey);

    const unlockedSet = new Set<string>(isUnlocked ? [book.id] : []);
    let previewPages: string[] = [book.excerpt];

    try {
      if (isUnlocked) {
        const buffer = readDecryptedOrPublicBuffer(book, unlockKey);
        const inspected = await inspectDocumentContent(buffer, book.format, book.title);
        previewPages = inspected.pagesText;
      }
    } catch {
      previewPages = [book.excerpt];
    }

    res.json({
      book: toPublicBookDto(book, unlockedSet, user?.id),
      previewPages,
      canEmbedPdf: book.format === 'PDF' && isUnlocked,
    });
  });

  // Upload a new book/document (requires Google or GitHub login)
  app.post(
    '/api/books/upload',
    upload.fields([
      { name: 'document', maxCount: 1 },
      { name: 'banner', maxCount: 1 },
    ]),
    async (req, res) => {
      const user = getAuthenticatedUser(req);
      if (!user) {
        res.status(401).json({
          error: 'Sign in with Google or GitHub on the Account page to publish or monetize documents.',
        });
        return;
      }

      const files = req.files as
        | { [fieldname: string]: Express.Multer.File[] }
        | undefined;
      const docFile = files?.document?.[0];
      const bannerFile = files?.banner?.[0];

      if (!docFile) {
        res.status(400).json({ error: 'Please select a document file to upload.' });
        return;
      }

      const title = String(req.body.title || '').trim();
      const authorName = String(req.body.authorName || user.name || '').trim();
      const category = String(req.body.category || 'Fiction & Novels').trim();
      const visibilityRaw = String(req.body.visibility || 'public').trim().toLowerCase();
      const visibility: BookVisibility =
        visibilityRaw === 'paid'
          ? 'paid'
          : visibilityRaw === 'private'
            ? 'private'
            : 'public';
      const price = visibility === 'paid' ? Math.max(0.99, Number(req.body.price || 5)) : 0;
      const summary = String(req.body.summary || '').trim();

      if (!title || !authorName) {
        res.status(400).json({ error: 'Book name and author name are required.' });
        return;
      }

      const format = detectDocumentFormat(docFile.originalname, docFile.mimetype);
      const inspected = await inspectDocumentContent(docFile.buffer, format, title);
      const requestedPages = Number(req.body.pages || 0);
      const pages = requestedPages > 0 ? requestedPages : inspected.pagesCount;

      const shortId = crypto.randomBytes(4).toString('hex');
      const slug = sanitizeSlug(title) || 'manuscript';
      const bookId = `bk-${slug}-${shortId}`;
      const ext = path.extname(docFile.originalname).toLowerCase() || `.${format.toLowerCase()}`;

      let coverUrl = '';
      if (bannerFile) {
        const bannerExt = path.extname(bannerFile.originalname).toLowerCase() || '.jpg';
        const bannerName = `${bookId}-cover${bannerExt}`;
        fs.writeFileSync(path.join(COVERS_DIR, bannerName), bannerFile.buffer);
        coverUrl = `/files/covers/${bannerName}`;
      }

      let storedFilename = '';
      let unlockKey: string | undefined;
      let keyHash: string | undefined;
      let vaultKeyEncrypted: string | undefined;

      if (visibility === 'public') {
        storedFilename = `${bookId}${ext}`;
        fs.writeFileSync(path.join(PUBLIC_FILES_DIR, storedFilename), docFile.buffer);
      } else {
        // Paid or private manuscripts are auto-locked with a cryptographically random key in /files/paid
        unlockKey = generateUnlockKey();
        keyHash = hashUnlockKey(unlockKey);
        vaultKeyEncrypted = sealKeyForVault(unlockKey);
        storedFilename = `${bookId}${ext}.locked`;
        const lockedBuffer = encryptBufferWithKey(docFile.buffer, unlockKey);
        fs.writeFileSync(path.join(PAID_FILES_DIR, storedFilename), lockedBuffer);
      }

      const newBook: BookRecord = {
        id: bookId,
        slug,
        title,
        authorName,
        authorId: user.id,
        category,
        visibility,
        price: Number(price.toFixed(2)),
        format,
        originalFilename: docFile.originalname,
        storedFilename,
        coverUrl,
        presetCoverKey: coverUrl ? undefined : 'calligr_desk',
        pages,
        fileSizeBytes: docFile.size,
        summary:
          summary ||
          `${title} by ${authorName} — published in ${format} format (${pages} pages) on Calligr.`,
        excerpt: inspected.excerpt,
        ratingAvg: 5.0,
        ratingCount: 1,
        downloads: 0,
        createdAt: new Date().toISOString(),
        keyHash,
        vaultKeyEncrypted,
        reviews: [],
      };

      const db = readLibraryDb();
      db.books.unshift(newBook);
      writeLibraryDb(db);

      if (unlockKey) {
        saveUnlockInCookie(res, req, newBook.id, unlockKey);
      }

      res.status(201).json({
        book: toPublicBookDto(newBook, new Set([newBook.id]), user.id),
        unlockKey: unlockKey || null,
        keyPdfUrl: unlockKey ? `/api/books/${newBook.id}/key-pdf` : null,
      });
    }
  );

  // Unlock a paid book using an unlock key (works without login if user holds the key PDF)
  app.post('/api/books/:id/unlock', (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }
    if (book.visibility === 'public') {
      res.json({ unlocked: true });
      return;
    }

    const candidateKey = String(req.body.key || '').trim();
    if (!verifyUnlockKey(candidateKey, book.keyHash)) {
      res.status(403).json({
        error: 'Invalid unlock key. Please verify the key from your Calligr Key PDF certificate.',
      });
      return;
    }

    saveUnlockInCookie(res, req, book.id, candidateKey);
    res.json({ unlocked: true });
  });

  // Purchase / Acquire access to a paid book (requires Google or GitHub login)
  app.post('/api/books/:id/purchase', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({
        error: 'Please sign in with Google or GitHub to purchase and receive your Unlock Key PDF.',
      });
      return;
    }

    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    if (book.visibility === 'public') {
      res.json({ unlocked: true, unlockKey: null, keyPdfUrl: null });
      return;
    }

    const alreadyPurchased = db.purchases.some(
      (p) => p.bookId === book.id && p.userId === user.id
    );
    if (!alreadyPurchased) {
      db.purchases.push({
        id: `pur-${crypto.randomBytes(4).toString('hex')}`,
        bookId: book.id,
        userId: user.id,
        purchasedAt: new Date().toISOString(),
      });
      writeLibraryDb(db);
    }

    const rawKey = book.vaultKeyEncrypted ? unsealKeyFromVault(book.vaultKeyEncrypted) : '';
    if (rawKey) {
      saveUnlockInCookie(res, req, book.id, rawKey);
    }

    res.json({
      unlocked: true,
      unlockKey: rawKey,
      keyPdfUrl: `/api/books/${book.id}/key-pdf`,
    });
  });

  // Download Unlock Key Certificate as a real PDF
  app.get('/api/books/:id/key-pdf', async (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book || book.visibility === 'public') {
      res.status(404).json({ error: 'Unlock key certificate not available for this item.' });
      return;
    }

    const explicitKey = req.query.key as string | undefined;
    const rawKey = resolveUnlockedKeyForBook(req, book, explicitKey);
    if (!rawKey) {
      res.status(403).json({
        error: 'Sign in as the author/purchaser or provide a valid unlock key to download the Key PDF.',
      });
      return;
    }

    const pdfBuffer = await createUnlockKeyPdf({
      bookTitle: book.title,
      authorName: book.authorName,
      unlockKey: rawKey,
      price: book.price,
      format: book.format,
      bookId: book.id,
      issuedAt: book.createdAt,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="calligr-key-${book.slug}.pdf"`
    );
    res.send(pdfBuffer);
  });

  // Inline PDF stream for the rich document previewer
  app.get('/api/books/:id/preview-pdf', (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book || book.format !== 'PDF') {
      res.status(404).json({ error: 'PDF preview not found' });
      return;
    }

    const explicitKey = req.query.key as string | undefined;
    const unlockKey = resolveUnlockedKeyForBook(req, book, explicitKey);
    if (book.visibility !== 'public' && !unlockKey) {
      res.status(403).json({ error: 'Locked paid manuscript' });
      return;
    }

    try {
      const buffer = readDecryptedOrPublicBuffer(book, unlockKey);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${book.originalFilename}"`);
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Could not read document preview.' });
    }
  });

  // Download file (NO login needed for /files/public; unlock key required for /files/paid)
  app.get('/api/books/:id/download', (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Document not found' });
      return;
    }

    const explicitKey = req.query.key as string | undefined;
    const unlockKey = resolveUnlockedKeyForBook(req, book, explicitKey);

    if (book.visibility !== 'public' && !unlockKey) {
      res.status(403).json({
        error: 'This paid document is locked. Enter your Unlock Key or sign in to purchase it.',
      });
      return;
    }

    try {
      const buffer = readDecryptedOrPublicBuffer(book, unlockKey);
      book.downloads += 1;
      writeLibraryDb(db);

      res.setHeader('Content-Type', getMimeTypeForFormat(book.format, book.originalFilename));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${book.originalFilename}"`
      );
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Unable to read or decrypt requested document.' });
    }
  });

  // Rate & review a book
  app.post('/api/books/:id/rate', (req, res) => {
    const db = readLibraryDb();
    const book = db.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body.rating || 5))));
    const user = getAuthenticatedUser(req);
    const reviewerName =
      String(req.body.reviewerName || user?.name || 'Calligr Reader').trim() || 'Calligr Reader';
    const comment = String(req.body.comment || '').trim();

    const previousTotal = book.ratingAvg * book.ratingCount;
    book.ratingCount += 1;
    book.ratingAvg = Number(((previousTotal + rating) / book.ratingCount).toFixed(2));

    if (comment) {
      book.reviews.unshift({
        id: `rev-${crypto.randomBytes(3).toString('hex')}`,
        reviewerName,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      });
    }

    writeLibraryDb(db);
    res.json({
      ratingAvg: book.ratingAvg,
      ratingCount: book.ratingCount,
      reviews: book.reviews,
    });
  });

  // Account dashboard library (requires Google or GitHub login)
  app.get('/api/account/library', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const db = readLibraryDb();
    const purchasedIds = new Set(
      db.purchases.filter((p) => p.userId === user.id).map((p) => p.bookId)
    );
    const cookieUnlocks = getSignedUnlockMap(req);
    const unlockedIds = new Set<string>([
      ...Array.from(purchasedIds),
      ...Object.keys(cookieUnlocks),
    ]);

    const publishedBooks = db.books
      .filter((b) => b.authorId === user.id)
      .map((b) => ({
        ...toPublicBookDto(b, unlockedIds, user.id),
        unlockKey: b.vaultKeyEncrypted ? unsealKeyFromVault(b.vaultKeyEncrypted) : null,
        keyPdfUrl: b.vaultKeyEncrypted ? `/api/books/${b.id}/key-pdf` : null,
      }));

    const unlockedBooks = db.books
      .filter((b) => b.visibility === 'paid' && purchasedIds.has(b.id))
      .map((b) => ({
        ...toPublicBookDto(b, unlockedIds, user.id),
        unlockKey: b.vaultKeyEncrypted ? unsealKeyFromVault(b.vaultKeyEncrypted) : null,
        keyPdfUrl: b.vaultKeyEncrypted ? `/api/books/${b.id}/key-pdf` : null,
      }));

    const totalDownloads = publishedBooks.reduce((acc, b) => acc + b.downloads, 0);
    const estimatedEarnings = publishedBooks
      .filter((b) => b.visibility === 'paid')
      .reduce((acc, b) => acc + b.downloads * b.price, 0);

    res.json({
      user,
      publishedBooks,
      unlockedBooks,
      stats: {
        publishedCount: publishedBooks.length,
        unlockedCount: unlockedBooks.length,
        totalDownloads,
        estimatedEarnings: Number(estimatedEarnings.toFixed(2)),
      },
    });
  });

  // Register a client-packaged .pbfo random 256-bit key in the backend vault
  app.post('/api/pbfo/register', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to register a .pbfo book key.' });
      return;
    }

    const bookId = String(req.body.bookId || '').trim();
    const title = String(req.body.title || '').trim();
    const authorName = String(req.body.authorName || user.name || '').trim();
    const keyBase64 = String(req.body.keyBase64 || '').trim();
    const priceUsd = Math.max(0, Number(req.body.priceUsd || 0));

    if (!bookId || !title || !keyBase64) {
      res.status(400).json({ error: 'bookId, title, and keyBase64 are required.' });
      return;
    }

    const db = readLibraryDb();
    const pbfoKeys = db.pbfoKeys || [];
    const existingIdx = pbfoKeys.findIndex((k) => k.bookId === bookId);
    if (existingIdx >= 0 && pbfoKeys[existingIdx].authorId !== user.id) {
      res.status(403).json({ error: 'This .pbfo bookId is already registered by another author.' });
      return;
    }

    const record = {
      bookId,
      title,
      authorId: user.id,
      authorName,
      priceUsd,
      sealedKey: sealKeyForVault(keyBase64),
      createdAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      pbfoKeys[existingIdx] = record;
    } else {
      pbfoKeys.unshift(record);
    }
    db.pbfoKeys = pbfoKeys;
    writeLibraryDb(db);

    res.status(201).json({ registered: true, bookId });
  });

  // Verify purchase / ownership and release the .pbfo decryption key dynamically
  app.get('/api/pbfo/books/:bookId/key', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({
        error: 'Sign in with Google, GitHub, or @temp-user to verify purchase and unlock this .pbfo book.',
      });
      return;
    }

    const bookId = String(req.params.bookId || '').trim();
    const db = readLibraryDb();
    const record = (db.pbfoKeys || []).find((k) => k.bookId === bookId);

    if (!record) {
      res.status(404).json({
        error: `No registered key found in the backend vault for "${bookId}". Register the key first or paste your Key PDF key.`,
      });
      return;
    }

    const isOwner = record.authorId === user.id;
    const hasPurchased = db.purchases.some(
      (p) => p.bookId === bookId && p.userId === user.id
    );

    if (!isOwner && !hasPurchased) {
      res.status(403).json({
        error: 'Purchase required before the backend releases the decryption key for this .pbfo book.',
      });
      return;
    }

    res.json({
      bookId,
      keyBase64: unsealKeyFromVault(record.sealedKey),
    });
  });

  // Record a purchase for a registered .pbfo book
  app.post('/api/pbfo/books/:bookId/purchase', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to purchase this .pbfo book.' });
      return;
    }

    const bookId = String(req.params.bookId || '').trim();
    const db = readLibraryDb();
    const record = (db.pbfoKeys || []).find((k) => k.bookId === bookId);
    if (!record) {
      res.status(404).json({ error: 'Registered .pbfo book not found.' });
      return;
    }

    const alreadyPurchased = db.purchases.some(
      (p) => p.bookId === bookId && p.userId === user.id
    );
    if (!alreadyPurchased) {
      db.purchases.push({
        id: `pur-${crypto.randomBytes(4).toString('hex')}`,
        bookId,
        userId: user.id,
        purchasedAt: new Date().toISOString(),
      });
      writeLibraryDb(db);
    }

    res.json({ purchased: true, bookId });
  });
}
