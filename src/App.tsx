import { useCallback, useEffect, useState } from 'react';
import { DocumentReaderModal } from './components/DocumentReaderModal';
import { Navbar } from './components/Navbar';
import { AccountPage } from './pages/AccountPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CopyrightPage } from './pages/CopyrightPage';
import { HomePage } from './pages/HomePage';
import { PublicLibraryPage } from './pages/PublicLibraryPage';
import { TopAuthorsPage } from './pages/TopAuthorsPage';
import { UploadStudioPage } from './pages/UploadStudioPage';
import { UserProfilePage } from './pages/UserProfilePage';
import { LegalPage } from './pages/LegalPage';
import {
  exchangeOAuthCode,
  fetchBooks,
  fetchCategories,
  fetchCurrentUser,
  saveSessionToken,
} from './services/calligrApi';
import type { AuthUser, BookItem, PageRoute } from './types/publishing';

function parseLocationRoute(): { route: PageRoute; profileUsername: string } {
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!path || path === 'home') return { route: 'home', profileUsername: '' };
  if (path === 'category') return { route: 'category', profileUsername: '' };
  if (path === 'public') return { route: 'public', profileUsername: '' };
  if (path === 'top-authors') return { route: 'top-authors', profileUsername: '' };
  if (path === 'copyright') return { route: 'copyright', profileUsername: '' };
  if (path === 'upload') return { route: 'upload', profileUsername: '' };
  if (path === 'account') return { route: 'account', profileUsername: '' };
  if (path === 'privacy') return { route: 'privacy', profileUsername: '' };
  if (path === 'terms') return { route: 'terms', profileUsername: '' };
  if (
    path === 'auth/callback' ||
    path === 'auth/callback/auth/callback' ||
    path === 'auth/google/callback' ||
    path === 'auth/github/callback' ||
    path === 'auth'
  ) {
    return { route: 'auth-callback', profileUsername: '' };
  }

  const cleanUsername = path.replace(/^@+/, '').split('/')[0];
  return { route: 'profile', profileUsername: cleanUsername };
}

