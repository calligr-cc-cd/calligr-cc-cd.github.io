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

export interface BookRecord {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  authorId: string;
  category: string;
  visibility: BookVisibility;
  price: number;
  format: DocumentFormat;
  originalFilename: string;
  storedFilename: string;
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
  keyHash?: string;
  // Encrypted copy of the unlock key stored safely on server for author/purchasers to download their Key PDF
  vaultKeyEncrypted?: string;
  reviews: BookReview[];
}

export interface AuthenticatedUser {
  id: string;
  provider: 'google' | 'github' | 'temp';
  name: string;
  email: string;
  avatarUrl: string;
  profileUrl?: string;
}

export interface PurchaseRecord {
  id: string;
  bookId: string;
  userId: string;
  purchasedAt: string;
}

export interface PbfoKeyRecord {
  bookId: string;
  title: string;
  authorId: string;
  authorName: string;
  priceUsd: number;
  sealedKey: string;
  createdAt: string;
}

export interface LibraryDatabase {
  books: BookRecord[];
  purchases: PurchaseRecord[];
  pbfoKeys?: PbfoKeyRecord[];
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

