import { useEffect, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { fetchBooks } from '../services/calligrApi';
import type { BookItem } from '../types/publishing';
import { BookCard } from '../components/BookCard';

interface PublicLibraryPageProps {
  onOpenBook: (book: BookItem) => void;
  onOpenAuthor: (username: string) => void;
}

export function PublicLibraryPage({ onOpenBook, onOpenAuthor }: PublicLibraryPageProps) {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchBooks({ access: 'public', q: query, format })
      .then(setBooks)
      .finally(() => setLoading(false));
  }, [query, format]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-emerald-800">
            <BookOpen className="w-4 h-4" />
            <span>Open Access · /files/public</span>
          </div>
          <h1 className="text-4xl font-semibold text-zinc-950">Public Free Library</h1>
          <p className="text-base text-zinc-600">
            Every book, essay, and story listed here is free to preview in full and download immediately — no account or sign-in required.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search free works..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg bg-[#FAF9F6]"
            />
          </div>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            aria-label="Filter public archive by format"
            className="px-3 py-2 text-sm border border-stone-300 rounded-lg bg-[#FAF9F6] cursor-pointer"
          >
            <option value="All">All Formats</option>
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
            <option value="EPUB">EPUB</option>
            <option value="TXT">TXT</option>
            <option value="MD">MD</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-80 bg-white border border-stone-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
          No public free books matched your filter.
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
    </div>
  );
}
