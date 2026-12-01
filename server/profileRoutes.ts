import fs from 'fs';
import path from 'path';
import multer from 'multer';
import type { Express } from 'express';
import { getAuthenticatedUser } from './authRoutes.ts';
import {
  PROFILES_DB_PATH,
  PROFILES_DIR,
  ensureVaultDirectories,
} from './fileVault.ts';
import { readLibraryDb } from './seedLibrary.ts';
import type { AuthenticatedUser, BookRecord, UserProfile } from './types.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export function toUsernameSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 36) || 'author'
  );
}

const DEFAULT_SEEDED_PROFILES: UserProfile[] = [
  {
    id: 'author-clara-vance',
    username: 'clara-vance',
    displayName: 'Clara Vance',
    bio: 'Architectural novelist and archival mystery author. Exploring limestone cities, coastal observatories, and enduring manuscripts.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'midnight_scriptorium',
    location: 'Lisbon & Bergen',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: 'https://x.com',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61597304332074',
    githubUrl: 'https://github.com/calligr-cc-cd',
    joinedAt: '2026-09-12T08:00:00.000Z',
  },
  {
    id: 'author-julian-thorne',
    username: 'julian-thorne',
    displayName: 'Julian Thorne',
    bio: 'Poet, essayist, and botanical letter-writer publishing open-access reflections on seasonal craft and slow correspondence.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'botanical_letters',
    location: 'Oxford, UK',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: 'https://x.com',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61597304332074',
    githubUrl: '',
    joinedAt: '2026-09-18T10:30:00.000Z',
  },
  {
    id: 'author-elena-rostova',
    username: 'elena-rostova',
    displayName: 'Elena Rostova',
    bio: 'Independent editor and prose instructor sharing field handbooks on long-form revision and self-publishing.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'calligr_desk',
    location: 'Prague',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: '',
    facebookUrl: '',
    githubUrl: 'https://github.com/calligr-cc-cd',
    joinedAt: '2026-10-01T12:00:00.000Z',
  },
  {
    id: 'author-marcus-hale',
    username: 'marcus-hale',
    displayName: 'Marcus Hale',
    bio: 'Maritime historian and cartographer documenting nineteenth-century coastal surveys and brass navigation instruments.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'northern_cartography',
    location: 'Reykjavik',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: 'https://x.com',
    facebookUrl: '',
    githubUrl: '',
    joinedAt: '2026-10-05T14:20:00.000Z',
  },
  {
    id: 'author-soren-lindqvist',
    username: 'soren-lindqvist',
    displayName: 'Soren Lindqvist',
    bio: 'Speculative fiction author writing clockwork sky-charting novellas and celestial folklore.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'northern_cartography',
    location: 'Uppsala',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: 'https://x.com',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61597304332074',
    githubUrl: '',
    joinedAt: '2026-10-14T16:40:00.000Z',
  },
  {
    id: 'user-temp-user',
    username: 'temp-user',
    displayName: 'Temp User (@temp-user)',
    bio: 'Temporary preview account (@temp-user) on Calligr.cc.cd. Publish stories, test auto-locked paid editions with Unlock Key PDFs, and manage your library.',
    avatarUrl: '',
    bannerUrl: '',
    presetBannerKey: 'calligr_desk',
    location: 'Calligr.cc.cd',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: '',
    facebookUrl: '',
    githubUrl: '',
    joinedAt: '2026-11-01T00:00:00.000Z',
  },
];

export function readProfilesDb(): UserProfile[] {
  ensureVaultDirectories();
  if (!fs.existsSync(PROFILES_DB_PATH)) {
    fs.writeFileSync(PROFILES_DB_PATH, JSON.stringify(DEFAULT_SEEDED_PROFILES, null, 2), 'utf8');
    return [...DEFAULT_SEEDED_PROFILES];
  }
  try {
    const raw = fs.readFileSync(PROFILES_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as UserProfile[];
    const list = Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_SEEDED_PROFILES];
    if (!list.some((p) => p.id === 'user-temp-user')) {
      const tempProfile = DEFAULT_SEEDED_PROFILES.find((p) => p.id === 'user-temp-user');
      if (tempProfile) {
        list.push(tempProfile);
        fs.writeFileSync(PROFILES_DB_PATH, JSON.stringify(list, null, 2), 'utf8');
      }
    }
    return list;
  } catch {
    return [...DEFAULT_SEEDED_PROFILES];
  }
}

