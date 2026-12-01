/**
 * PbfoViewer.tsx
 * Complete React + TypeScript reader & validator component for .pbfo book folders.
 *
 * Workflow:
 * 1. User selects a .pbfo folder (showDirectoryPicker / <input webkitdirectory /> / .pbfo archive).
 * 2. pbfoReader.ts validates folder name (.pbfo), manifest.json, and .pbfc containers.
 * 3. Decryption key is fetched dynamically from the backend via fetchKeyFromBackend(bookId, token)
 *    after payment/ownership verification (or entered from the user's Key PDF certificate).
 * 4. .pbfc files are decrypted strictly in browser memory into Blob/ObjectURL instances and
 *    rendered inside an embedded PDF iframe, image previewer, or editorial text reader.
 */

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  FolderOpen,
  KeyRound,
  Lock,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import {
  decryptPbfoPackage,
  fetchKeyFromBackend,
  revokeDecryptedAssets,
  validatePbfoInput,
  type ReadableDirectoryHandle,
} from './pbfoReader';
import type { DecryptedAsset, ValidatedPbfoPackage } from './pbfoTypes';

interface WindowWithDirectoryOpenPicker extends Window {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<ReadableDirectoryHandle>;
}

export interface PbfoViewerProps {
  /** Optional auth token passed from the host app for backend key retrieval */
  userAuthToken?: string;
}

