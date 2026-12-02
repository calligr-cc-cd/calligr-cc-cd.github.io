import type {
  AuthorRanking,
  BookItem,
  CategorySummary,
  OAuthProvidersInfo,
  ProfilePageResponse,
  UserProfile,
} from '../types/publishing';

const STATIC_BOOKS: BookItem[] = [
  {
    id: 'bk-glass-meridian',
    slug: 'the-glass-meridian',
    title: 'The Glass Meridian',
    authorName: 'Clara Vance',
    authorId: 'author-clara-vance',
    authorUsername: 'clara-vance',
    category: 'Fiction & Novels',
    visibility: 'public',
    price: 0,
    format: 'PDF',
    originalFilename: 'the-glass-meridian.pdf',
    coverUrl: '',
    presetCoverKey: 'glass_meridian',
    pages: 4,
    fileSizeBytes: 18420,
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
    isUnlocked: true,
    isOwner: false,
    storageLocation: '/files/public',
  },
  {
    id: 'bk-olive-letters',
    slug: 'letters-under-the-olive-tree',
    title: 'Letters Under the Olive Tree',
    authorName: 'Julian Thorne',
    authorId: 'author-julian-thorne',
    authorUsername: 'julian-thorne',
    category: 'Poetry & Essays',
    visibility: 'public',
    price: 0,
    format: 'TXT',
    originalFilename: 'letters-under-the-olive-tree.txt',
    coverUrl: '',
    presetCoverKey: 'botanical_letters',
    pages: 12,
    fileSizeBytes: 840,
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
    isUnlocked: true,
    isOwner: false,
    storageLocation: '/files/public',
  },
  {
    id: 'bk-quiet-craft',
    slug: 'notes-on-quiet-craft',
    title: 'Notes on Quiet Craft',
    authorName: 'Elena Rostova',
    authorId: 'author-elena-rostova',
    authorUsername: 'elena-rostova',
    category: 'Academic & Research',
    visibility: 'public',
    price: 0,
    format: 'MD',
    originalFilename: 'notes-on-quiet-craft.md',
    coverUrl: '',
    presetCoverKey: 'calligr_desk',
    pages: 18,
    fileSizeBytes: 720,
    summary:
      'A practical writer’s handbook on narrative pacing, structural revision, and independent digital publishing.',
    excerpt:
      'Every durable manuscript begins with deliberate restraint. Before setting a single chapter in motion, an author must decide what the reader does not need explained.',
    ratingAvg: 4.7,
    ratingCount: 19,
    downloads: 645,
    createdAt: '2026-11-05T15:20:00.000Z',
    reviews: [],
    isUnlocked: true,
    isOwner: false,
    storageLocation: '/files/public',
  },
  {
    id: 'bk-midnight-scriptorium',
    slug: 'the-midnight-scriptorium',
    title: 'The Midnight Scriptorium',
    authorName: 'Clara Vance',
    authorId: 'author-clara-vance',
    authorUsername: 'clara-vance',
    category: 'Mystery & Thriller',
    visibility: 'paid',
    price: 12.0,
    format: 'PDF',
    originalFilename: 'the-midnight-scriptorium.pdf',
    coverUrl: '',
    presetCoverKey: 'midnight_scriptorium',
    pages: 214,
    fileSizeBytes: 24500,
    summary:
      'In a cliffside observatory archive, a manuscript restorer discovers a cipher written in fresh ink inside a three-hundred-year-old codex.',
    excerpt:
      'No boat crossed the fjord after dusk unless summoned by the lantern in the upper dome. Inside the stone library, three translation desks remained lit until two in the morning.',
    ratingAvg: 4.9,
    ratingCount: 52,
    downloads: 780,
    createdAt: '2026-11-10T08:45:00.000Z',
    reviews: [
      {
        id: 'rev-3',
        reviewerName: 'Hannah Brooks',
        rating: 5,
        comment: 'Atmospheric mystery that kept me turning pages past midnight.',
        createdAt: '2026-11-14T22:10:00.000Z',
      },
    ],
    isUnlocked: false,
    isOwner: false,
    storageLocation: '/files/paid',
  },
  {
    id: 'bk-northern-cartography',
    slug: 'northern-cartography',
    title: 'Northern Cartography: An Atlas of Forgotten Coasts',
    authorName: 'Marcus Hale',
    authorId: 'author-marcus-hale',
    authorUsername: 'marcus-hale',
    category: 'History & Biography',
    visibility: 'paid',
    price: 18.5,
    format: 'PDF',
    originalFilename: 'northern-cartography.pdf',
    coverUrl: '',
    presetCoverKey: 'northern_cartography',
    pages: 320,
    fileSizeBytes: 31200,
    summary:
      'An illustrated historical monograph exploring nineteenth-century maritime surveying, brass instruments, and vanished coastal charts.',
    excerpt:
      'Before satellite altimetry smoothed every shoreline into uniform lines, northern hydrographers charted tides by hand from wooden decks pitched by winter swells.',
    ratingAvg: 4.9,
    ratingCount: 41,
    downloads: 512,
    createdAt: '2026-11-16T14:00:00.000Z',
    reviews: [],
    isUnlocked: false,
    isOwner: false,
    storageLocation: '/files/paid',
  },
  {
    id: 'bk-paper-observatory',
    slug: 'the-paper-observatory',
    title: 'The Paper Observatory',
    authorName: 'Soren Lindqvist',
    authorId: 'author-soren-lindqvist',
    authorUsername: 'soren-lindqvist',
    category: 'Fantasy & Sci-Fi',
    visibility: 'paid',
    price: 9.5,
    format: 'TXT',
    originalFilename: 'the-paper-observatory.txt',
    coverUrl: '',
    presetCoverKey: 'northern_cartography',
    pages: 164,
    fileSizeBytes: 790,
    summary:
      'A speculative novella set in a clockwork sky-charting guild where celestial maps alter the tides below.',
    excerpt:
      'Every autumn, the astronomers in the southern wing replaced their brass lenses with sheets of heavy linen paper ruled in silverpoint.',
    ratingAvg: 4.6,
    ratingCount: 27,
    downloads: 430,
    createdAt: '2026-11-20T10:15:00.000Z',
    reviews: [],
    isUnlocked: false,
    isOwner: false,
    storageLocation: '/files/paid',
  },
];

