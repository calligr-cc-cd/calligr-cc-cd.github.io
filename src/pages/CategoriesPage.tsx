import { useEffect, useState } from 'react';
import { ArrowRight, FolderOpen } from 'lucide-react';
import { fetchBooks, fetchCategories } from '../services/calligrApi';
import type { BookItem, CategorySummary } from '../types/publishing';
import { BookCard } from '../components/BookCard';

interface CategoriesPageProps {
  onOpenBook: (book: BookItem) => void;
  onOpenAuthor: (username: string) => void;
}

export function CategoriesPage({ onOpenBook, onOpenAuthor }: CategoriesPageProps) {
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [books, setBooks] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchBooks({ category: activeCategory })
      .then(setBooks)
      .finally(() => setLoading(false));
  }, [activeCategory]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
          Curated Shelves
        </p>
        <h1 className="text-4xl font-semibold text-zinc-950">Browse by Category</h1>
        <p className="text-base text-zinc-600">
          Explore every genre hosted in the Calligr catalog, from open public essays to protected long-form novels.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const isSelected = activeCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() =>
                setActiveCategory((prev) => (prev === cat.name ? 'All' : cat.name))
              }
              className={`text-left p-6 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-violet-50/70 border-violet-700'
                  : 'bg-white border-stone-200 hover:border-stone-300'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <FolderOpen
                    className={`w-5 h-5 ${isSelected ? 'text-violet-800' : 'text-zinc-500'}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {cat.totalCount} {cat.totalCount === 1 ? 'work' : 'works'}
                  </span>
                </div>
                <h2 className="text-2xl font-semibold text-zinc-950">{cat.name}</h2>
                <p className="text-sm text-zinc-600 leading-relaxed">{cat.description}</p>
              </div>

              <div className="pt-3 border-t border-stone-200/80 flex items-center justify-between text-xs text-zinc-600">
                <span className="tabular-nums">
                  {cat.publicCount} Public · {cat.paidCount} Paid
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-violet-900">
                  <span>{isSelected ? 'Showing Shelf' : 'View Shelf'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-5 pt-4 border-t border-stone-200">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold text-zinc-950">
            {activeCategory === 'All' ? 'All Categorized Works' : activeCategory}
          </h2>
          {activeCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setActiveCategory('All')}
              className="text-xs font-medium text-violet-900 hover:underline cursor-pointer"
            >
              Show All Categories
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 bg-white border border-stone-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-xl p-10 text-center text-sm text-zinc-600">
            No publications in this category yet. Upload the first manuscript in this genre.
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
    </div>
  );
}
