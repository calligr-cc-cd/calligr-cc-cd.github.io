import { Search } from 'lucide-react';
import type { BookItem, PageRoute } from '../types/publishing';
import { HERO_BANNER_IMAGE } from '../utils/editorialCovers';
import { BookCard } from '../components/BookCard';

interface HomePageProps {
  books: BookItem[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  selectedAccess: 'all' | 'public' | 'paid';
  onAccessChange: (access: 'all' | 'public' | 'paid') => void;
  selectedFormat: string;
  onFormatChange: (fmt: string) => void;
  categories: string[];
  onOpenBook: (book: BookItem) => void;
  onOpenAuthor: (username: string) => void;
  onNavigate: (route: PageRoute) => void;
}

const FORMAT_OPTIONS = ['All', 'PDF', 'DOCX', 'DOC', 'EPUB', 'TXT', 'MD'];

export function HomePage({
  books,
  loading,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedAccess,
  onAccessChange,
  selectedFormat,
  onFormatChange,
  categories,
  onOpenBook,
  onOpenAuthor,
  onNavigate,
}: HomePageProps) {
  return (
    <div className="space-y-12">
      {/* Editorial Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
              Calligr · calligr.cc.cd
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold text-zinc-950 leading-[1.1] tracking-tight">
              Write it. Publish it. Own it. Trade it.
            </h1>
            <p className="text-base text-zinc-600 leading-relaxed max-w-xl">
              Upload novels, essays, and manuscripts in PDF, DOCX, EPUB, or plain text. Share public editions freely without sign-in barriers, or lock paid works automatically with downloadable unlock key certificates.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="px-5 py-3 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors cursor-pointer"
              >
                Publish a Document
              </button>
              <button
                type="button"
                onClick={() => onNavigate('public')}
                className="px-5 py-3 text-sm font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/60 border border-stone-300 rounded-lg transition-colors cursor-pointer"
              >
                Browse Public Free Archive
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[380px] bg-stone-100">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Open literary manuscript and violet ink bottle on walnut desk"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          </div>
        </div>
      </section>

      {/* Full Discovery Browser + Search Bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <h2 className="text-2xl font-semibold text-zinc-950">Browse Catalog</h2>
            <p className="text-xs text-zinc-500 tabular-nums">
              Showing {books.length} {books.length === 1 ? 'publication' : 'publications'}
            </p>
          </div>

          {/* Search + Category + Public/Paid + Doc Format */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search books, stories, or authors..."
                aria-label="Search documents"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
              />
            </div>

            <div className="lg:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value)}
                aria-label="Filter by category"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg text-zinc-900 cursor-pointer"
              >
                <option value="All">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={selectedAccess}
                onChange={(e) =>
                  onAccessChange(e.target.value as 'all' | 'public' | 'paid')
                }
                aria-label="Filter by public or paid"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg text-zinc-900 cursor-pointer"
              >
                <option value="all">Public &amp; Paid</option>
                <option value="public">Public (Free)</option>
                <option value="paid">Paid Editions</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={selectedFormat}
                onChange={(e) => onFormatChange(e.target.value)}
                aria-label="Filter by document format"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg text-zinc-900 cursor-pointer"
              >
                {FORMAT_OPTIONS.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt === 'All' ? 'All Formats' : fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Document Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-96 bg-white border border-stone-200 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-12 text-center space-y-3">
            <h3 className="text-xl font-semibold text-zinc-900">
              No matching publications found
            </h3>
            <p className="text-sm text-zinc-600 max-w-md mx-auto">
              Try clearing one of your search filters or switching document format to browse the full Calligr catalog.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryChange('All');
                onAccessChange('all');
                onFormatChange('All');
              }}
              className="px-4 py-2 text-sm font-medium text-violet-900 bg-violet-50 border border-violet-200 rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onOpen={onOpenBook}
                onOpenAuthor={onOpenAuthor}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