export function writeProfilesDb(profiles: UserProfile[]): void {
  ensureVaultDirectories();
  fs.writeFileSync(PROFILES_DB_PATH, JSON.stringify(profiles, null, 2), 'utf8');
}

export function ensureProfileForAuthUser(user: AuthenticatedUser): UserProfile {
  const profiles = readProfilesDb();
  const existing = profiles.find((p) => p.id === user.id);
  if (existing) return existing;

  const baseSlug =
    user.id === 'user-temp-user'
      ? 'temp-user'
      : toUsernameSlug(user.name || user.email.split('@')[0] || 'writer');
  let candidate = baseSlug;
  let suffix = 2;
  while (profiles.some((p) => p.username === candidate)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const created: UserProfile = {
    id: user.id,
    username: candidate,
    displayName: user.name,
    bio: 'Author and reader on Calligr. Publishing stories, essays, and editions.',
    avatarUrl: user.avatarUrl || '',
    bannerUrl: '',
    presetBannerKey: 'calligr_desk',
    location: '',
    websiteUrl: 'https://calligr.cc.cd',
    xUrl: '',
    facebookUrl: '',
    githubUrl: user.profileUrl || '',
    joinedAt: new Date().toISOString(),
  };

  profiles.push(created);
  writeProfilesDb(profiles);
  return created;
}

export function resolveAuthorUsername(authorId: string, authorName: string): string {
  const profiles = readProfilesDb();
  const byId = profiles.find((p) => p.id === authorId);
  if (byId) return byId.username;
  const slug = toUsernameSlug(authorName);
  const byName = profiles.find((p) => p.username === slug);
  return byName ? byName.username : slug;
}

function mapBookSummary(book: BookRecord, currentUserId?: string) {
  const isOwner = Boolean(currentUserId && book.authorId === currentUserId);
  const isUnlocked = book.visibility === 'public' || isOwner;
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

export function registerProfileRoutes(app: Express): void {
  // Get logged-in user's own profile (creates default if first visit)
  app.get('/api/account/profile', (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const profile = ensureProfileForAuthUser(user);
    res.json({ profile });
  });

  // Update logged-in user's public /username profile (banner, avatar, bio, social links)
  app.put(
    '/api/account/profile',
    upload.fields([
      { name: 'avatar', maxCount: 1 },
      { name: 'banner', maxCount: 1 },
    ]),
    (req, res) => {
      const user = getAuthenticatedUser(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const profiles = readProfilesDb();
      let profile = profiles.find((p) => p.id === user.id);
      if (!profile) {
        profile = ensureProfileForAuthUser(user);
      }

      const refreshedProfiles = readProfilesDb();
      const idx = refreshedProfiles.findIndex((p) => p.id === user.id);
      const current = idx >= 0 ? refreshedProfiles[idx] : profile;

      const requestedUsername = String(req.body.username || current.username).trim();
      const normalizedUsername = toUsernameSlug(requestedUsername);

      const reservedSlugs = new Set([
        'home',
        'category',
        'public',
        'top-authors',
        'copyright',
        'upload',
        'account',
        'privacy',
        'terms',
        'api',
        'auth',
        'files',
      ]);

      if (reservedSlugs.has(normalizedUsername)) {
        res.status(400).json({ error: `"${normalizedUsername}" is a reserved route name.` });
        return;
      }

      const taken = refreshedProfiles.some(
        (p) => p.username === normalizedUsername && p.id !== user.id
      );
      if (taken) {
        res.status(409).json({ error: `Username "@${normalizedUsername}" is already taken.` });
        return;
      }

      const files = req.files as
        | { [fieldname: string]: Express.Multer.File[] }
        | undefined;
      const avatarFile = files?.avatar?.[0];
      const bannerFile = files?.banner?.[0];

      let avatarUrl = current.avatarUrl;
      if (avatarFile) {
        const ext = path.extname(avatarFile.originalname).toLowerCase() || '.jpg';
        const fileName = `${user.id}-avatar-${Date.now()}${ext}`;
        fs.writeFileSync(path.join(PROFILES_DIR, fileName), avatarFile.buffer);
        avatarUrl = `/files/profiles/${fileName}`;
      }

      let bannerUrl = current.bannerUrl;
      if (bannerFile) {
        const ext = path.extname(bannerFile.originalname).toLowerCase() || '.jpg';
        const fileName = `${user.id}-banner-${Date.now()}${ext}`;
        fs.writeFileSync(path.join(PROFILES_DIR, fileName), bannerFile.buffer);
        bannerUrl = `/files/profiles/${fileName}`;
      }

      const updated: UserProfile = {
        ...current,
        username: normalizedUsername,
        displayName: String(req.body.displayName || current.displayName).trim() || current.displayName,
        bio: String(req.body.bio ?? current.bio).trim(),
        location: String(req.body.location ?? current.location).trim(),
        websiteUrl: String(req.body.websiteUrl ?? current.websiteUrl).trim(),
        xUrl: String(req.body.xUrl ?? current.xUrl).trim(),
        facebookUrl: String(req.body.facebookUrl ?? current.facebookUrl).trim(),
        githubUrl: String(req.body.githubUrl ?? current.githubUrl).trim(),
        avatarUrl,
        bannerUrl,
      };

      if (idx >= 0) {
        refreshedProfiles[idx] = updated;
      } else {
        refreshedProfiles.push(updated);
      }
      writeProfilesDb(refreshedProfiles);

      res.json({ profile: updated });
    }
  );

  // Public creator /username endpoint (X / Facebook style profile for books & docs)
  app.get('/api/profiles/:username', (req, res) => {
    const rawUsername = toUsernameSlug(req.params.username);
    const profiles = readProfilesDb();
    const db = readLibraryDb();
    const user = getAuthenticatedUser(req);

    let profile = profiles.find((p) => p.username === rawUsername);

    // Match books belonging to this profile or matching author slug
    const matchingBooks = db.books.filter((book) => {
      if (book.visibility === 'private' && (!user || book.authorId !== user.id)) {
        return false;
      }
      if (profile && book.authorId === profile.id) return true;
      return toUsernameSlug(book.authorName) === rawUsername;
    });

    if (!profile && matchingBooks.length === 0) {
      res.status(404).json({ error: 'Author profile not found' });
      return;
    }

    if (!profile && matchingBooks.length > 0) {
      const sample = matchingBooks[0];
      profile = {
        id: sample.authorId,
        username: rawUsername,
        displayName: sample.authorName,
        bio: `Published writer on Calligr sharing ${sample.category.toLowerCase()} works.`,
        avatarUrl: '',
        bannerUrl: '',
        presetBannerKey: sample.presetCoverKey || 'calligr_desk',
        location: '',
        websiteUrl: 'https://calligr.cc.cd',
        xUrl: '',
        facebookUrl: '',
        githubUrl: '',
        joinedAt: sample.createdAt,
      };
    }

    const mappedAll = matchingBooks
      .map((b) => mapBookSummary(b, user?.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const topBooks = [...mappedAll]
      .sort((a, b) => {
        if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
        return b.downloads - a.downloads;
      })
      .slice(0, 4);

    const totalDownloads = mappedAll.reduce((acc, b) => acc + b.downloads, 0);
    const ratingWeight = mappedAll.reduce((acc, b) => acc + Math.max(b.ratingCount, 1), 0);
    const ratingSum = mappedAll.reduce(
      (acc, b) => acc + b.ratingAvg * Math.max(b.ratingCount, 1),
      0
    );
    const avgRating =
      mappedAll.length > 0
        ? Number((ratingSum / Math.max(ratingWeight, 1)).toFixed(2))
        : 5.0;

    res.json({
      profile,
      isOwnProfile: Boolean(user && profile && user.id === profile.id),
      stats: {
        totalBooks: mappedAll.length,
        publicBooks: mappedAll.filter((b) => b.visibility === 'public').length,
        paidBooks: mappedAll.filter((b) => b.visibility === 'paid').length,
        totalDownloads,
        avgRating,
        totalReviews: mappedAll.reduce((acc, b) => acc + b.ratingCount, 0),
      },
      topBooks,
      allBooks: mappedAll,
    });
  });
}
