import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { fetchUserProfile, updateMyProfile } from '../services/calligrApi';
import type { BookItem, ProfilePageResponse } from '../types/publishing';
import { HERO_BANNER_IMAGE, resolveBookCoverUrl } from '../utils/editorialCovers';
import { BookCard } from '../components/BookCard';

interface UserProfilePageProps {
  username: string;
  onOpenBook: (book: BookItem) => void;
  onOpenProfile: (username: string) => void;
  onProfileUpdated?: (newUsername: string) => void;
}

type ProfileTab = 'all' | 'top' | 'public' | 'paid' | 'about';

export function UserProfilePage({
  username,
  onOpenBook,
  onOpenProfile,
  onProfileUpdated,
}: UserProfilePageProps) {
  const [data, setData] = useState<ProfilePageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<ProfileTab>('all');
  const [copiedLink, setCopiedLink] = useState(false);

  // Edit profile state (only when viewing own profile)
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

  const loadProfile = async (slug: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchUserProfile(slug);
      setData(res);
      setEditUsername(res.profile.username);
      setEditDisplayName(res.profile.displayName);
      setEditBio(res.profile.bio);
      setEditLocation(res.profile.location);
      setEditWebsite(res.profile.websiteUrl);
      setEditX(res.profile.xUrl);
      setEditFacebook(res.profile.facebookUrl);
      setEditGithub(res.profile.githubUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Author profile not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile(username);
  }, [username]);

  const handleCopyProfileLink = async () => {
    const shareUrl = `${window.location.origin}/${data?.profile.username || username}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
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
      setEditing(false);
      setAvatarFile(null);
      setBannerFile(null);
      if (updated.username !== username && onProfileUpdated) {
        onProfileUpdated(updated.username);
      } else {
        await loadProfile(updated.username);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-64 bg-white border border-stone-200 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-80 bg-white border border-stone-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-4">
          <h1 className="text-3xl font-semibold text-zinc-950">Profile not found</h1>
          <p className="text-sm text-zinc-600">
            No Calligr author or reader page exists at <code className="font-mono">/{username}</code> yet.
          </p>
        </div>
      </div>
    );
  }

  const { profile, isOwnProfile, stats, topBooks, allBooks } = data;
  const bannerSrc = profile.bannerUrl
    ? profile.bannerUrl
    : profile.presetBannerKey
      ? resolveBookCoverUrl(undefined, profile.presetBannerKey)
      : HERO_BANNER_IMAGE;

  const displayedBooks =
    activeTab === 'top'
      ? topBooks
      : activeTab === 'public'
        ? allBooks.filter((b) => b.visibility === 'public')
        : activeTab === 'paid'
          ? allBooks.filter((b) => b.visibility === 'paid')
          : allBooks;

  const joinedFormatted = new Date(profile.joinedAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const socialLinks = [
    { label: 'Website', url: profile.websiteUrl },
    { label: 'X / Twitter', url: profile.xUrl },
    { label: 'Facebook', url: profile.facebookUrl },
    { label: 'GitHub', url: profile.githubUrl },
  ].filter((item) => item.url && item.url.trim().length > 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* X / Facebook-style Creator Profile Card */}
      <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        {/* Profile Banner Image */}
        <div className="relative h-48 sm:h-64 w-full bg-stone-100 border-b border-stone-200 overflow-hidden">
          <img
            src={bannerSrc}
            alt={`${profile.displayName} profile banner`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        </div>

        {/* Profile Identity & Actions */}
        <div className="px-6 sm:px-8 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex items-end gap-4">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white bg-white shadow-sm shrink-0"
                />
              ) : (
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white bg-violet-900 text-white flex items-center justify-center font-editorial text-4xl font-semibold shadow-sm shrink-0">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="pb-1 space-y-0.5 bg-white/90 sm:bg-transparent px-2 sm:px-0 rounded">
                <h1 className="text-2xl sm:text-4xl font-semibold text-zinc-950 leading-tight">
                  {profile.displayName}
                </h1>
                <p className="text-sm font-mono text-violet-900">
                  Calligr.cc.cd/{profile.username}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyProfileLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Copied' : `/${profile.username}`}</span>
              </button>

              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              )}
            </div>
          </div>

          {/* Bio & Metadata */}
          <div className="mt-5 space-y-4">
            <p className="text-sm sm:text-base text-zinc-700 leading-relaxed max-w-3xl">
              {profile.bio}
            </p>

            {/* Location, Joined, Links & Social Media */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-600">
              {profile.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{profile.location}</span>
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

          {/* Stats Strip (Books & Docs focused instead of videos) */}
          <div className="mt-6 pt-5 border-t border-stone-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-zinc-500">Published Books &amp; Docs</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5">
                {stats.totalBooks}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Author Rating</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span>{stats.avgRating.toFixed(2)}</span>
                <span className="text-xs font-normal text-zinc-500">
                  ({stats.totalReviews})
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Total Reader Downloads</p>
              <p className="text-xl font-semibold text-zinc-950 tabular-nums mt-0.5 inline-flex items-center gap-1.5">
                <Download className="w-4 h-4 text-zinc-400" />
                <span>{stats.totalDownloads.toLocaleString()}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Catalog Access</p>
              <p className="text-sm font-medium text-zinc-900 tabular-nums mt-1.5">
                <span className="text-emerald-800">{stats.publicBooks} Public</span>
                <span className="text-zinc-400"> · </span>
                <span className="text-violet-900">{stats.paidBooks} Paid</span>
              </p>
            </div>
          </div>
        </div>

        {/* Profile Navigation Tabs */}
        <div className="px-6 sm:px-8 border-t border-stone-200 flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'all', label: `All Books (${allBooks.length})` },
              { id: 'top', label: `Top Books (${topBooks.length})` },
              { id: 'public', label: `Public Free (${stats.publicBooks})` },
              { id: 'paid', label: `Paid Editions (${stats.paidBooks})` },
              { id: 'about', label: 'About & Socials' },
            ] as Array<{ id: ProfileTab; label: string }>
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

      {/* Top Rated Highlight Strip when viewing All Books */}
      {activeTab === 'all' && topBooks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-zinc-950">
              Top Rated Books by {profile.displayName}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('top')}
              className="text-xs font-medium text-violet-900 hover:underline cursor-pointer"
            >
              View Top Ranking
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topBooks.slice(0, 2).map((book) => (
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
        </section>
      )}

      {/* Main Books & Docs Feed or About Section */}
      {activeTab === 'about' ? (
        <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold text-zinc-950">Author Biography</h2>
            <p className="text-sm text-zinc-700 leading-relaxed">{profile.bio}</p>
            <p className="text-xs text-zinc-500 pt-2">
              © 2026 {profile.displayName}. All Rights Reserved. Published and protected via CALLIGR.
            </p>
          </div>
          <div className="space-y-3">
            <h2 className="text-2xl font-semibold text-zinc-950">Links &amp; Social Media</h2>
            {socialLinks.length === 0 ? (
              <p className="text-sm text-zinc-500">No external social links listed yet.</p>
            ) : (
              <ul className="divide-y divide-stone-100 border-y border-stone-200">
                {socialLinks.map((item) => (
                  <li key={item.label} className="py-3 flex items-center justify-between gap-4 text-sm">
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
      ) : (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold text-zinc-950">
            {activeTab === 'top'
              ? 'Top Rated Publications'
              : activeTab === 'public'
                ? 'Public Free Docs'
                : activeTab === 'paid'
                  ? 'Protected Paid Editions'
                  : 'All Published Books & Docs'}
          </h2>
          {displayedBooks.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
              No documents published in this section yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {displayedBooks.map((book) => (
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

      {/* Edit Profile Modal (Owner Only) */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit profile"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-xl bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-2xl font-semibold text-zinc-950">Edit Public Profile</h2>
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
                <label className="block text-xs font-semibold text-zinc-800">
                  Display Name
                </label>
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
                <label className="block text-xs font-semibold text-zinc-800">X (Twitter) URL</label>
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
                <label className="block text-xs font-semibold text-zinc-800">
                  Profile Photo
                </label>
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
                <label className="block text-xs font-semibold text-zinc-800">
                  Banner Image
                </label>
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
