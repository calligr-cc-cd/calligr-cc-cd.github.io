import type {
  AccountLibraryResponse,
  AuthUser,
  AuthorRanking,
  BookItem,
  CategorySummary,
  OAuthProvidersInfo,
  ProfilePageResponse,
  UserProfile,
} from '../types/publishing';
import {
  filterStaticBooks,
  getStaticBookDetail,
  getStaticCategories,
  getStaticProvidersInfo,
  getStaticTopAuthors,
  getStaticUserProfile,
} from '../utils/staticCatalogFallback';

export interface BookFilters {
  q?: string;
  category?: string;
  access?: 'all' | 'public' | 'paid';
  format?: string;
  author?: string;
}

const TEMP_TOKEN_KEY = 'calligr_session_token';

export function saveSessionToken(token: string): void {
  if (!token) return;
  try {
    sessionStorage.setItem(TEMP_TOKEN_KEY, token);
  } catch {
    // Ignore storage access restrictions
  }
}

function getSessionHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  try {
    const token = sessionStorage.getItem(TEMP_TOKEN_KEY);
    if (token) {
      headers['x-calligr-session'] = token;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return headers;
}

async function safeParseJson<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function fetchBooks(filters: BookFilters = {}): Promise<BookItem[]> {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category && filters.category !== 'All') params.set('category', filters.category);
  if (filters.access && filters.access !== 'all') params.set('access', filters.access);
  if (filters.format && filters.format !== 'All') params.set('format', filters.format);
  if (filters.author) params.set('author', filters.author);

  try {
    const res = await fetch(`/api/books?${params.toString()}`, {
      credentials: 'include',
      headers: getSessionHeaders(),
    });
    const data = await safeParseJson<{ books?: BookItem[] }>(res);
    if (!res.ok || !data?.books) {
      return filterStaticBooks(filters);
    }
    return data.books;
  } catch {
    return filterStaticBooks(filters);
  }
}

export async function fetchBookDetail(
  bookId: string,
  unlockKey?: string
): Promise<{ book: BookItem; previewPages: string[]; canEmbedPdf: boolean }> {
  const headers = getSessionHeaders(unlockKey ? { 'x-unlock-key': unlockKey } : {});
  try {
    const res = await fetch(`/api/books/${encodeURIComponent(bookId)}`, {
      credentials: 'include',
      headers,
    });
    const data = await safeParseJson<{
      book?: BookItem;
      previewPages?: string[];
      canEmbedPdf?: boolean;
    }>(res);
    if (!res.ok || !data?.book) {
      return getStaticBookDetail(bookId);
    }
    return {
      book: data.book,
      previewPages: data.previewPages || [data.book.excerpt],
      canEmbedPdf: Boolean(data.canEmbedPdf),
    };
  } catch {
    return getStaticBookDetail(bookId);
  }
}

export async function fetchCategories(): Promise<CategorySummary[]> {
  try {
    const res = await fetch('/api/categories', {
      credentials: 'include',
      headers: getSessionHeaders(),
    });
    const data = await safeParseJson<{ categories?: CategorySummary[] }>(res);
    if (!res.ok || !data?.categories) return getStaticCategories();
    return data.categories;
  } catch {
    return getStaticCategories();
  }
}

export async function fetchTopAuthors(): Promise<AuthorRanking[]> {
  try {
    const res = await fetch('/api/authors', {
      credentials: 'include',
      headers: getSessionHeaders(),
    });
    const data = await safeParseJson<{ authors?: AuthorRanking[] }>(res);
    if (!res.ok || !data?.authors) return getStaticTopAuthors();
    return data.authors;
  } catch {
    return getStaticTopAuthors();
  }
}

