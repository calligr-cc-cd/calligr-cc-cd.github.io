import { BookOpen, Lock, Star, Unlock } from 'lucide-react';
import type { BookItem } from '../types/publishing';
import { resolveBookCoverUrl } from '../utils/editorialCovers';

interface BookCardProps {
  book: BookItem;
  onOpen: (book: BookItem) => void;
  onOpenAuthor?: (username: string) => void;
}

export function BookCard({ book, onOpen, onOpenAuthor }: BookCardProps) {
  const coverSrc = resolveBookCoverUrl(book.coverUrl, book.presetCoverKey);
  const isPaid = book.visibility === 'paid';
  const authorSlug =
    book.authorUsername ||
    book.authorName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  return (
    <article
      onClick={() => onOpen(book)}
      className="group flex flex-col bg-white border border-stone-200 rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-stone-300 cursor-pointer"
    >
      {/* Cover Banner Preview */}
      <div className="relative aspect-[3/4] w-full bg-stone-100 overflow-hidden border-b border-stone-200">
        <img
          src={coverSrc}
          alt={`${book.title} cover`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      </div>

      {/* Editorial Metadata & Pricing */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs text-zinc-500 truncate">
            <span>{book.format}</span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">{book.pages} pages</span>
            <span aria-hidden="true"> · </span>
            <span>{book.category}</span>
          </p>

          <h3 className="text-lg font-semibold text-zinc-950 leading-snug line-clamp-2 group-hover:text-violet-900 transition-colors">
            {book.title}
          </h3>

          {onOpenAuthor ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAuthor(authorSlug);
              }}
              className="text-sm text-zinc-600 hover:text-violet-900 hover:underline truncate text-left cursor-pointer"
            >
              by {book.authorName}
            </button>
          ) : (
            <p className="text-sm text-zinc-600 truncate">by {book.authorName}</p>
          )}
        </div>

        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs font-medium">
          {/* Rating */}
          <div className="inline-flex items-center gap-1 text-zinc-800 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
            <span>{book.ratingAvg.toFixed(1)}</span>
            <span className="text-zinc-400">({book.ratingCount})</span>
          </div>

          {/* Paid vs Free Status Icon + Label */}
          {isPaid ? (
            <div
              className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                book.isUnlocked ? 'text-emerald-800' : 'text-violet-900'
              }`}
            >
              {book.isUnlocked ? (
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="tabular-nums">
                {book.isUnlocked ? `Unlocked · $${book.price.toFixed(2)}` : `$${book.price.toFixed(2)} · Paid`}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-emerald-800 whitespace-nowrap">
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Free · Public</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
