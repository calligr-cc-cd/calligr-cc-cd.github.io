import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  Copy,
  FileArchive,
  FileText,
  FileUp,
  FolderLock,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Lock,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { AuthorKeyModal } from '../pbfo/AuthorKeyModal';
import { PbfoViewer } from '../pbfo/PbfoViewer';
import { packageAndExportPbfo } from '../pbfo/pbfoPackager';
import type { PbfoPackageResult } from '../pbfo/pbfoTypes';
import { registerPbfoKeyInBackend, uploadBook } from '../services/calligrApi';
import type { AuthUser, BookItem, BookVisibility, PageRoute } from '../types/publishing';

interface UploadStudioPageProps {
  user: AuthUser | null;
  categories: string[];
  onUploaded: (book: BookItem) => void;
  onNavigate: (route: PageRoute) => void;
  onOpenBook: (book: BookItem) => void;
}

type StudioMode = 'standard' | 'pbfo-package' | 'pbfo-reader';

function detectFormatLabel(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    pdf: 'PDF',
    docx: 'DOCX',
    doc: 'DOC',
    epub: 'EPUB',
    txt: 'TXT',
    md: 'MD',
    markdown: 'MD',
    rtf: 'RTF',
    html: 'HTML',
    htm: 'HTML',
  };
  return map[ext] || (ext ? ext.toUpperCase() : 'AUTO');
}