export function PbfoViewer({ userAuthToken = '' }: PbfoViewerProps) {
  const dirInputRef = useRef<HTMLInputElement | null>(null);
  const archiveInputRef = useRef<HTMLInputElement | null>(null);

  const [validatedPkg, setValidatedPkg] = useState<ValidatedPbfoPackage | null>(null);
  const [decryptedAssets, setDecryptedAssets] = useState<DecryptedAsset[]>([]);
  const [selectedAssetIndex, setSelectedAssetIndex] = useState(0);

  const [manualKey, setManualKey] = useState('');
  const [authTokenInput, setAuthTokenInput] = useState(userAuthToken);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  // Sync external auth token prop
  useEffect(() => {
    if (userAuthToken) {
      setAuthTokenInput(userAuthToken);
    }
  }, [userAuthToken]);

  // Revoke in-memory Object URLs on cleanup or replacement
  useEffect(() => {
    return () => {
      revokeDecryptedAssets(decryptedAssets);
    };
  }, [decryptedAssets]);

  const resetSession = () => {
    revokeDecryptedAssets(decryptedAssets);
    setDecryptedAssets([]);
    setValidatedPkg(null);
    setSelectedAssetIndex(0);
    setManualKey('');
    setStatusMessage('');
    setErrorMessage('');
  };

  const handleValidatedPackage = (pkg: ValidatedPbfoPackage) => {
    revokeDecryptedAssets(decryptedAssets);
    setDecryptedAssets([]);
    setValidatedPkg(pkg);
    setSelectedAssetIndex(0);
    setErrorMessage('');
    setStatusMessage(
      `Validated "${pkg.folderName}" (${pkg.pbfcFiles.length} encrypted .pbfc container${
        pkg.pbfcFiles.length === 1 ? '' : 's'
      }).`
    );
  };

  const handleOpenNativeDirectory = async () => {
    setErrorMessage('');
    const pickerWin = window as WindowWithDirectoryOpenPicker;
    if (typeof pickerWin.showDirectoryPicker !== 'function') {
      dirInputRef.current?.click();
      return;
    }

    try {
      setBusy(true);
      const dirHandle = await pickerWin.showDirectoryPicker({ mode: 'read' });
      const pkg = await validatePbfoInput(dirHandle);
      handleValidatedPackage(pkg);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof DOMException && err.name === 'SecurityError') {
        // Cross-origin iframe fallback: trigger standard webkitdirectory picker
        dirInputRef.current?.click();
        return;
      }
      setErrorMessage(err instanceof Error ? err.message : 'Failed to validate .pbfo folder.');
    } finally {
      setBusy(false);
    }
  };

  const handleDirectoryInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMessage('');
    try {
      setBusy(true);
      const pkg = await validatePbfoInput(files);
      handleValidatedPackage(pkg);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid .pbfo folder selection.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleArchiveInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      setBusy(true);
      const pkg = await validatePbfoInput(file);
      handleValidatedPackage(pkg);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid .pbfo package file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleUnlockViaBackend = async () => {
    if (!validatedPkg) return;
    setErrorMessage('');
    setBusy(true);
    try {
      const token =
        authTokenInput.trim() ||
        (() => {
          try {
            return sessionStorage.getItem('calligr_session_token') || '';
          } catch {
            return '';
          }
        })();

      const backendKey = await fetchKeyFromBackend(validatedPkg.manifest.bookId, token);
      const assets = await decryptPbfoPackage(validatedPkg, backendKey);
      setDecryptedAssets(assets);
      setSelectedAssetIndex(0);
      setStatusMessage(
        `Unlocked ${assets.length} .pbfc container${assets.length === 1 ? '' : 's'} via backend verification.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to fetch decryption key from backend.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockWithManualKey = async () => {
    if (!validatedPkg) return;
    setErrorMessage('');
    setBusy(true);
    try {
      const assets = await decryptPbfoPackage(validatedPkg, manualKey);
      setDecryptedAssets(assets);
      setSelectedAssetIndex(0);
      setStatusMessage(
        `Decrypted ${assets.length} .pbfc container${assets.length === 1 ? '' : 's'} in memory.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Decryption failed.');
    } finally {
      setBusy(false);
    }
  };

  const activeAsset = decryptedAssets[selectedAssetIndex] || null;

  return (
    <div className="space-y-6">
      {/* Step 1: Open & Validate .pbfo Folder */}
      <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-violet-900">
              .pbfo Encrypted Folder Reader
            </p>
            <h2 className="text-2xl font-semibold text-zinc-950">
              Open &amp; Unlock a Paid Book Package
            </h2>
            <p className="text-sm text-zinc-600">
              Select a <code className="font-mono text-xs">BookName.pbfo/</code> folder or{' '}
              <code className="font-mono text-xs">.pbfo</code> archive. Files remain encrypted on disk and decrypt strictly in browser memory.
            </p>
          </div>

          {validatedPkg && (
            <button
              type="button"
              onClick={resetSession}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer self-start"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Package</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleOpenNativeDirectory}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            <span>Open .pbfo Folder</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => dirInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-violet-800" />
            <span>Select Directory (webkitdirectory)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => archiveInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-800 bg-[#FAF9F6] hover:bg-stone-200/70 border border-stone-300 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-violet-800" />
            <span>Open .pbfo Package File</span>
          </button>

          {/* Hidden webkitdirectory input */}
          <input
            ref={dirInputRef}
            type="file"
            multiple
            onChange={handleDirectoryInputChange}
            className="hidden"
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          />

          {/* Hidden single .pbfo archive input */}
          <input
            ref={archiveInputRef}
            type="file"
            accept=".pbfo"
            onChange={handleArchiveInputChange}
            className="hidden"
          />
        </div>

        {statusMessage && (
          <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
            {statusMessage}
          </p>
        )}

        {errorMessage && (
          <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
            {errorMessage}
          </p>
        )}
      </section>

      {/* Step 2: Manifest Inspection & Key Unlock */}
      {validatedPkg && decryptedAssets.length === 0 && (
        <section className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-stone-200 pb-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-900">
                <Lock className="w-3.5 h-3.5" />
                <span>Encrypted .pbfo Book Manifest Verified</span>
              </div>
              <h3 className="text-2xl font-semibold text-zinc-950">
                {validatedPkg.manifest.title}
              </h3>
              <p className="text-sm text-zinc-600">
                By {validatedPkg.manifest.author} · Book ID:{' '}
                <code className="font-mono text-xs text-zinc-900">
                  {validatedPkg.manifest.bookId}
                </code>
              </p>
            </div>

            <div className="text-xs text-zinc-600 space-y-1 md:text-right">
              <p>
                Cipher: <span className="font-mono">{validatedPkg.manifest.encryption.algorithm}-256</span>
              </p>
              <p>{validatedPkg.pbfcFiles.length} encrypted .pbfc container(s)</p>
            </div>
          </div>

          {/* Container List */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
              Locked .pbfc Containers inside {validatedPkg.folderName}
            </p>
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
              {validatedPkg.pbfcFiles.map((item) => (
                <div
                  key={item.relativePath}
                  className="px-4 py-3 flex items-center justify-between gap-4 text-xs bg-[#FAF9F6]"
                >
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-zinc-900 truncate">
                      {item.relativePath}
                    </p>
                    <p className="text-zinc-500 mt-0.5">
                      Wrapped file: {item.payload.header.originalFilename} ({item.payload.header.mimeType})
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-violet-900 font-medium shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Encrypted</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Unlock Options */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
            {/* Option A: Dynamic Backend Key Fetch */}
            <div className="p-5 rounded-xl border border-violet-200 bg-violet-50/50 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-violet-950">
                <ShieldCheck className="w-4 h-4 text-violet-800" />
                <span>Unlock via Backend Purchase Verification</span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Calls <code className="font-mono">fetchKeyFromBackend(bookId, userAuthToken)</code> to verify purchase or author ownership on the server without exposing keys in client code.
              </p>
              <input
                type="password"
                value={authTokenInput}
                onChange={(e) => setAuthTokenInput(e.target.value)}
                placeholder="Optional Bearer token (uses active Calligr session automatically)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-stone-300 rounded-lg"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleUnlockViaBackend}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>{busy ? 'Verifying & Decrypting...' : 'Fetch Key from Backend & Unlock'}</span>
              </button>
            </div>

            {/* Option B: Paste Key from Author Key PDF */}
            <div className="p-5 rounded-xl border border-stone-200 bg-[#FAF9F6] space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
                <KeyRound className="w-4 h-4 text-violet-800" />
                <span>Unlock with Key Certificate (Base64 or Hex)</span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Paste the random 256-bit key from your Author Key PDF certificate to decrypt all <code className="font-mono">.pbfc</code> files locally in memory.
              </p>
              <input
                type="text"
                value={manualKey}
                onChange={(e) => setManualKey(e.target.value)}
                placeholder="Paste Base64 or 64-char Hex decryption key"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-stone-300 rounded-lg"
              />
              <button
                type="button"
                disabled={busy || !manualKey.trim()}
                onClick={handleUnlockWithManualKey}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>Decrypt .pbfc Files in Memory</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Step 3: Decrypted In-Memory Reader */}
      {validatedPkg && decryptedAssets.length > 0 && activeAsset && (
        <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-200 bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-mono text-emerald-800">
                Decrypted in Memory · {validatedPkg.manifest.title}
              </p>
              <h3 className="text-lg font-semibold text-zinc-950 truncate">
                {activeAsset.originalFilename}
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={activeAsset.objectUrl}
                download={activeAsset.originalFilename}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Decrypted File</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Asset Sidebar */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-stone-200 p-4 space-y-2 bg-stone-50/50">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 px-2">
                Decrypted Contents ({decryptedAssets.length})
              </p>
              <div className="space-y-1">
                {decryptedAssets.map((asset, idx) => {
                  const selected = idx === selectedAssetIndex;
                  return (
                    <button
                      key={asset.containerPath}
                      type="button"
                      onClick={() => setSelectedAssetIndex(idx)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        selected
                          ? 'bg-violet-900 text-white'
                          : 'text-zinc-800 hover:bg-stone-200/60'
                      }`}
                    >
                      <p className="font-medium truncate">{asset.originalFilename}</p>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          selected ? 'text-violet-200' : 'text-zinc-500'
                        }`}
                      >
                        {asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Viewer Canvas */}
            <div className="lg:col-span-9 p-4 sm:p-6 min-h-[520px] bg-[#FAF9F6]">
              {activeAsset.mimeType === 'application/pdf' ||
              activeAsset.originalFilename.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  title={activeAsset.originalFilename}
                  src={activeAsset.objectUrl}
                  className="w-full h-[640px] rounded-xl border border-stone-300 bg-white"
                />
              ) : activeAsset.mimeType.startsWith('image/') ? (
                <div className="flex items-center justify-center bg-white border border-stone-200 rounded-xl p-6">
                  <img
                    src={activeAsset.objectUrl}
                    alt={activeAsset.originalFilename}
                    className="max-h-[600px] w-auto object-contain rounded-lg"
                  />
                </div>
              ) : activeAsset.textPreview !== undefined ? (
                <article className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 max-h-[640px] overflow-y-auto">
                  <pre className="whitespace-pre-wrap font-editorial text-base leading-relaxed text-zinc-900">
                    {activeAsset.textPreview}
                  </pre>
                </article>
              ) : (
                <div className="bg-white border border-stone-200 rounded-xl p-10 text-center space-y-4">
                  <BookOpen className="w-10 h-10 text-violet-800 mx-auto" />
                  <div className="space-y-1">
                    <h4 className="text-lg font-semibold text-zinc-950">
                      {activeAsset.originalFilename}
                    </h4>
                    <p className="text-xs text-zinc-600">
                      MIME: {activeAsset.mimeType} · {(activeAsset.sizeBytes / 1024).toFixed(1)} KB
                    </p>
                    <p className="text-xs text-zinc-500 max-w-md mx-auto pt-1">
                      This binary document (.epub / .doc / .docx) has been decrypted in memory into a valid Blob URL. Download it below to open in your preferred reader.
                    </p>
                  </div>
                  <a
                    href={activeAsset.objectUrl}
                    download={activeAsset.originalFilename}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download {activeAsset.originalFilename}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
