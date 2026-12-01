import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Star,
  Unlock,
  X,
} from 'lucide-react';
import {
  fetchBookDetail,
  purchasePaidBook,
  rateBook,
  unlockBookWithKey,
} from '../services/calligrApi';
import type { AuthUser, BookItem } from '../types/publishing';
import { resolveBookCoverUrl } from '../utils/editorialCovers';

interface DocumentReaderModalProps {
  book: BookItem;
  user: AuthUser | null;
  onClose: () => void;
  onBookUpdated: () => void;
  onRequireLogin: () => void;
  onOpenAuthor?: (username: string) => void;
}

type ReaderTheme = 'paper' | 'sepia' | 'night';

export function DocumentReaderModal({
  book,
  user,
  onClose,
  onBookUpdated,
  onRequireLogin,
  onOpenAuthor,
}: DocumentReaderModalProps) {
  const [detailBook, setDetailBook] = useState<BookItem>(book);
  const [previewPages, setPreviewPages] = useState<string[]>([book.excerpt]);
  const [canEmbedPdf, setCanEmbedPdf] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'preview' | 'copyright' | 'reviews'>('preview');
  const [viewMode, setViewMode] = useState<'reader' | 'pdf'>('reader');
  const [currentPage, setCurrentPage] = useState(0);
  const [fontSize, setFontSize] = useState(17);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('paper');

  // Key unlock & purchase states
  const [unlockKeyInput, setUnlockKeyInput] = useState('');
  const [activeKeyParam, setActiveKeyParam] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [issuedKey, setIssuedKey] = useState<string | null>(null);
  const [keyPdfUrl, setKeyPdfUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Rating state
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingMessage, setRatingMessage] = useState('');

  const loadDetail = async (explicitKey?: string) => {
    setLoading(true);
    try {
      const data = await fetchBookDetail(book.id, explicitKey);
      setDetailBook(data.book);
      setPreviewPages(data.previewPages.length > 0 ? data.previewPages : [data.book.excerpt]);
      setCanEmbedPdf(data.canEmbedPdf);
      if (data.canEmbedPdf && data.book.format === 'PDF') {
        setViewMode('pdf');
      } else {
        setViewMode('reader');
      }
    } catch {
      // Keep initial metadata if network fetch fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  const handleUnlockWithKey = async (e: FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    setUnlockBusy(true);
    try {
      const cleaned = unlockKeyInput.trim().toUpperCase();
      await unlockBookWithKey(detailBook.id, cleaned);
      setActiveKeyParam(cleaned);
      setIssuedKey(cleaned);
      setKeyPdfUrl(`/api/books/${detailBook.id}/key-pdf?key=${encodeURIComponent(cleaned)}`);
      await loadDetail(cleaned);
      onBookUpdated();
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Invalid unlock key');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handlePurchase = async () => {
    if (!user) {
      onRequireLogin();
      return;
    }
    setUnlockError('');
    setUnlockBusy(true);
    try {
      const result = await purchasePaidBook(detailBook.id);
      setIssuedKey(result.unlockKey);
      setKeyPdfUrl(result.keyPdfUrl);
      setActiveKeyParam(result.unlockKey);
      await loadDetail(result.unlockKey);
      onBookUpdated();
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Purchase failed');
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleCopyKey = async () => {
    if (!issuedKey) return;
    try {
      await navigator.clipboard.writeText(issuedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleRatingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRatingBusy(true);
    setRatingMessage('');
    try {
      await rateBook(
        detailBook.id,
        ratingValue,
        user?.name || 'Calligr Reader',
        reviewComment
      );
      setReviewComment('');
      setRatingMessage('Thank you. Your rating has been recorded.');
      await loadDetail(activeKeyParam || undefined);
      onBookUpdated();
    } catch (err) {
      setRatingMessage(err instanceof Error ? err.message : 'Could not save rating');
    } finally {
      setRatingBusy(false);
    }
  };

  const coverSrc = resolveBookCoverUrl(detailBook.coverUrl, detailBook.presetCoverKey);
  const isPaid = detailBook.visibility === 'paid';
  const downloadUrl = activeKeyParam
    ? `/api/books/${detailBook.id}/download?key=${encodeURIComponent(activeKeyParam)}`
    : `/api/books/${detailBook.id}/download`;
  const pdfStreamUrl = activeKeyParam
    ? `/api/books/${detailBook.id}/preview-pdf?key=${encodeURIComponent(activeKeyParam)}`
    : `/api/books/${detailBook.id}/preview-pdf`;

  const themeClasses: Record<ReaderTheme, string> = {
    paper: 'bg-white text-zinc-900 border-stone-200',
    sepia: 'bg-[#F7F1E3] text-[#3B2F23] border-[#E4D7BE]',
    night: 'bg-zinc-900 text-zinc-100 border-zinc-800',
  };

  const totalReaderPages = previewPages.length;
  const safePageIndex = Math.min(currentPage, Math.max(totalReaderPages - 1, 0));

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={detailBook.title}
    >
      <div className="relative w-full max-w-6xl bg-[#FAF9F6] border border-stone-300 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Modal Bar */}
        <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={coverSrc}
              alt={detailBook.title}
              referrerPolicy="no-referrer"
              className="w-10 h-13 object-cover rounded border border-stone-200 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-semibold text-zinc-950 truncate">
                {detailBook.title}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 truncate">
                By{' '}
                {onOpenAuthor ? (
                  <button
                    type="button"
                    onClick={() => {
                      const slug =
                        detailBook.authorUsername ||
                        detailBook.authorName
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/(^-|-$)/g, '');
                      onClose();
                      onOpenAuthor(slug);
                    }}
                    className="font-medium text-violet-900 hover:underline cursor-pointer"
                  >
                    {detailBook.authorName}
                  </button>
                ) : (
                  detailBook.authorName
                )}{' '}
                · {detailBook.category} · {detailBook.format} ·{' '}
                <span className="tabular-nums">{detailBook.pages} pages</span> ·{' '}
                <span className="tabular-nums">★ {detailBook.ratingAvg.toFixed(1)}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-stone-200 bg-white text-zinc-700 hover:bg-stone-100 shrink-0 cursor-pointer"
            aria-label="Close document preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Layout */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Main Preview Column */}
          <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col gap-4 border-b lg:border-b-0 lg:border-r border-stone-200">
            {/* Section Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'preview'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Document Preview
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'reviews'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Ratings & Reviews ({detailBook.ratingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('copyright')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'copyright'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Copyright License
                </button>
              </div>

              {activeTab === 'preview' && (
                <div className="flex items-center gap-2">
                  {canEmbedPdf && (
                    <div className="inline-flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setViewMode('pdf')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          viewMode === 'pdf' ? 'bg-white text-zinc-950' : 'text-zinc-600'
                        }`}
                      >
                        PDF Frame
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('reader')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          viewMode === 'reader' ? 'bg-white text-zinc-950' : 'text-zinc-600'
                        }`}
                      >
                        Text Reader
                      </button>
                    </div>
                  )}

                  {viewMode === 'reader' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => Math.max(13, s - 1))}
                        className="px-2 py-1 text-xs font-medium border border-stone-300 bg-white rounded cursor-pointer"
                        title="Decrease text size"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                        className="px-2 py-1 text-xs font-medium border border-stone-300 bg-white rounded cursor-pointer"
                        title="Increase text size"
                      >
                        A+
                      </button>
                      <select
                        value={readerTheme}
                        onChange={(e) => setReaderTheme(e.target.value as ReaderTheme)}
                        aria-label="Reader background theme"
                        className="px-2 py-1 text-xs border border-stone-300 bg-white rounded cursor-pointer"
                      >
                        <option value="paper">Paper</option>
                        <option value="sepia">Sepia</option>
                        <option value="night">Night</option>
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active Tab Body */}
            {activeTab === 'preview' && (
              <div className="flex-1 flex flex-col gap-3">
                {loading ? (
                  <div className="h-[460px] rounded-xl border border-stone-200 bg-white flex items-center justify-center text-sm text-zinc-500">
                    Preparing document preview...
                  </div>
                ) : viewMode === 'pdf' && canEmbedPdf ? (
                  <div className="h-[520px] rounded-xl border border-stone-300 overflow-hidden bg-zinc-100">
                    <iframe
                      src={pdfStreamUrl}
                      title={`${detailBook.title} PDF Preview`}
                      className="w-full h-full"
                    />
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-6 sm:p-10 min-h-[420px] flex flex-col justify-between transition-colors ${themeClasses[readerTheme]}`}
                  >
                    <div className="max-w-2xl mx-auto w-full space-y-6">
                      <div className="flex items-center justify-between text-xs opacity-60 pb-3 border-b border-current/15">
                        <span>{detailBook.title}</span>
                        <span className="tabular-nums">
                          {detailBook.isUnlocked
                            ? `Page ${safePageIndex + 1} of ${totalReaderPages}`
                            : 'Excerpt Preview'}
                        </span>
                      </div>

                      <div
                        className="font-serif leading-relaxed whitespace-pre-wrap"
                        style={{ fontSize: `${fontSize}px`, lineHeight: 1.78 }}
                      >
                        {previewPages[safePageIndex]}
                      </div>

                      {!detailBook.isUnlocked && isPaid && (
                        <div className="mt-8 p-5 rounded-xl border border-violet-300 bg-violet-50/90 text-zinc-900 space-y-2">
                          <div className="flex items-center gap-2 text-sm font-semibold text-violet-950">
                            <Lock className="w-4 h-4" />
                            <span>End of Free Excerpt — Protected Edition</span>
                          </div>
                          <p className="text-xs text-zinc-700 leading-relaxed">
                            This paid work is encrypted in <code className="font-mono">/files/paid</code>. Enter your Unlock Key or purchase access on the right panel to read all {detailBook.pages} pages and download the full {detailBook.format} file.
                          </p>
                        </div>
                      )}
                    </div>

                    {totalReaderPages > 1 && detailBook.isUnlocked && (
                      <div className="mt-8 pt-4 border-t border-current/15 flex items-center justify-between">
                        <button
                          type="button"
                          disabled={safePageIndex === 0}
                          onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-current/20 disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Previous</span>
                        </button>
                        <span className="text-xs opacity-70 tabular-nums">
                          {safePageIndex + 1} / {totalReaderPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePageIndex >= totalReaderPages - 1}
                          onClick={() =>
                            setCurrentPage((p) => Math.min(totalReaderPages - 1, p + 1))
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-current/20 disabled:opacity-40 cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleRatingSubmit}
                  className="bg-white border border-stone-200 rounded-xl p-5 space-y-4"
                >
                  <h3 className="text-lg font-semibold text-zinc-950">Rate this publication</h3>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingValue(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`w-6 h-6 ${
                            star <= ratingValue
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-stone-300'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-sm text-zinc-600 ml-2 tabular-nums">
                      {ratingValue} / 5
                    </span>
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    rows={3}
                    placeholder="Share your impression of the writing, pacing, or edition (optional)..."
                    className="w-full px-3.5 py-2.5 text-sm border border-stone-300 rounded-lg bg-[#FAF9F6]"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-zinc-500">
                      Posting as {user ? user.name : 'Calligr Reader'}
                    </span>
                    <button
                      type="submit"
                      disabled={ratingBusy}
                      className="px-4 py-2 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      {ratingBusy ? 'Saving...' : 'Submit Rating'}
                    </button>
                  </div>
                  {ratingMessage && (
                    <p className="text-xs text-emerald-800 font-medium">{ratingMessage}</p>
                  )}
                </form>

                <div className="space-y-3">
                  {detailBook.reviews.length === 0 ? (
                    <p className="text-sm text-zinc-500 py-4">
                      No written reviews yet. Be the first reader to leave feedback.
                    </p>
                  ) : (
                    detailBook.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white border border-stone-200 rounded-xl p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-900">{rev.reviewerName}</span>
                          <span className="text-amber-600 font-medium tabular-nums">
                            ★ {rev.rating}.0
                          </span>
                        </div>
                        <p className="text-sm text-zinc-700 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'copyright' && (
              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4 text-sm text-zinc-700 leading-relaxed">
                <div className="flex items-center gap-2 text-zinc-950 font-semibold">
                  <ShieldCheck className="w-5 h-5 text-violet-800" />
                  <span>CALLIGR COPYRIGHT &amp; ALL RIGHTS RESERVED NOTICE</span>
                </div>
                <p className="font-semibold text-zinc-950">
                  © 2026 {detailBook.authorName}. All Rights Reserved.
                </p>
                <p>
                  This literary work, including its title, text, chapters, characters, plot, illustrations, images, cover artwork, and other original creative elements, is the exclusive intellectual property of its respective author or copyright owner.
                </p>
                <p>
                  Purchasing or accessing this story does not automatically transfer copyright ownership or grant permission to reproduce, redistribute, modify, or republish. Published and protected through CALLIGR.
                </p>
              </div>
            )}
          </div>

          {/* Right Action & Vault Sidebar */}
          <aside className="lg:col-span-4 p-5 sm:p-6 space-y-6 bg-white">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">
                  {isPaid ? 'Protected Edition' : 'Open Public Edition'}
                </span>
                <span className="text-xs font-mono text-zinc-500">
                  {detailBook.storageLocation}
                </span>
              </div>

              <div className="text-2xl font-semibold text-zinc-950 tabular-nums">
                {isPaid ? `$${detailBook.price.toFixed(2)} USD` : 'Free Download'}
              </div>

              <p className="text-sm text-zinc-600 leading-relaxed">{detailBook.summary}</p>
            </div>

            {/* Metadata List */}
            <dl className="divide-y divide-stone-100 text-xs border-y border-stone-200">
              <div className="py-2.5 flex justify-between">
                <dt className="text-zinc-500">Format</dt>
                <dd className="font-medium text-zinc-900">{detailBook.format}</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-zinc-500">Length</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">{detailBook.pages} pages</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-zinc-500">Downloads</dt>
                <dd className="font-medium text-zinc-900 tabular-nums">
                  {detailBook.downloads.toLocaleString()}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-zinc-500">File Name</dt>
                <dd className="font-mono text-zinc-800 truncate max-w-[170px]">
                  {detailBook.originalFilename}
                </dd>
              </div>
            </dl>

            {/* Primary Download / Unlock Actions */}
            {!isPaid || detailBook.isUnlocked ? (
              <div className="space-y-3">
                {isPaid && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-medium text-emerald-900">
                    <Unlock className="w-4 h-4 shrink-0" />
                    <span>Edition unlocked for reading and download</span>
                  </div>
                )}

                <a
                  href={downloadUrl}
                  onClick={() => setTimeout(onBookUpdated, 600)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Download {detailBook.format} {!isPaid ? '(No Login Needed)' : ''}
                  </span>
                </a>

                {issuedKey && (
                  <div className="p-4 rounded-xl border border-violet-200 bg-violet-50/70 space-y-3">
                    <p className="text-xs font-semibold text-violet-950">
                      Your Saved Unlock Key
                    </p>
                    <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-violet-200 rounded-lg">
                      <code className="font-mono text-xs text-zinc-900 select-all">
                        {issuedKey}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyKey}
                        className="text-violet-800 hover:text-violet-950 cursor-pointer"
                        aria-label="Copy unlock key"
                      >
                        {copiedKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                    {keyPdfUrl && (
                      <a
                        href={keyPdfUrl}
                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-violet-900 bg-white border border-violet-300 hover:bg-violet-50 rounded-lg"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Download Key as PDF</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={handlePurchase}
                  disabled={unlockBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>
                    {user
                      ? `Get Paid Edition ($${detailBook.price.toFixed(2)}) & Key PDF`
                      : 'Sign in with Google / GitHub to Buy'}
                  </span>
                </button>

                <div className="relative py-1">
                  <div className="border-t border-stone-200" />
                  <span className="block text-center text-xs text-zinc-500 mt-2">
                    Already have an Unlock Key PDF?
                  </span>
                </div>

                <form onSubmit={handleUnlockWithKey} className="space-y-2.5">
                  <label className="block text-xs font-medium text-zinc-700">
                    Enter Unlock Key
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={unlockKeyInput}
                        onChange={(e) => setUnlockKeyInput(e.target.value)}
                        placeholder="CLG-XXXX-XXXX-XXXX-XXXX"
                        className="w-full pl-9 pr-3 py-2 text-xs font-mono uppercase border border-stone-300 rounded-lg bg-[#FAF9F6]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={unlockBusy || !unlockKeyInput.trim()}
                      className="px-3.5 py-2 text-xs font-medium text-zinc-900 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Unlock
                    </button>
                  </div>
                </form>

                {unlockError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {unlockError}
                  </p>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