export async function uploadBook(formData: FormData): Promise<{
  book: BookItem;
  unlockKey: string | null;
  keyPdfUrl: string | null;
}> {
  const res = await fetch('/api/books/upload', {
    method: 'POST',
    body: formData,
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  const data = (await safeParseJson<{
    book?: BookItem;
    unlockKey?: string | null;
    keyPdfUrl?: string | null;
    error?: string;
  }>(res)) || {};
  if (!res.ok || !data.book) {
    throw new Error(data.error || 'Upload failed');
  }
  return {
    book: data.book,
    unlockKey: data.unlockKey || null,
    keyPdfUrl: data.keyPdfUrl || null,
  };
}

export async function unlockBookWithKey(bookId: string, key: string): Promise<void> {
  const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/unlock`, {
    method: 'POST',
    headers: getSessionHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ key }),
  });
  const data = (await safeParseJson<{ unlocked?: boolean; error?: string }>(res)) || {};
  if (!res.ok || !data.unlocked) {
    throw new Error(data.error || 'Invalid unlock key');
  }
}

export async function purchasePaidBook(bookId: string): Promise<{
  unlocked: boolean;
  unlockKey: string;
  keyPdfUrl: string;
}> {
  const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/purchase`, {
    method: 'POST',
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  const data = (await safeParseJson<{
    unlocked?: boolean;
    unlockKey?: string;
    keyPdfUrl?: string;
    error?: string;
  }>(res)) || {};
  if (!res.ok || !data.unlocked) {
    throw new Error(data.error || 'Purchase could not be completed');
  }
  return {
    unlocked: true,
    unlockKey: data.unlockKey || '',
    keyPdfUrl: data.keyPdfUrl || `/api/books/${bookId}/key-pdf`,
  };
}

export async function rateBook(
  bookId: string,
  rating: number,
  reviewerName: string,
  comment: string
): Promise<{ ratingAvg: number; ratingCount: number }> {
  const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/rate`, {
    method: 'POST',
    headers: getSessionHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify({ rating, reviewerName, comment }),
  });
  const data = (await safeParseJson<{ ratingAvg?: number; ratingCount?: number; error?: string }>(
    res
  )) || {};
  if (!res.ok) throw new Error(data.error || 'Could not submit rating');
  return {
    ratingAvg: data.ratingAvg ?? rating,
    ratingCount: data.ratingCount ?? 1,
  };
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  const res = await fetch('/api/auth/me', {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) return null;
  const data = await safeParseJson<{ user: AuthUser | null }>(res);
  return data?.user ?? null;
}

export async function fetchOAuthProviders(): Promise<OAuthProvidersInfo> {
  try {
    const res = await fetch('/api/auth/providers', { credentials: 'include' });
    const data = await safeParseJson<OAuthProvidersInfo>(res);
    if (!res.ok || !data?.domain) return getStaticProvidersInfo();
    return data;
  } catch {
    return getStaticProvidersInfo();
  }
}

export async function getOAuthAuthorizeUrl(
  provider: 'google' | 'github'
): Promise<{
  configured?: boolean;
  staticHost?: boolean;
  url?: string;
  error?: string;
  callbackUrl?: string;
  missingVars?: string[];
}> {
  try {
    const res = await fetch(`/api/auth/${provider}/url`, { credentials: 'include' });
    const data = await safeParseJson<{
      configured?: boolean;
      url?: string;
      error?: string;
      callbackUrl?: string;
      missingVars?: string[];
    }>(res);

    if (!data) {
      return {
        configured: false,
        staticHost: true,
        error:
          'This site is currently running on static hosting without the Calligr Node.js server. Google and GitHub OAuth sign-in require the Calligr Express backend (server.ts) to exchange client secrets securely.',
        callbackUrl: 'https://calligr.cc.cd/auth/callback',
      };
    }
    return data;
  } catch {
    return {
      configured: false,
      staticHost: true,
      error:
        'Could not reach the Calligr OAuth backend server. Google and GitHub sign-in require the Node.js backend (server.ts).',
      callbackUrl: 'https://calligr.cc.cd/auth/callback',
    };
  }
}

export async function exchangeOAuthCode(payload: {
  code: string;
  state?: string;
  iss?: string;
}): Promise<{
  ok: boolean;
  staticHost?: boolean;
  user?: AuthUser;
  sessionToken?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/auth/oauth/exchange', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await safeParseJson<{
      ok?: boolean;
      user?: AuthUser;
      sessionToken?: string;
      error?: string;
    }>(res);

    if (!data) {
      return {
        ok: false,
        staticHost: true,
        error:
          'Static GitHub Pages cannot exchange OAuth authorization codes directly because the Node.js backend (server.ts) is not running on this host.',
      };
    }

    if (!res.ok || !data.ok || !data.user) {
      return {
        ok: false,
        error: data.error || 'Could not complete OAuth sign-in.',
      };
    }

    if (data.sessionToken) {
      saveSessionToken(data.sessionToken);
    }
    return {
      ok: true,
      user: data.user,
      sessionToken: data.sessionToken,
    };
  } catch {
    return {
      ok: false,
      staticHost: true,
      error: 'Could not connect to the Calligr backend server to complete sign-in.',
    };
  }
}

export async function loginAsTempUser(): Promise<AuthUser> {
  const res = await fetch('/api/auth/temp-user', {
    method: 'POST',
    credentials: 'include',
  });
  const data = await safeParseJson<{ user?: AuthUser; sessionToken?: string; error?: string }>(
    res
  );
  if (!res.ok || !data?.user) {
    throw new Error(data?.error || 'Could not sign in as @temp-user');
  }
  if (data.sessionToken) {
    try {
      sessionStorage.setItem(TEMP_TOKEN_KEY, data.sessionToken);
    } catch {
      // Ignore storage restrictions
    }
  }
  return data.user;
}

export async function logoutUser(): Promise<void> {
  try {
    sessionStorage.removeItem(TEMP_TOKEN_KEY);
  } catch {
    // Ignore storage restrictions
  }
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}

export async function fetchAccountLibrary(): Promise<AccountLibraryResponse> {
  const res = await fetch('/api/account/library', {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Sign in required to view your library');
  return (await res.json()) as AccountLibraryResponse;
}

export async function fetchUserProfile(username: string): Promise<ProfilePageResponse> {
  try {
    const res = await fetch(`/api/profiles/${encodeURIComponent(username)}`, {
      credentials: 'include',
      headers: getSessionHeaders(),
    });
    const data = await safeParseJson<ProfilePageResponse>(res);
    if (res.ok && data?.profile) return data;
    const staticProfile = getStaticUserProfile(username);
    if (staticProfile) return staticProfile;
    throw new Error('Profile not found');
  } catch {
    const staticProfile = getStaticUserProfile(username);
    if (staticProfile) return staticProfile;
    throw new Error('Profile not found');
  }
}

export async function fetchMyProfile(): Promise<UserProfile> {
  const res = await fetch('/api/account/profile', {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Could not load your profile');
  const data = (await res.json()) as { profile: UserProfile };
  return data.profile;
}

export async function updateMyProfile(formData: FormData): Promise<UserProfile> {
  const res = await fetch('/api/account/profile', {
    method: 'PUT',
    body: formData,
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  const data = (await safeParseJson<{ profile?: UserProfile; error?: string }>(res)) || {};
  if (!res.ok || !data.profile) {
    throw new Error(data.error || 'Could not update profile');
  }
  return data.profile;
}

export async function registerPbfoKeyInBackend(payload: {
  bookId: string;
  title: string;
  authorName: string;
  priceUsd?: number;
  keyBase64: string;
}): Promise<void> {
  const res = await fetch('/api/pbfo/register', {
    method: 'POST',
    credentials: 'include',
    headers: getSessionHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = (await safeParseJson<{ registered?: boolean; error?: string }>(res)) || {};
  if (!res.ok || !data.registered) {
    throw new Error(data.error || 'Could not register .pbfo key in backend vault');
  }
}

