import { useState } from 'react';
import { Menu, Plus, User, X } from 'lucide-react';
import type { AuthUser, PageRoute } from '../types/publishing';

interface NavbarProps {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  user: AuthUser | null;
}

const NAV_ITEMS: Array<{ route: PageRoute; label: string }> = [
  { route: 'home', label: 'Home' },
  { route: 'category', label: 'Category' },
  { route: 'public', label: 'Public' },
  { route: 'top-authors', label: 'Top Authors' },
  { route: 'copyright', label: 'Copyright' },
];

export function Navbar({ activeRoute, onNavigate, user }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center shrink-0 cursor-pointer focus-visible:outline-2"
          aria-label="Calligr Home"
        >
          <img
            src="/assets/aistudio/Calligr-wordmark_d49deef9.png"
            alt="Calligr"
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain"
          />
        </button>

        {/* Zone 2: Single-line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-violet-900'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-violet-800"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Upload (+) & Account */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('upload')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Upload</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('account')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeRoute === 'account'
                ? 'border-violet-800 text-violet-900 bg-violet-50'
                : 'border-stone-300 text-zinc-800 bg-white hover:border-zinc-400'
            }`}
          >
            {user?.avatarUrl && user.provider !== 'temp' ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <User className="w-4 h-4 text-zinc-600" aria-hidden="true" />
            )}
            <span className="max-w-[120px] truncate">Account</span>
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-stone-300 text-zinc-800 bg-white cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                activeRoute === item.route
                  ? 'bg-violet-50 text-violet-900'
                  : 'text-zinc-700 hover:bg-stone-100'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-stone-200 flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleNav('upload')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-violet-800 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('account')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-zinc-800 bg-white border border-stone-300 rounded-lg cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>Account</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
