export type PageRoute =
  | 'home'
  | 'category'
  | 'public'
  | 'top-authors'
  | 'copyright'
  | 'upload'
  | 'account'
  | 'auth-callback'
  | 'profile'
  | 'privacy'
  | 'terms';

export type BookVisibility = 'public' | 'paid' | 'private';

export type DocumentFormat =
  | 'PDF'
  | 'DOCX'
  | 'DOC'
  | 'EPUB'
  | 'TXT'
  | 'MD'
  | 'RTF'
  | 'HTML'
  | 'OTHER';

export interface BookReview {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BookItem {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  authorId: string;
  authorUsername?: string;
  category: string;
  visibility: BookVisibility;
  price: number;
  format: DocumentFormat;
  originalFilename: string;
  coverUrl: string;
  presetCoverKey?: string;
  pages: number;
  fileSizeBytes: number;
  summary: string;
  excerpt: string;
  ratingAvg: number;
  ratingCount: number;
  downloads: number;
  createdAt: string;
  reviews: BookReview[];
  isUnlocked: boolean;
  isOwner: boolean;
  storageLocation: string;
  unlockKey?: string | null;
  keyPdfUrl?: string | null;
}

export interface CategorySummary {
  name: string;
  description: string;
  totalCount: number;
  publicCount: number;
  paidCount: number;
}

export interface AuthorRanking {
  authorName: string;
  authorId: string;
  authorUsername?: string;
  booksCount: number;
  publicCount: number;
  paidCount: number;
  totalDownloads: number;
  avgRating: number;
  featuredTitle: string;
  categories: string[];
}

export interface AuthUser {
  id: string;
  provider: 'google' | 'github' | 'temp';
  name: string;
  email: string;
  avatarUrl: string;
  profileUrl?: string;
}

export interface OAuthProvidersInfo {
  appName?: string;
  domain: string;
  homepageUrl?: string;
  description?: string;
  appUrl: string;
  googleConfigured: boolean;
  githubConfigured: boolean;
  oauthCallbackUrl?: string;
  googleCallbackUrl: string;
  githubCallbackUrl: string;
  staticHost?: boolean;
}

export interface AccountLibraryResponse {
  user: AuthUser;
  publishedBooks: BookItem[];
  unlockedBooks: BookItem[];
  stats: {
    publishedCount: number;
    unlockedCount: number;
    totalDownloads: number;
    estimatedEarnings: number;
  };
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  bannerUrl: string;
  presetBannerKey?: string;
  location: string;
  websiteUrl: string;
  xUrl: string;
  facebookUrl: string;
  githubUrl: string;
  joinedAt: string;
}

export interface ProfilePageResponse {
  profile: UserProfile;
  isOwnProfile: boolean;
  stats: {
    totalBooks: number;
    publicBooks: number;
    paidBooks: number;
    totalDownloads: number;
    avgRating: number;
    totalReviews: number;
  };
  topBooks: BookItem[];
  allBooks: BookItem[];
}

