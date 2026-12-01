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

export interface BookFilters {
  q?: string;
  category?: string;
  access?: 'all' | 'public' | 'paid';
  format?: string;
  author?: string;
}

const TEMP_TOKEN_KEY = 'calligr_session_token';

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

  const res = await fetch(`/api/books?${params.toString()}`, {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Could not load documents');
  const data = (await res.json()) as { books: BookItem[] };
  return data.books;
}

export async function fetchBookDetail(
  bookId: string,
  unlockKey?: string
): Promise<{ book: BookItem; previewPages: string[]; canEmbedPdf: boolean }> {
  const headers = getSessionHeaders(unlockKey ? { 'x-unlock-key': unlockKey } : {});
  const res = await fetch(`/api/books/${encodeURIComponent(bookId)}`, {
    credentials: 'include',
    headers,
  });
  if (!res.ok) throw new Error('Could not load document details');
  return (await res.json()) as { book: BookItem; previewPages: string[]; canEmbedPdf: boolean };
}

export async function fetchCategories(): Promise<CategorySummary[]> {
  const res = await fetch('/api/categories', {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Could not load categories');
  const data = (await res.json()) as { categories: CategorySummary[] };
  return data.categories;
}

export async function fetchTopAuthors(): Promise<AuthorRanking[]> {
  const res = await fetch('/api/authors', {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Could not load top authors');
  const data = (await res.json()) as { authors: AuthorRanking[] };
  return data.authors;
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
  const res = await fetch('/api/auth/providers', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch OAuth configuration');
  return (await res.json()) as OAuthProvidersInfo;
}

export async function getOAuthAuthorizeUrl(
  provider: 'google' | 'github'
): Promise<{
  configured?: boolean;
  url?: string;
  error?: string;
  callbackUrl?: string;
  missingVars?: string[];
}> {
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
      error: `${provider === 'google' ? 'Google' : 'GitHub'} OAuth is not configured on this server yet.`,
      missingVars:
        provider === 'google'
          ? ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']
          : ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'],
      callbackUrl: 'https://calligr.cc.cd/auth/callback',
    };
  }
  return data;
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
  const res = await fetch(`/api/profiles/${encodeURIComponent(username)}`, {
    credentials: 'include',
    headers: getSessionHeaders(),
  });
  if (!res.ok) throw new Error('Profile not found');
  return (await res.json()) as ProfilePageResponse;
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