const STATIC_PROFILES: UserProfile[] = [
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
];

const STATIC_CATEGORY_DEFINITIONS = [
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

export function filterStaticBooks(filters: {
  q?: string;
  category?: string;
  access?: 'all' | 'public' | 'paid';
  format?: string;
  author?: string;
}): BookItem[] {
  const q = (filters.q || '').trim().toLowerCase();
  const category = (filters.category || 'All').trim();
  const access = (filters.access || 'all').toLowerCase();
  const format = (filters.format || 'All').trim().toUpperCase();
  const author = (filters.author || '').trim().toLowerCase();

  return STATIC_BOOKS.filter((book) => {
    if (category && category !== 'All' && book.category !== category) return false;
    if (access === 'public' && book.visibility !== 'public') return false;
    if (access === 'paid' && book.visibility !== 'paid') return false;
    if (format && format !== 'ALL' && book.format !== format) return false;
    if (author && book.authorName.toLowerCase() !== author) return false;
    if (q) {
      const hay = `${book.title} ${book.authorName} ${book.category} ${book.summary} ${book.format}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getStaticBookDetail(bookId: string): {
  book: BookItem;
  previewPages: string[];
  canEmbedPdf: boolean;
} {
  const book = STATIC_BOOKS.find((b) => b.id === bookId) || STATIC_BOOKS[0];
  return {
    book,
    previewPages: [book.excerpt, book.summary],
    canEmbedPdf: false,
  };
}

export function getStaticCategories(): CategorySummary[] {
  return STATIC_CATEGORY_DEFINITIONS.map((cat) => {
    const matching = STATIC_BOOKS.filter((b) => b.category === cat.name);
    return {
      name: cat.name,
      description: cat.description,
      totalCount: matching.length,
      publicCount: matching.filter((b) => b.visibility === 'public').length,
      paidCount: matching.filter((b) => b.visibility === 'paid').length,
    };
  });
}

export function getStaticTopAuthors(): AuthorRanking[] {
  const byAuthor = new Map<string, BookItem[]>();
  for (const b of STATIC_BOOKS) {
    const list = byAuthor.get(b.authorName) || [];
    list.push(b);
    byAuthor.set(b.authorName, list);
  }
  return Array.from(byAuthor.entries())
    .map(([authorName, list]) => ({
      authorName,
      authorId: list[0].authorId,
      authorUsername: list[0].authorUsername,
      booksCount: list.length,
      publicCount: list.filter((b) => b.visibility === 'public').length,
      paidCount: list.filter((b) => b.visibility === 'paid').length,
      totalDownloads: list.reduce((a, b) => a + b.downloads, 0),
      avgRating: Number(
        (list.reduce((a, b) => a + b.ratingAvg, 0) / Math.max(list.length, 1)).toFixed(2)
      ),
      featuredTitle: list[0].title,
      categories: Array.from(new Set(list.map((b) => b.category))),
    }))
    .sort((a, b) => b.avgRating - a.avgRating);
}

export function getStaticUserProfile(username: string): ProfilePageResponse | null {
  const slug = username.toLowerCase().replace(/^@+/, '');
  const profile = STATIC_PROFILES.find((p) => p.username === slug);
  if (!profile) return null;
  const books = STATIC_BOOKS.filter((b) => b.authorUsername === slug);
  const topBooks = [...books].sort((a, b) => b.ratingAvg - a.ratingAvg).slice(0, 4);
  return {
    profile,
    isOwnProfile: false,
    stats: {
      totalBooks: books.length,
      publicBooks: books.filter((b) => b.visibility === 'public').length,
      paidBooks: books.filter((b) => b.visibility === 'paid').length,
      totalDownloads: books.reduce((a, b) => a + b.downloads, 0),
      avgRating:
        books.length > 0
          ? Number((books.reduce((a, b) => a + b.ratingAvg, 0) / books.length).toFixed(2))
          : 5.0,
      totalReviews: books.reduce((a, b) => a + b.ratingCount, 0),
    },
    topBooks,
    allBooks: books,
  };
}

export function getStaticProvidersInfo(): OAuthProvidersInfo {
  return {
    appName: 'Calligr',
    domain: 'calligr.cc.cd',
    homepageUrl: 'https://calligr.cc.cd',
    description: 'Write it. Publish it. Own it. Trade it.',
    appUrl: 'https://calligr.cc.cd',
    googleConfigured: false,
    githubConfigured: false,
    oauthCallbackUrl: 'https://calligr.cc.cd/auth/callback',
    googleCallbackUrl: 'https://calligr.cc.cd/auth/callback',
    githubCallbackUrl: 'https://calligr.cc.cd/auth/callback',
    staticHost: true,
  };
}