export function App() {
  const initial = parseLocationRoute();
  const [activeRoute, setActiveRoute] = useState<PageRoute>(initial.route);
  const [profileUsername, setProfileUsername] = useState<string>(initial.profileUsername);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [categories, setCategories] = useState<string[]>([
    'Fiction & Novels',
    'Mystery & Thriller',
    'Fantasy & Sci-Fi',
    'Poetry & Essays',
    'History & Biography',
    'Academic & Research',
    'Short Stories',
  ]);
  const [loadingBooks, setLoadingBooks] = useState(true);

  // Discovery filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedAccess, setSelectedAccess] = useState<'all' | 'public' | 'paid'>('all');
  const [selectedFormat, setSelectedFormat] = useState('All');

  // Active Document Previewer
  const [activeBook, setActiveBook] = useState<BookItem | null>(null);

  const loadUser = useCallback(() => {
    fetchCurrentUser()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  const loadBooks = useCallback(() => {
    setLoadingBooks(true);
    fetchBooks({
      q: searchQuery,
      category: selectedCategory,
      access: selectedAccess,
      format: selectedFormat,
    })
      .then(setBooks)
      .catch(() => {})
      .finally(() => setLoadingBooks(false));
  }, [searchQuery, selectedCategory, selectedAccess, selectedFormat]);

  useEffect(() => {
    loadUser();
    fetchCategories()
      .then((list) => setCategories(list.map((c) => c.name)))
      .catch(() => {});
  }, [loadUser]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  // Sync browser back/forward navigation with /username and app routes
  useEffect(() => {
    const onPopState = () => {
      const next = parseLocationRoute();
      setActiveRoute(next.route);
      setProfileUsername(next.profileUsername);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen for OAuth popup postMessage completion or code-exchange bridge
  useEffect(() => {
    const isAllowedOrigin = (origin: string): boolean => {
      if (!origin) return false;
      if (origin === window.location.origin) return true;
      if (origin === 'https://calligr.cc.cd' || origin === 'https://www.calligr.cc.cd') {
        return true;
      }
      if (origin.endsWith('.run.app')) return true;
      if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
        return true;
      }
      return false;
    };

    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin || '';
      if (!isAllowedOrigin(origin)) {
        return;
      }

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        if (typeof event.data.sessionToken === 'string') {
          saveSessionToken(event.data.sessionToken);
        }
        loadUser();
        loadBooks();
        return;
      }

      if (event.data?.type === 'CALLIGR_OAUTH_CODE' && typeof event.data.code === 'string') {
        const result = await exchangeOAuthCode({
          code: event.data.code,
          state: typeof event.data.state === 'string' ? event.data.state : undefined,
          iss: typeof event.data.iss === 'string' ? event.data.iss : undefined,
        });

        try {
          if (event.source && 'postMessage' in event.source) {
            (event.source as Window).postMessage(
              {
                type: 'CALLIGR_OAUTH_EXCHANGE_DONE',
                ok: result.ok,
                error: result.error,
              },
              event.origin || '*'
            );
          }
        } catch {
          // Ignore popup reply errors
        }

        if (result.ok) {
          loadUser();
          loadBooks();
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadUser, loadBooks]);

  const handleNavigate = (route: PageRoute) => {
    const targetPath = route === 'home' ? '/' : `/${route}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setActiveRoute(route);
    setProfileUsername('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProfile = (username: string) => {
    const clean = username.replace(/^@+/, '').trim();
    if (!clean) return;
    const targetPath = `/${clean}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setProfileUsername(clean);
    setActiveRoute('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-zinc-900">
      <Navbar activeRoute={activeRoute} onNavigate={handleNavigate} user={user} />

      <main className="flex-1 pb-16">
        {activeRoute === 'home' && (
          <HomePage
            books={books}
            loading={loadingBooks}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            selectedAccess={selectedAccess}
            onAccessChange={setSelectedAccess}
            selectedFormat={selectedFormat}
            onFormatChange={setSelectedFormat}
            categories={categories}
            onOpenBook={setActiveBook}
            onOpenAuthor={handleOpenProfile}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'category' && (
          <CategoriesPage onOpenBook={setActiveBook} onOpenAuthor={handleOpenProfile} />
        )}

        {activeRoute === 'public' && (
          <PublicLibraryPage onOpenBook={setActiveBook} onOpenAuthor={handleOpenProfile} />
        )}

        {activeRoute === 'top-authors' && (
          <TopAuthorsPage onOpenBook={setActiveBook} onOpenAuthor={handleOpenProfile} />
        )}

        {activeRoute === 'copyright' && <CopyrightPage />}

        {activeRoute === 'upload' && (
          <UploadStudioPage
            user={user}
            categories={categories}
            onUploaded={() => loadBooks()}
            onNavigate={handleNavigate}
            onOpenBook={(book) => setActiveBook(book)}
          />
        )}

        {activeRoute === 'account' && (
          <AccountPage
            user={user}
            onAuthChanged={() => {
              loadUser();
              loadBooks();
            }}
            onNavigate={handleNavigate}
            onOpenBook={setActiveBook}
            onOpenProfile={handleOpenProfile}
          />
        )}

        {activeRoute === 'auth-callback' && (
          <AuthCallbackPage
            onAuthSuccess={() => {
              loadUser();
              loadBooks();
            }}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'profile' && profileUsername && (
          <UserProfilePage
            username={profileUsername}
            onOpenBook={setActiveBook}
            onOpenProfile={handleOpenProfile}
            onProfileUpdated={handleOpenProfile}
          />
        )}

        {activeRoute === 'privacy' && (
          <LegalPage mode="privacy" onNavigate={handleNavigate} />
        )}

        {activeRoute === 'terms' && (
          <LegalPage mode="terms" onNavigate={handleNavigate} />
        )}
      </main>

      {activeBook && (
        <DocumentReaderModal
          book={activeBook}
          user={user}
          onClose={() => setActiveBook(null)}
          onBookUpdated={loadBooks}
          onRequireLogin={() => {
            setActiveBook(null);
            handleNavigate('account');
          }}
          onOpenAuthor={handleOpenProfile}
        />
      )}
    </div>
  );
}

export default App;
