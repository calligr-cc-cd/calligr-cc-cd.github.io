import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Plus,
  Star,
  Unlock,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  fetchAccountLibrary,
  fetchMyProfile,
  fetchOAuthProviders,
  getOAuthAuthorizeUrl,
  loginAsTempUser,
  logoutUser,
  updateMyProfile,
} from '../services/calligrApi';
import type {
  AccountLibraryResponse,
  AuthUser,
  BookItem,
  OAuthProvidersInfo,
  PageRoute,
  UserProfile,
} from '../types/publishing';
import { HERO_BANNER_IMAGE, resolveBookCoverUrl } from '../utils/editorialCovers';
import { BookCard } from '../components/BookCard';

interface AccountPageProps {
  user: AuthUser | null;
  onAuthChanged: () => void;
  onNavigate: (route: PageRoute) => void;
  onOpenBook: (book: BookItem) => void;
  onOpenProfile: (username: string) => void;
}

type AccountTab = 'all' | 'top' | 'keys' | 'unlocked' | 'about';

export function AccountPage({
  user,
  onAuthChanged,
  onNavigate,
  onOpenBook,
  onOpenProfile,
}: AccountPageProps) {
  const [providers, setProviders] = useState<OAuthProvidersInfo | null>(null);
  const [library, setLibrary] = useState<AccountLibraryResponse | null>(null);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState('');
  const [configGuide, setConfigGuide] = useState<{
    provider: string;
    callbackUrl: string;
    missingVars: string[];
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AccountTab>('all');

  // Inline Profile Editor state (same as /username)
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editX, setEditX] = useState('');
  const [editFacebook, setEditFacebook] = useState('');
  const [editGithub, setEditGithub] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    fetchOAuthProviders()
      .then(setProviders)
      .catch(() => {});
  }, []);

  const syncProfileForm = (profile: UserProfile) => {
    setMyProfile(profile);
    setEditUsername(profile.username);
    setEditDisplayName(profile.displayName);
    setEditBio(profile.bio);
    setEditLocation(profile.location);
    setEditWebsite(profile.websiteUrl);
    setEditX(profile.xUrl);
    setEditFacebook(profile.facebookUrl);
    setEditGithub(profile.githubUrl);
  };

  useEffect(() => {
    if (!user) {
      setLibrary(null);
      setMyProfile(null);
      return;
    }
    fetchAccountLibrary()
      .then(setLibrary)
      .catch(() => {});
    fetchMyProfile()
      .then(syncProfileForm)
      .catch(() => {});
  }, [user]);

  const handleOAuthConnect = async (provider: 'google' | 'github') => {
    setAuthError('');
    setConfigGuide(null);

    try {
      const result = await getOAuthAuthorizeUrl(provider);
      if (!result.url) {
        if (!result.staticHost && result.missingVars && result.missingVars.length > 0) {
          setConfigGuide({
            provider: provider === 'google' ? 'Google' : 'GitHub',
            callbackUrl: result.callbackUrl || '',
            missingVars: result.missingVars,
          });
        }
        setAuthError(result.error || `${provider} OAuth is not configured yet.`);
        return;
      }

      const popup = window.open(
        result.url,
        'calligr_oauth_popup',
        'width=600,height=700'
      );
      if (!popup) {
        setAuthError('Popup was blocked. Please allow popups for Calligr to sign in.');
      }
    } catch {
      setAuthError(
        'OAuth credentials are not configured yet. You can continue instantly with @temp-user below.'
      );
    }
  };

  const handleTempUserLogin = async () => {
    setAuthError('');
    setConfigGuide(null);
    try {
      await loginAsTempUser();
      onAuthChanged();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not sign in as @temp-user');
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    onAuthChanged();
  };

  const handleCopyKey = async (id: string, key: string) => {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard fallback
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const formData = new FormData();
      formData.append('username', editUsername.trim());
      formData.append('displayName', editDisplayName.trim());
      formData.append('bio', editBio.trim());
      formData.append('location', editLocation.trim());
      formData.append('websiteUrl', editWebsite.trim());
      formData.append('xUrl', editX.trim());
      formData.append('facebookUrl', editFacebook.trim());
      formData.append('githubUrl', editGithub.trim());
      if (avatarFile) formData.append('avatar', avatarFile);
      if (bannerFile) formData.append('banner', bannerFile);

      const updated = await updateMyProfile(formData);
      syncProfileForm(updated);
      setEditing(false);
      setAvatarFile(null);
      setBannerFile(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  if (!user || user.provider === 'temp') {
    const isTempActive = user?.provider === 'temp';

    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 space-y-8">
          <div className="text-center space-y-3">
            <img
              src="/assets/aistudio/calligr-logo_0276d80d.png"
              alt="Calligr logo"
              referrerPolicy="no-referrer"
              className="w-12 h-12 mx-auto object-contain"
            />
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-violet-900">
              <Globe className="w-3.5 h-3.5" />
              <span>{providers?.domain || 'calligr.cc.cd'}</span>
            </div>
            <h1 className="text-3xl font-semibold text-zinc-950">Login Account</h1>
            <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
              {providers?.description || 'Write it. Publish it. Own it. Trade it.'}
            </p>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Sign in with your Google or GitHub account on{' '}
              <strong className="text-zinc-900">calligr.cc.cd</strong> to publish manuscripts, auto-lock paid books, and manage your <code className="font-mono text-xs">/username</code> profile. Public downloads do not require login.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleOAuthConnect('google')}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-zinc-900 bg-white hover:bg-stone-50 border border-stone-300 rounded-xl transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={() => handleOAuthConnect('github')}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 .5C5.37.5 0 5.78 0 12.29c0 5.21 3.43 9.63 8.21 11.19.6.11.82-.26.82-.57v-2.02c-3.34.71-4.04-1.59-4.04-1.59-.55-1.36-1.34-1.72-1.34-1.72-1.09-.73.08-.72.08-.72 1.21.08 1.84 1.22 1.84 1.22 1.07 1.81 2.81 1.29 3.5.99.11-.76.42-1.29.76-1.59-2.67-.3-5.47-1.31-5.47-5.84 0-1.29.47-2.34 1.24-3.17-.12-.3-.54-1.52.12-3.16 0 0 1.01-.32 3.3 1.21a11.6 11.6 0 0 1 6 0c2.29-1.53 3.3-1.21 3.3-1.21.66 1.64.24 2.86.12 3.16.77.83 1.24 1.88 1.24 3.17 0 4.54-2.81 5.54-5.49 5.83.43.37.82 1.1.82 2.22v3.29c0 .32.22.69.83.57C20.57 21.92 24 17.5 24 12.29 24 5.78 18.63.5 12 .5z" />
              </svg>
              <span>Continue with GitHub</span>
            </button>

            <div className="pt-2">
              {isTempActive ? (
                <div className="p-3.5 rounded-xl border border-stone-200 bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-700">
                    Temp <code className="font-mono text-violet-900">@temp-user</code> session active
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenProfile('temp-user')}
                      className="font-medium text-violet-900 hover:underline cursor-pointer"
                    >
                      Open /temp-user
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="font-medium text-zinc-600 hover:text-zinc-950 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleTempUserLogin}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-violet-900 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Continue as Temp User (@temp-user)</span>
                </button>
              )}
            </div>
          </div>

          {authError && (
            <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-xs text-amber-950 space-y-2">
              <p className="font-semibold">{authError}</p>
              {configGuide && (
                <div className="space-y-1.5 text-zinc-700">
                  <p>
                    Set <code className="font-mono">{configGuide.missingVars.join(', ')}</code> in your environment and register these {configGuide.provider} OAuth settings:
                  </p>
                  <div className="font-mono text-[11px] bg-white px-2.5 py-2 rounded border border-amber-200 space-y-1 break-all">
                    <p>Application Name: {providers?.appName || 'Calligr'}</p>
                    <p>Homepage URL: {providers?.homepageUrl || 'https://calligr.cc.cd'}</p>
                    <p>Description: {providers?.description || 'Write it. Publish it. Own it. Trade it.'}</p>
                    <p>Callback URL: {configGuide.callbackUrl || 'https://calligr.cc.cd/auth/callback'}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-stone-200 text-center text-xs text-zinc-500 space-y-1">
            <p>
              {providers?.appName || 'Calligr'} · {providers?.homepageUrl || 'https://calligr.cc.cd'} · Callback:{' '}
              <code className="font-mono">{providers?.oauthCallbackUrl || 'https://calligr.cc.cd/auth/callback'}</code>
            </p>
            <p>Need help? Contact support-calligr@v.cd</p>
          </div>
        </div>
      </div>
    );
  }

  const displayName = myProfile?.displayName || user.name;
  const usernameSlug = myProfile?.username || 'calligr';
  const avatarSrc = myProfile?.avatarUrl || user.avatarUrl;
  const bannerSrc = myProfile?.bannerUrl
    ? myProfile.bannerUrl
    : myProfile?.presetBannerKey
      ? resolveBookCoverUrl(undefined, myProfile.presetBannerKey)
      : HERO_BANNER_IMAGE;

  const publishedBooks = library?.publishedBooks || [];
  const unlockedBooks = library?.unlockedBooks || [];
  const topBooks = [...publishedBooks]
    .sort((a, b) => {
      if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
      return b.downloads - a.downloads;
    })
    .slice(0, 4);

  const avgRating =
    publishedBooks.length > 0
      ? Number(
          (
            publishedBooks.reduce((acc, b) => acc + b.ratingAvg, 0) / publishedBooks.length
          ).toFixed(2)
        )
      : 5.0;

  const keyVaultBooks = [
    ...publishedBooks.filter((b) => Boolean(b.unlockKey)),
    ...unlockedBooks.filter((b) => !publishedBooks.some((p) => p.id === b.id)),
  ];

  const joinedFormatted = myProfile?.joinedAt
    ? new Date(myProfile.joinedAt).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : 'November 2026';

  const socialLinks = [
    { label: 'Website', url: myProfile?.websiteUrl || 'https://calligr.cc.cd' },
    { label: 'X / Twitter', url: myProfile?.xUrl || '' },
    { label: 'Facebook', url: myProfile?.facebookUrl || '' },
    { label: 'GitHub', url: myProfile?.githubUrl || '' },
  ].filter((item) => item.url && item.url.trim().length > 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* X / Facebook-style Account Banner & Identity Card */}
      <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        {/* Profile Banner */}
        <div className="relative h-48 sm:h-64 w-full bg-stone-100 border-b border-stone-200 overflow-hidden">
          <img
            src={bannerSrc}
            alt={`${displayName} account banner`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </div>

        {/* Identity Row */}
        <div className="px-6 sm:px-8 pb-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex items-end gap-4">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white bg-white shadow-sm shrink-0"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-violet-900 text-white flex items-center justify-center font-editorial text-4xl font-semibold shadow-sm shrink-0">
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="pb-1 space-y-0.5 bg-white/90 sm:bg-transparent px-2 sm:px-0 rounded">
                <h1 className="text-2xl sm:text-4xl font-semibold text-zinc-950 leading-tight">
                  {displayName}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-600">
                  <span className="font-mono text-violet-900">
                    Calligr.cc.cd/{usernameSlug}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    {user.provider === 'google'
                      ? 'Google'
                      : user.provider === 'github'
                        ? 'GitHub'
                        : 'Temp @temp-user'}
                  </span>
                </p>
              </div>
            </div>

            {/* Action Cluster */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenProfile(usernameSlug)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-violet-900 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>/{usernameSlug}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload Book</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Bio & Social Media Links */}
          <div className="mt-5 space-y-4">
            <p className="text-sm sm:text-base text-zinc-700 leading-relaxed max-w-3xl">
              {myProfile?.bio ||
                'Author and reader on Calligr. Publishing stories, essays, and editions.'}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-600">
              {myProfile?.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{myProfile.location}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                <span>Joined {joinedFormatted}</span>
              </span>
              {socialLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.url.startsWith('http') ? link.url : `https://${link.url}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-violet-900 hover:underline"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>

          {/* 4-Column Creator Metrics Strip */}
          <div className="mt-6 pt-5 border-t border-stone-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-zinc-500">Published Books &amp; Docs</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5">
                {library?.stats.publishedCount ?? 0}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Author Rating</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{avgRating.toFixed(2)}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Total Reader Downloads</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <Download className="w-4 h-4 text-zinc-400" />
                <span>{(library?.stats.totalDownloads ?? 0).toLocaleString()}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Paid Revenue Estimate</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5">
                ${(library?.stats.estimatedEarnings ?? 0).toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Account / Profile Navigation Tabs */}
        <div className="px-6 sm:px-8 border-t border-stone-200 flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'all', label: `All Books (${publishedBooks.length})` },
              { id: 'top', label: `Top Books (${topBooks.length})` },
              { id: 'keys', label: `Keys & Vault (${keyVaultBooks.length})` },
              { id: 'unlocked', label: `Unlocked Library (${unlockedBooks.length})` },
              { id: 'about', label: 'About & Socials' },
            ] as Array<{ id: AccountTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-3.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active ? 'text-violet-900' : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-violet-800"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Tab Content */}
      {activeTab === 'all' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-zinc-950">
              All Published Books &amp; Docs
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="text-xs font-medium text-violet-900 hover:underline cursor-pointer"
            >
              + Upload New Manuscript
            </button>
          </div>
          {publishedBooks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm text-zinc-600">
                You have not published any documents yet. Upload your first story or book to build your shelf.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
              >
                Upload Your First Manuscript
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {publishedBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpen={onOpenBook}
                  onOpenAuthor={onOpenProfile}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'top' && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-zinc-950">Top Rated Books</h2>
          {topBooks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
              Publish a book to see your highest-rated works featured here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onOpenBook(book)}
                  className="text-left bg-white border border-stone-200 hover:border-stone-300 rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
                >
                  <img
                    src={resolveBookCoverUrl(book.coverUrl, book.presetCoverKey)}
                    alt={book.title}
                    referrerPolicy="no-referrer"
                    className="w-16 h-22 object-cover rounded-lg border border-stone-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs text-zinc-500 truncate">
                      {book.format} · {book.pages} pages · {book.category}
                    </p>
                    <h3 className="text-lg font-semibold text-zinc-950 truncate">{book.title}</h3>
                    <div className="flex items-center gap-4 text-xs font-medium pt-1">
                      <span className="inline-flex items-center gap-1 text-zinc-800 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {book.ratingAvg.toFixed(1)} ({book.ratingCount})
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-500 tabular-nums">
                        <Download className="w-3.5 h-3.5" />
                        {book.downloads.toLocaleString()}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 ${
                          book.visibility === 'paid' ? 'text-violet-900' : 'text-emerald-800'
                        }`}
                      >
                        {book.visibility === 'paid' ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>${book.price.toFixed(2)}</span>
                          </>
                        ) : (
                          <>
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Free</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'keys' && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-zinc-950">
            Unlock Keys &amp; Protected Vault (/files/paid)
          </h2>
          {keyVaultBooks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
              No paid or locked editions in your vault yet. When you upload or purchase a paid book, its random Unlock Key and Key PDF appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {keyVaultBooks.map((book) => (
                <div
                  key={book.id}
                  className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className="text-lg font-semibold text-zinc-950 hover:text-violet-900 text-left cursor-pointer"
                    >
                      {book.title}
                    </button>
                    <p className="text-xs text-zinc-500">
                      {book.category} · {book.format} · {book.storageLocation} ·{' '}
                      <span className="tabular-nums">{book.downloads} downloads</span>
                    </p>
                  </div>

                  {book.unlockKey && (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FAF9F6] border border-stone-300 rounded-lg text-xs font-mono">
                        <KeyRound className="w-3.5 h-3.5 text-violet-800" />
                        <span>{book.unlockKey}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyKey(book.id, book.unlockKey!)}
                          className="text-violet-800 cursor-pointer"
                          aria-label="Copy book unlock key"
                        >
                          {copiedId === book.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      {book.keyPdfUrl && (
                        <a
                          href={book.keyPdfUrl}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-900 bg-violet-50 border border-violet-200 rounded-lg hover:bg-violet-100"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Key PDF</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'unlocked' && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-zinc-950">Unlocked Paid Library</h2>
          {unlockedBooks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
              You have not purchased or unlocked any paid books yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {unlockedBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpen={onOpenBook}
                  onOpenAuthor={onOpenProfile}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'about' && (
        <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold text-zinc-950">Account &amp; Biography</h2>
            <p className="text-sm text-zinc-700 leading-relaxed">
              {myProfile?.bio ||
                'Author and reader on Calligr. Publishing stories, essays, and editions.'}
            </p>
            <p className="text-xs text-zinc-500 pt-2">
              Email: {user.email || 'support-calligr@v.cd'} · Public URL: Calligr.cc.cd/{usernameSlug}
            </p>
          </div>
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold text-zinc-950">Links &amp; Social Media</h2>
            {socialLinks.length === 0 ? (
              <p className="text-sm text-zinc-500">No external social links listed yet.</p>
            ) : (
              <ul className="divide-y divide-stone-100 border-y border-stone-200">
                {socialLinks.map((item) => (
                  <li
                    key={item.label}
                    className="py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <span className="font-medium text-zinc-700">{item.label}</span>
                    <a
                      href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-violet-900 hover:underline truncate max-w-[260px]"
                    >
                      {item.url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Edit Profile Modal (matches /username editor) */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit account profile"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-xl bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-2xl font-semibold text-zinc-950">Edit Profile &amp; Links</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-stone-200 text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">
                  Username (/username)
                </label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Display Name</label>
                <input
                  type="text"
                  required
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Bio</label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Location</label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  placeholder="City, Country"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Website Link</label>
                <input
                  type="text"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder="https://calligr.cc.cd"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">
                  X (Twitter) URL
                </label>
                <input
                  type="text"
                  value={editX}
                  onChange={(e) => setEditX(e.target.value)}
                  placeholder="https://x.com/username"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Facebook URL</label>
                <input
                  type="text"
                  value={editFacebook}
                  onChange={(e) => setEditFacebook(e.target.value)}
                  placeholder="https://facebook.com/..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">GitHub URL</label>
                <input
                  type="text"
                  value={editGithub}
                  onChange={(e) => setEditGithub(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Profile Photo</label>
                <label className="flex items-center gap-2 px-3 py-2 text-xs border border-stone-300 rounded-lg bg-[#FAF9F6] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-violet-800" />
                  <span className="truncate">
                    {avatarFile ? avatarFile.name : 'Upload avatar image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setAvatarFile(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">Banner Image</label>
                <label className="flex items-center gap-2 px-3 py-2 text-xs border border-stone-300 rounded-lg bg-[#FAF9F6] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-violet-800" />
                  <span className="truncate">
                    {bannerFile ? bannerFile.name : 'Upload banner image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setBannerFile(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {saveError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {saveError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-200">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 text-sm font-medium text-zinc-700 bg-stone-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