export function UploadStudioPage({
  user,
  categories,
  onUploaded,
  onNavigate,
  onOpenBook,
}: UploadStudioPageProps) {
  const [studioMode, setStudioMode] = useState<StudioMode>('standard');

  // Standard single-file upload state
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState(user?.name || '');
  const [category, setCategory] = useState(categories[0] || 'Fiction & Novels');
  const [visibility, setVisibility] = useState<BookVisibility>('public');
  const [price, setPrice] = useState('9.99');
  const [pages, setPages] = useState('');
  const [summary, setSummary] = useState('');

  const [docFile, setDocFile] = useState<File | null>(null);
  const [detectedFormat, setDetectedFormat] = useState<string>('');
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [publishedResult, setPublishedResult] = useState<{
    book: BookItem;
    unlockKey: string | null;
    keyPdfUrl: string | null;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // .pbfo Encrypted Book Packager state
  const [pbfoTitle, setPbfoTitle] = useState('');
  const [pbfoAuthor, setPbfoAuthor] = useState(user?.name || '');
  const [pbfoCategory, setPbfoCategory] = useState(categories[0] || 'Fiction & Novels');
  const [pbfoPrice, setPbfoPrice] = useState('12.99');
  const [pbfoDescription, setPbfoDescription] = useState('');
  const [pbfoFiles, setPbfoFiles] = useState<File[]>([]);
  const [pbfoPacking, setPbfoPacking] = useState(false);
  const [pbfoError, setPbfoError] = useState('');
  const [pbfoResult, setPbfoResult] = useState<PbfoPackageResult | null>(null);
  const [keyModalOpen, setKeyModalOpen] = useState(false);

  const renderModeTabs = () => (
    <div className="border-b border-stone-200 flex items-center gap-6 overflow-x-auto">
      {(
        [
          { id: 'standard', label: 'Standard Publish (/files)' },
          { id: 'pbfo-package', label: 'Create .pbfo Encrypted Package' },
          { id: 'pbfo-reader', label: 'Open .pbfo Folder Reader' },
        ] as Array<{ id: StudioMode; label: string }>
      ).map((tab) => {
        const active = studioMode === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStudioMode(tab.id)}
            className={`relative py-3 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
  );

  // Allow readers to open .pbfo packages directly even if signed out
  if (studioMode === 'pbfo-reader') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
            Encrypted Book Container (.pbfo / .pbfc)
          </p>
          <h1 className="text-4xl font-semibold text-zinc-950">.pbfo Folder Reader</h1>
        </div>
        {renderModeTabs()}
        <PbfoViewer />
      </div>
    );
  }

  // Allow creating local client-side .pbfo packages anytime (or registering in vault when signed in)
  if (studioMode === 'pbfo-package') {
    const handleAddPbfoFiles = (e: ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(e.target.files || []);
      if (selected.length === 0) return;
      setPbfoFiles((prev) => [...prev, ...selected]);
      if (!pbfoTitle && selected[0]) {
        setPbfoTitle(selected[0].name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
      e.target.value = '';
    };

    const handleRemovePbfoFile = (idx: number) => {
      setPbfoFiles((prev) => prev.filter((_, i) => i !== idx));
    };

    const handleBuildPbfo = async (e: FormEvent, exportMode: 'auto' | 'jszip-archive' = 'auto') => {
      e.preventDefault();
      setPbfoError('');
      if (pbfoFiles.length === 0) {
        setPbfoError('Add at least one file (.pdf, .doc, .docx, .epub, .txt, or image).');
        return;
      }

      setPbfoPacking(true);
      try {
        const result = await packageAndExportPbfo(
          {
            title: pbfoTitle.trim(),
            author: (pbfoAuthor || user?.name || 'Calligr Author').trim(),
            category: pbfoCategory,
            priceUsd: Number(pbfoPrice || 0),
            description: pbfoDescription.trim(),
          },
          pbfoFiles,
          exportMode
        );
        setPbfoResult(result);
        setKeyModalOpen(true);
      } catch (err) {
        setPbfoError(err instanceof Error ? err.message : 'Failed to build .pbfo package.');
      } finally {
        setPbfoPacking(false);
      }
    };

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
            Web Crypto API · AES-256-GCM Packager
          </p>
          <h1 className="text-4xl font-semibold text-zinc-950">
            Create Encrypted .pbfo Book Folder
          </h1>
          <p className="text-base text-zinc-600">
            Packages multiple manuscripts and illustrations into encrypted <code className="font-mono text-xs">.pbfc</code> containers inside <code className="font-mono text-xs">BookName.pbfo/</code> using a freshly generated 256-bit random key. No keys are hardcoded in client code.
          </p>
        </div>

        {renderModeTabs()}

        <form
          onSubmit={(e) => handleBuildPbfo(e, 'auto')}
          className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">Book Title</label>
              <input
                type="text"
                required
                value={pbfoTitle}
                onChange={(e) => setPbfoTitle(e.target.value)}
                placeholder="e.g., The Glass Meridian"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">Author Name</label>
              <input
                type="text"
                required
                value={pbfoAuthor}
                onChange={(e) => setPbfoAuthor(e.target.value)}
                placeholder="Author full name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">Category</label>
              <select
                value={pbfoCategory}
                onChange={(e) => setPbfoCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg cursor-pointer"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">Price (USD)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={pbfoPrice}
                onChange={(e) => setPbfoPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">Description</label>
              <input
                type="text"
                value={pbfoDescription}
                onChange={(e) => setPbfoDescription(e.target.value)}
                placeholder="Short synopsis stored in manifest.json"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* Multi-file uploader */}
          <div className="space-y-3 pt-2 border-t border-stone-200">
            <label className="block text-xs font-semibold text-zinc-800">
              Source Files to Encrypt into .pbfc Containers (.pdf, .doc, .docx, .epub, .txt, images)
            </label>
            <label className="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-stone-300 hover:border-violet-600 rounded-xl bg-[#FAF9F6] cursor-pointer transition-colors text-center">
              <FolderLock className="w-6 h-6 text-violet-800" />
              <span className="text-sm font-medium text-zinc-900">
                Add one or more files to encrypt inside .pbfo
              </span>
              <span className="text-xs text-zinc-500">
                Original filenames &amp; MIME types are sealed inside each AES-GCM .pbfc container
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.epub,.txt,.md,.png,.jpg,.jpeg,.webp,.svg"
                onChange={handleAddPbfoFiles}
                className="hidden"
              />
            </label>

            {pbfoFiles.length > 0 && (
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                {pbfoFiles.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs bg-[#FAF9F6]"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 truncate">{f.name}</p>
                      <p className="text-zinc-500">
                        {f.type || detectFormatLabel(f.name)} · {(f.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePbfoFile(idx)}
                      className="text-zinc-500 hover:text-red-700 p-1 cursor-pointer"
                      aria-label={`Remove ${f.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {pbfoError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {pbfoError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={pbfoPacking}
              className="flex-1 min-w-[220px] inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>
                {pbfoPacking ? 'Encrypting with Random 256-bit Key...' : 'Encrypt & Save .pbfo Folder'}
              </span>
            </button>

            <button
              type="button"
              disabled={pbfoPacking}
              onClick={(e) => handleBuildPbfo(e, 'jszip-archive')}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              <FileArchive className="w-4 h-4 text-violet-800" />
              <span>Export .pbfo Archive (JSZip)</span>
            </button>

            {pbfoResult && (
              <button
                type="button"
                onClick={() => setKeyModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium text-violet-900 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-lg cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>View Key Certificate</span>
              </button>
            )}
          </div>
        </form>

        {pbfoResult && (
          <AuthorKeyModal
            pkg={pbfoResult}
            isOpen={keyModalOpen}
            onClose={() => setKeyModalOpen(false)}
            onRegisterKeyInBackend={
              user
                ? async (pkg) => {
                    await registerPbfoKeyInBackend({
                      bookId: pkg.bookId,
                      title: pkg.manifest.title,
                      authorName: pkg.manifest.author,
                      priceUsd: pkg.manifest.priceUsd,
                      keyBase64: pkg.keyBase64,
                    });
                  }
                : undefined
            }
          />
        )}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {renderModeTabs()}
        <div className="bg-white border border-stone-200 rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-violet-50 border border-violet-200 flex items-center justify-center text-violet-800">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-semibold text-zinc-950">
            Sign in required to publish
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed max-w-md mx-auto">
            Public downloads never require an account, and you can also package or open <code className="font-mono">.pbfo</code> encrypted folders above. Publishing to the Calligr marketplace requires signing in on the Account page.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="px-5 py-2.5 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors cursor-pointer"
          >
            Go to Account Sign-In
          </button>
        </div>
      </div>
    );
  }

  const handleDocChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setDocFile(file);
    if (file) {
      setDetectedFormat(detectFormatLabel(file.name));
      if (!title) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        setTitle(cleanName);
      }
    } else {
      setDetectedFormat('');
    }
  };

  const handleBannerChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setBannerFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setBannerPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setBannerPreview('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!docFile) {
      setError('Please select a manuscript or document file to upload.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('authorName', (authorName || user.name).trim());
      formData.append('category', category);
      formData.append('visibility', visibility);
      if (visibility === 'paid') {
        formData.append('price', price);
      }
      if (pages.trim()) {
        formData.append('pages', pages.trim());
      }
      formData.append('summary', summary.trim());
      formData.append('document', docFile);
      if (bannerFile) {
        formData.append('banner', bannerFile);
      }

      const result = await uploadBook(formData);
      setPublishedResult(result);
      onUploaded(result.book);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyKey = async () => {
    if (!publishedResult?.unlockKey) return;
    try {
      await navigator.clipboard.writeText(publishedResult.unlockKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  if (publishedResult) {
    const { book, unlockKey, keyPdfUrl } = publishedResult;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        {renderModeTabs()}
        <div className="bg-white border border-stone-200 rounded-2xl p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-widest text-emerald-800">
              Published to {book.storageLocation}
            </p>
            <h1 className="text-3xl font-semibold text-zinc-950">{book.title}</h1>
            <p className="text-sm text-zinc-600">
              By {book.authorName} · {book.format} · {book.pages} pages ·{' '}
              {book.visibility === 'paid'
                ? `$${book.price.toFixed(2)} (Auto-Locked)`
                : book.visibility === 'private'
                  ? 'Private Vault'
                  : 'Public Free Edition'}
            </p>
          </div>

          {unlockKey && (
            <div className="p-6 rounded-xl border border-violet-300 bg-violet-50/70 space-y-4">
              <div className="flex items-start gap-3">
                <Lock className="w-5 h-5 text-violet-900 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-violet-950">
                    Book Automatically Locked with Private Unlock Key
                  </h2>
                  <p className="text-sm text-zinc-700 leading-relaxed">
                    Your file is encrypted inside <code className="font-mono">/files/paid</code>. Copy this random key or download the official Key PDF certificate to keep and unlock your book anytime.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3 bg-white border border-violet-300 rounded-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <KeyRound className="w-4 h-4 text-violet-800 shrink-0" />
                  <code className="font-mono text-base font-semibold text-zinc-950 select-all truncate">
                    {unlockKey}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-900 bg-violet-100 hover:bg-violet-200 rounded-md shrink-0 cursor-pointer"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                </button>
              </div>

              {keyPdfUrl && (
                <a
                  href={keyPdfUrl}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Download Unlock Key as PDF</span>
                </a>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenBook(book)}
              className="px-4 py-2.5 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg cursor-pointer"
            >
              Open in Document Preview
            </button>
            <button
              type="button"
              onClick={() => {
                setPublishedResult(null);
                setTitle('');
                setDocFile(null);
                setDetectedFormat('');
                setBannerFile(null);
                setBannerPreview('');
                setPages('');
                setSummary('');
              }}
              className="px-4 py-2.5 text-sm font-medium text-zinc-800 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
            >
              Upload Another Document
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-widest text-violet-800">
          Author Publishing Studio
        </p>
        <h1 className="text-4xl font-semibold text-zinc-950">Upload a Book or Document</h1>
        <p className="text-base text-zinc-600">
          Formats are detected automatically. Public files are stored in <code className="font-mono text-xs">/files/public</code>; paid files are encrypted in <code className="font-mono text-xs">/files/paid</code> with an instant downloadable Unlock Key PDF.
        </p>
      </div>

      {renderModeTabs()}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Main Form Fields */}
        <div className="lg:col-span-8 bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">
                Book Name
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., The Midnight Scriptorium"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">
                Author Name
              </label>
              <input
                type="text"
                required
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Author full name"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg cursor-pointer"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">
                Access &amp; Pricing
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as BookVisibility)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg cursor-pointer"
              >
                <option value="public">Public (Free · /files/public)</option>
                <option value="paid">Paid (Auto-Locked · /files/paid)</option>
                <option value="private">Private (Author Only · /files/paid)</option>
              </select>
            </div>

            {visibility === 'paid' ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">
                  Price (USD)
                </label>
                <input
                  type="number"
                  min="0.99"
                  step="0.01"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">
                  Pages (optional, auto-detected if empty)
                </label>
                <input
                  type="number"
                  min="1"
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  placeholder="Auto-calculated on upload"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
            )}

            {visibility === 'paid' && (
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-800">
                  Pages (optional, auto-detected if empty)
                </label>
                <input
                  type="number"
                  min="1"
                  value={pages}
                  onChange={(e) => setPages(e.target.value)}
                  placeholder="Auto-calculated from manuscript"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
            )}

            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-800">
                Synopsis / Description
              </label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Brief editorial synopsis shown on the document preview panel..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* Document File Upload + Format Auto-Detection */}
          <div className="space-y-2 pt-2 border-t border-stone-200">
            <label className="block text-xs font-semibold text-zinc-800">
              Manuscript File (PDF, DOCX, DOC, EPUB, TXT, MD)
            </label>
            <label className="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-stone-300 hover:border-violet-600 rounded-xl bg-[#FAF9F6] cursor-pointer transition-colors text-center">
              <FileUp className="w-6 h-6 text-violet-800" />
              <span className="text-sm font-medium text-zinc-900">
                {docFile ? docFile.name : 'Choose document file to upload'}
              </span>
              <span className="text-xs text-zinc-500">
                {detectedFormat
                  ? `Auto-detected format: ${detectedFormat} · ${(docFile!.size / 1024).toFixed(1)} KB`
                  : 'Format is detected automatically from your file'}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.epub,.txt,.md,.rtf,.html"
                onChange={handleDocChange}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Uploading & Processing...'
              : visibility === 'paid'
                ? 'Publish, Auto-Lock & Generate Key PDF'
                : 'Publish to Calligr'}
          </button>
        </div>

        {/* Cover Banner Upload & Preview Sidebar */}
        <div className="lg:col-span-4 bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-zinc-950">Banner Preview</h2>
          <div className="aspect-[3/4] w-full rounded-xl border border-stone-200 bg-stone-100 overflow-hidden flex items-center justify-center">
            {bannerPreview ? (
              <img
                src={bannerPreview}
                alt="Uploaded book banner preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-6 text-center space-y-2 text-zinc-400">
                <ImageIcon className="w-8 h-8 mx-auto" />
                <p className="text-xs">
                  Upload a cover banner image (optional) or use the default archival cover.
                </p>
              </div>
            )}
          </div>

          <label className="block w-full text-center px-4 py-2.5 text-xs font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg cursor-pointer">
            <span>{bannerFile ? 'Change Banner Image' : 'Upload Banner Image'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleBannerChange}
              className="hidden"
            />
          </label>
        </div>
      </form>
    </div>
  );
}
