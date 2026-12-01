import { useEffect, useState } from 'react';
import { Award, BookOpen, Download, Star } from 'lucide-react';
import { fetchBooks, fetchTopAuthors } from '../services/calligrApi';
import type { AuthorRanking, BookItem } from '../types/publishing';
import { BookCard } from '../components/BookCard';

interface TopAuthorsPageProps {
  onOpenBook: (book: BookItem) => void;
  onOpenAuthor: (username: string) => void;
}

export function TopAuthorsPage({ onOpenBook, onOpenAuthor }: TopAuthorsPageProps) {
  const [authors, setAuthors] = useState<AuthorRanking[]>([]);
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(null);
  const [authorBooks, setAuthorBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopAuthors()
      .then((list) => {
        setAuthors(list);
        if (list.length > 0) {
          setSelectedAuthor(list[0].authorName);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedAuthor) return;
    fetchBooks({ author: selectedAuthor }).then(setAuthorBooks);
  }, [selectedAuthor]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
          Editorial Honor Roll
        </p>
        <h1 className="text-4xl font-semibold text-zinc-950">Top Authors &amp; Highest Rated</h1>
        <p className="text-base text-zinc-600">
          Ranked by verified reader ratings and total readership downloads across public and paid editions.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-white border border-stone-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Authors Leaderboard */}
          <div className="lg:col-span-5 space-y-3">
            {authors.map((author, idx) => {
              const active = selectedAuthor === author.authorName;
              return (
                <button
                  key={author.authorName}
                  type="button"
                  onClick={() => setSelectedAuthor(author.authorName)}
                  className={`w-full text-left p-5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    active
                      ? 'bg-violet-50/70 border-violet-700'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-stone-100 border border-stone-200 inline-flex items-center justify-center text-xs font-semibold text-zinc-800 tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-lg font-semibold text-zinc-950 truncate">
                        {author.authorName}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 tabular-nums shrink-0">
                      <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                      {author.avgRating.toFixed(2)}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-600 truncate">
                    Featured: <span className="text-zinc-900">{author.featuredTitle}</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-zinc-500 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {author.booksCount} {author.booksCount === 1 ? 'book' : 'books'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" />
                      {author.totalDownloads.toLocaleString()} downloads
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      {author.categories[0]}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Author Bibliography */}
          <div className="lg:col-span-7 space-y-5">
            {selectedAuthor && (
              <>
                <div className="border-b border-stone-200 pb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-2xl font-semibold text-zinc-950">
                    Works by {selectedAuthor}
                  </h2>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {authorBooks.length} {authorBooks.length === 1 ? 'edition' : 'editions'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const matched = authors.find((a) => a.authorName === selectedAuthor);
                        const slug =
                          matched?.authorUsername ||
                          selectedAuthor
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/(^-|-$)/g, '');
                        onOpenAuthor(slug);
                      }}
                      className="text-xs font-medium text-violet-900 hover:underline cursor-pointer"
                    >
                      View /{authors.find((a) => a.authorName === selectedAuthor)?.authorUsername || selectedAuthor.toLowerCase().replace(/[^a-z0-9]+/g, '-')} Profile
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {authorBooks.map((book) => (
                    <BookCard
                      key={book.id}
                      book={book}
                      onOpen={onOpenBook}
                      onOpenAuthor={onOpenAuthor}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
