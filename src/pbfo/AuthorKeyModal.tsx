/**
 * AuthorKeyModal.tsx
 * Author Key Export UI displayed immediately after a .pbfo book package is encrypted.
 *
 * - Displays the newly generated 256-bit random AES-GCM decryption key clearly.
 * - Provides Copy Key to Clipboard and Save Key as PDF (via jsPDF + print fallback).
 * - Never embeds any hardcoded keys; keys exist only in memory for the author to
 *   save and/or register with the backend vault.
 */

import { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Check,
  Copy,
  Database,
  FileDown,
  KeyRound,
  Lock,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { PbfoPackageResult } from './pbfoTypes';

export interface AuthorKeyModalProps {
  pkg: PbfoPackageResult;
  isOpen: boolean;
  onClose: () => void;
  /** Optional hook to persist { bookId, keyBase64, manifest } in the backend database */
  onRegisterKeyInBackend?: (pkg: PbfoPackageResult) => Promise<void>;
}

export function AuthorKeyModal({
  pkg,
  isOpen,
  onClose,
  onRegisterKeyInBackend,
}: AuthorKeyModalProps) {
  const [copiedField, setCopiedField] = useState<'base64' | 'hex' | null>(null);
  const [registering, setRegistering] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [registerError, setRegisterError] = useState('');

  if (!isOpen) return null;

  const formattedDate = new Date(pkg.createdAt).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCopy = async (value: string, field: 'base64' | 'hex') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard API fallback ignored if restricted
    }
  };

  const handleSaveKeyAsPdf = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 48;
    const contentWidth = pageWidth - margin * 2;

    // Header band
    doc.setFillColor(46, 16, 101);
    doc.rect(0, 0, pageWidth, 88, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.text('CALLIGR', margin, 42);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('.PBFO ENCRYPTED BOOK — AUTHOR KEY CERTIFICATE', margin, 62);

    // Metadata block
    let y = 128;
    doc.setTextColor(24, 24, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(pkg.manifest.title, margin, y);

    y += 22;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(82, 82, 91);

    const rows: Array<[string, string]> = [
      ['Book Title', pkg.manifest.title],
      ['Book ID', pkg.bookId],
      ['Author', pkg.manifest.author],
      ['Package Folder', pkg.folderName],
      ['Issued Date', formattedDate],
      [
        'Cipher Suite',
        `${pkg.manifest.encryption.algorithm} (${pkg.manifest.encryption.keyLengthBits}-bit random key)`,
      ],
      ['Encrypted Containers', `${pkg.containers.length} .pbfc file(s)`],
    ];

    for (const [label, val] of rows) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(63, 63, 70);
      doc.text(`${label}:`, margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(24, 24, 27);
      doc.text(val, margin + 135, y, { maxWidth: contentWidth - 135 });
      y += 20;
    }

    // Highlighted Decryption Key Box
    y += 14;
    doc.setFillColor(245, 243, 255);
    doc.setDrawColor(109, 40, 217);
    doc.roundedRect(margin, y, contentWidth, 118, 6, 6, 'FD');

    doc.setTextColor(76, 29, 149);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('RANDOM 256-BIT DECRYPTION KEY (BASE64)', margin + 16, y + 24);

    doc.setTextColor(9, 9, 11);
    doc.setFont('courier', 'bold');
    doc.setFontSize(11);
    doc.text(pkg.keyBase64, margin + 16, y + 46, { maxWidth: contentWidth - 32 });

    doc.setTextColor(76, 29, 149);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('HEXADECIMAL KEY', margin + 16, y + 74);

    doc.setTextColor(39, 39, 42);
    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.text(pkg.keyHex, margin + 16, y + 92, { maxWidth: contentWidth - 32 });

    // Contents Manifest
    y += 148;
    doc.setTextColor(24, 24, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Protected .pbfc Containers', margin, y);
    y += 16;
    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(63, 63, 70);

    for (const item of pkg.containers.slice(0, 12)) {
      doc.text(
        `• ${item.relativePath}  (${item.entry.originalFilename} · ${item.entry.mimeType})`,
        margin,
        y,
        { maxWidth: contentWidth }
      );
      y += 15;
    }

    // Footer notice
    const footerY = doc.internal.pageSize.getHeight() - 64;
    doc.setDrawColor(212, 212, 216);
    doc.line(margin, footerY - 14, pageWidth - margin, footerY - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(113, 113, 122);
    doc.text(
      'Store this certificate securely. Calligr never hardcodes keys in client code; register this key in your backend database to issue verified reader unlocks.',
      margin,
      footerY,
      { maxWidth: contentWidth }
    );

    const safeSlug = pkg.bookId.replace(/[^a-zA-Z0-9_-]+/g, '-');
    doc.save(`${safeSlug}-key-certificate.pdf`);
  };

  const handlePrintCertificate = () => {
    window.print();
  };

  const handleRegisterBackend = async () => {
    if (!onRegisterKeyInBackend) return;
    setRegistering(true);
    setRegisterError('');
    try {
      await onRegisterKeyInBackend(pkg);
      setRegistered(true);
    } catch (err) {
      setRegisterError(
        err instanceof Error ? err.message : 'Failed to register key in backend vault.'
      );
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-zinc-950/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Author Encryption Key Certificate"
    >
      <div className="w-full max-w-2xl bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-stone-200 flex items-start justify-between gap-4 bg-[#FAF9F6]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-900 text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-violet-900">
                .pbfo Package Encrypted · AES-256-GCM
              </p>
              <h2 className="text-2xl font-semibold text-zinc-950 leading-tight mt-0.5">
                {pkg.manifest.title}
              </h2>
              <p className="text-xs text-zinc-600 mt-1">
                Book ID: <code className="font-mono text-zinc-900">{pkg.bookId}</code> · Folder:{' '}
                <code className="font-mono text-zinc-900">{pkg.folderName}</code>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white text-zinc-700 hover:text-zinc-950 cursor-pointer shrink-0"
            aria-label="Close key certificate modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/70 text-xs text-amber-950 leading-relaxed">
            <strong>Important:</strong> Copy or save this random 256-bit key now and register it in your backend vault. Because Calligr frontend code is public on GitHub, keys are never hardcoded in the client.
          </div>

          {/* Primary Base64 Key */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700">
              Random Decryption Key (Base64 — Register in Backend Database)
            </label>
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#FAF9F6] border border-violet-300 rounded-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <KeyRound className="w-4 h-4 text-violet-800 shrink-0" />
                <code className="font-mono text-sm font-semibold text-zinc-950 select-all break-all">
                  {pkg.keyBase64}
                </code>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(pkg.keyBase64, 'base64')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-900 bg-violet-100 hover:bg-violet-200 rounded-lg shrink-0 cursor-pointer"
              >
                {copiedField === 'base64' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Key</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Secondary Hex Key */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-600">
              256-bit Hex Key Representation
            </label>
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-lg">
              <code className="font-mono text-xs text-zinc-700 select-all break-all">
                {pkg.keyHex}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(pkg.keyHex, 'hex')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-zinc-700 bg-white border border-stone-300 rounded cursor-pointer shrink-0"
              >
                {copiedField === 'hex' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedField === 'hex' ? 'Copied' : 'Copy Hex'}</span>
              </button>
            </div>
          </div>

          {/* Packaged Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs border-t border-stone-200">
            <div>
              <p className="text-zinc-500">Export Mode</p>
              <p className="font-medium text-zinc-900 mt-0.5">
                {pkg.exportMethod === 'directory-picker' ? '.pbfo Folder' : '.pbfo Archive (JSZip)'}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Containers</p>
              <p className="font-medium text-zinc-900 mt-0.5 tabular-nums">
                {pkg.containers.length} .pbfc files
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Author</p>
              <p className="font-medium text-zinc-900 mt-0.5 truncate">{pkg.manifest.author}</p>
            </div>
            <div>
              <p className="text-zinc-500">Created</p>
              <p className="font-medium text-zinc-900 mt-0.5">
                {new Date(pkg.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          {registerError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {registerError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-200">
            <button
              type="button"
              onClick={handleSaveKeyAsPdf}
              className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-violet-800 hover:bg-violet-900 rounded-lg transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>Save Key as PDF</span>
            </button>

            {onRegisterKeyInBackend && (
              <button
                type="button"
                disabled={registering || registered}
                onClick={handleRegisterBackend}
                className={`flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  registered
                    ? 'bg-emerald-800 text-white'
                    : 'bg-zinc-900 hover:bg-zinc-800 text-white disabled:opacity-50'
                }`}
              >
                {registered ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Registered in Vault</span>
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    <span>{registering ? 'Registering...' : 'Register Key in Vault'}</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handlePrintCertificate}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-zinc-800 bg-stone-100 hover:bg-stone-200 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
