import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mammoth from 'mammoth';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DocumentFormat } from './types.ts';

export const FILES_ROOT = path.join(process.cwd(), 'files');
export const PUBLIC_FILES_DIR = path.join(FILES_ROOT, 'public');
export const PAID_FILES_DIR = path.join(FILES_ROOT, 'paid');
export const COVERS_DIR = path.join(FILES_ROOT, 'covers');
export const PROFILES_DIR = path.join(FILES_ROOT, 'profiles');
export const DATA_DIR = path.join(process.cwd(), 'data');
export const LIBRARY_DB_PATH = path.join(DATA_DIR, 'library.json');
export const PROFILES_DB_PATH = path.join(DATA_DIR, 'profiles.json');

const VAULT_MASTER_KEY = crypto
  .createHash('sha256')
  .update(process.env.SESSION_SECRET || 'calligr-vault-local-encryption-secret')
  .digest();

export function ensureVaultDirectories(): void {
  for (const dir of [
    FILES_ROOT,
    PUBLIC_FILES_DIR,
    PAID_FILES_DIR,
    COVERS_DIR,
    PROFILES_DIR,
    DATA_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function detectDocumentFormat(filename: string, mimetype?: string): DocumentFormat {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  if (ext === 'pdf' || mimetype === 'application/pdf') return 'PDF';
  if (
    ext === 'docx' ||
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  if (ext === 'doc' || mimetype === 'application/msword') return 'DOC';
  if (ext === 'epub' || mimetype === 'application/epub+zip') return 'EPUB';
  if (ext === 'md' || ext === 'markdown' || mimetype === 'text/markdown') return 'MD';
  if (ext === 'txt' || mimetype === 'text/plain') return 'TXT';
  if (ext === 'rtf' || mimetype === 'application/rtf') return 'RTF';
  if (ext === 'html' || ext === 'htm' || mimetype === 'text/html') return 'HTML';
  return 'OTHER';
}

export function getMimeTypeForFormat(format: DocumentFormat, filename: string): string {
  switch (format) {
    case 'PDF':
      return 'application/pdf';
    case 'DOCX':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'DOC':
      return 'application/msword';
    case 'EPUB':
      return 'application/epub+zip';
    case 'MD':
      return 'text/markdown; charset=utf-8';
    case 'TXT':
      return 'text/plain; charset=utf-8';
    case 'RTF':
      return 'application/rtf';
    case 'HTML':
      return 'text/html; charset=utf-8';
    default: {
      const ext = path.extname(filename).toLowerCase();
      return ext === '.json' ? 'application/json' : 'application/octet-stream';
    }
  }
}

export function generateUnlockKey(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const groups: string[] = [];
  for (let g = 0; g < 4; g += 1) {
    let segment = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i += 1) {
      segment += chars[bytes[i] % chars.length];
    }
    groups.push(segment);
  }
  return `CLG-${groups.join('-')}`;
}

export function normalizeUnlockKey(raw: string): string {
  return raw.trim().toUpperCase();
}

export function hashUnlockKey(rawKey: string): string {
  return crypto.createHash('sha256').update(normalizeUnlockKey(rawKey)).digest('hex');
}

export function verifyUnlockKey(candidate: string, expectedHash?: string): boolean {
  if (!expectedHash || !candidate) return false;
  const candidateBuf = Buffer.from(hashUnlockKey(candidate), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

export function encryptBufferWithKey(plainBuffer: Buffer, rawKey: string): Buffer {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const derivedKey = crypto.scryptSync(normalizeUnlockKey(rawKey), salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([salt, iv, authTag, encrypted]);
}

export function decryptBufferWithKey(lockedBuffer: Buffer, rawKey: string): Buffer {
  const salt = lockedBuffer.subarray(0, 16);
  const iv = lockedBuffer.subarray(16, 28);
  const authTag = lockedBuffer.subarray(28, 44);
  const ciphertext = lockedBuffer.subarray(44);
  const derivedKey = crypto.scryptSync(normalizeUnlockKey(rawKey), salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', derivedKey, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function sealKeyForVault(rawKey: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(rawKey, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function unsealKeyFromVault(sealed: string): string {
  const [ivHex, tagHex, dataHex] = sealed.split(':');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    VAULT_MASTER_KEY,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

export async function inspectDocumentContent(
  buffer: Buffer,
  format: DocumentFormat,
  fallbackTitle: string
): Promise<{ pagesCount: number; pagesText: string[]; excerpt: string }> {
  let rawText = '';
  let detectedPages = 0;

  try {
    if (format === 'PDF') {
      const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      detectedPages = pdfDoc.getPageCount();
      // Extract any readable ASCII text strings or provide clean PDF metadata note
      const utf = buffer.toString('latin1');
      const matches = utf.match(/\(([^()]{4,180})\)/g);
      if (matches && matches.length > 0) {
        const cleaned = matches
          .map((m) => m.slice(1, -1).replace(/\\[rn]/g, ' ').replace(/[^\x20-\x7E]/g, ''))
          .filter((line) => line.trim().length > 3 && !line.includes('PDF'))
          .join(' ');
        rawText = cleaned.trim();
      }
    } else if (format === 'DOCX') {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value || '';
    } else if (format === 'TXT' || format === 'MD' || format === 'HTML' || format === 'RTF') {
      rawText = buffer.toString('utf8');
      if (format === 'HTML') {
        rawText = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      }
    }
  } catch {
    // Fallback cleanly if binary document isn't plain text
  }

  if (!rawText || rawText.length < 40) {
    rawText = `${fallbackTitle}\n\nThis ${format} edition is hosted in the Calligr archive. Open the document viewer to inspect pages or download the original ${format} file.`;
  }

  const pagesText = paginateText(rawText, 1450);
  const pagesCount = Math.max(detectedPages || pagesText.length, 1);
  const excerpt = rawText.slice(0, 420).trim();

  return { pagesCount, pagesText, excerpt };
}

export function paginateText(text: string, charsPerPage = 1450): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [''];
  const paragraphs = normalized.split(/\n{2,}/);
  const pages: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current + '\n\n' + para).length > charsPerPage && current.length > 0) {
      pages.push(current.trim());
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) {
    pages.push(current.trim());
  }
  return pages.length > 0 ? pages : [normalized];
}

export async function createUnlockKeyPdf(options: {
  bookTitle: string;
  authorName: string;
  unlockKey: string;
  price: number;
  format: string;
  bookId: string;
  issuedAt: string;
}): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const deepViolet = rgb(0.357, 0.129, 0.714);
  const ink = rgb(0.09, 0.09, 0.11);
  const muted = rgb(0.38, 0.38, 0.42);
  const border = rgb(0.85, 0.84, 0.82);
  const softPaper = rgb(0.98, 0.976, 0.96);

  // Outer archival border
  page.drawRectangle({
    x: 36,
    y: 36,
    width: 523.28,
    height: 769.89,
    borderColor: border,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  // Top violet rule
  page.drawRectangle({
    x: 36,
    y: 798,
    width: 523.28,
    height: 8,
    color: deepViolet,
  });

  // Brand header
  page.drawText('CALLIGR', {
    x: 64,
    y: 744,
    size: 26,
    font: serifBold,
    color: deepViolet,
  });
  page.drawText('CALLIGR.CC.CD  ·  PROTECTED EDITION UNLOCK KEY', {
    x: 64,
    y: 724,
    size: 9,
    font: sansBold,
    color: muted,
  });

  page.drawLine({
    start: { x: 64, y: 704 },
    end: { x: 531, y: 704 },
    thickness: 1,
    color: border,
  });

  // Title
  page.drawText('Document Unlock Key Certificate', {
    x: 64,
    y: 666,
    size: 22,
    font: serifBold,
    color: ink,
  });
  page.drawText(
    'Save this key securely. Enter it on Calligr to decrypt, preview, and download your protected edition.',
    {
      x: 64,
      y: 642,
      size: 10.5,
      font: sans,
      color: muted,
      maxWidth: 465,
    }
  );

  // Key Box
  page.drawRectangle({
    x: 64,
    y: 528,
    width: 467,
    height: 92,
    color: softPaper,
    borderColor: deepViolet,
    borderWidth: 1.5,
  });

  page.drawText('PRIVATE UNLOCK KEY (COPY & SAVE)', {
    x: 84,
    y: 594,
    size: 9,
    font: sansBold,
    color: deepViolet,
  });

  page.drawText(options.unlockKey, {
    x: 84,
    y: 556,
    size: 22,
    font: mono,
    color: ink,
  });

  // Details block
  const details: Array<[string, string]> = [
    ['Publication Title', options.bookTitle],
    ['Author / Rights Holder', options.authorName],
    ['Format & Pricing', `${options.format}  ·  $${options.price.toFixed(2)} USD`],
    ['Catalog ID', options.bookId],
    ['Issued On', new Date(options.issuedAt).toUTCString()],
    ['Vault Storage', `/files/paid/${options.bookId}`],
  ];

  let yPos = 486;
  for (const [label, value] of details) {
    page.drawText(label, {
      x: 64,
      y: yPos,
      size: 9.5,
      font: sansBold,
      color: muted,
    });
    page.drawText(value.slice(0, 62), {
      x: 210,
      y: yPos,
      size: 10.5,
      font: sans,
      color: ink,
    });
    page.drawLine({
      start: { x: 64, y: yPos - 10 },
      end: { x: 531, y: yPos - 10 },
      thickness: 0.5,
      color: border,
    });
    yPos -= 32;
  }

  // Copyright block
  page.drawText('COPYRIGHT & ALL RIGHTS RESERVED NOTICE', {
    x: 64,
    y: 258,
    size: 10,
    font: sansBold,
    color: ink,
  });

  const copyrightLines = [
    `© 2026 ${options.authorName}. All Rights Reserved.`,
    'Purchasing or unlocking this story grants personal reading access only and does not',
    'transfer copyright ownership or permit reproduction, redistribution, resale, or',
    'derivative works without prior written authorization from the author.',
    'Published and protected through CALLIGR (https://calligr.cc.cd).',
    'Support: support-calligr@v.cd',
  ];

  let cy = 236;
  for (const line of copyrightLines) {
    page.drawText(line, {
      x: 64,
      y: cy,
      size: 9.5,
      font: serif,
      color: muted,
    });
    cy -= 16;
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

export async function createLiterarySamplePdf(options: {
  title: string;
  authorName: string;
  category: string;
  chapters: Array<{ heading: string; body: string }>;
}): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const serif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Title Page
  const coverPage = pdfDoc.addPage([595.28, 841.89]);
  coverPage.drawText('CALLIGR EDITION', {
    x: 72,
    y: 740,
    size: 10,
    font: sans,
    color: rgb(0.357, 0.129, 0.714),
  });
  coverPage.drawText(options.title, {
    x: 72,
    y: 660,
    size: 28,
    font: serifBold,
    color: rgb(0.1, 0.1, 0.12),
    maxWidth: 450,
  });
  coverPage.drawText(`By ${options.authorName}`, {
    x: 72,
    y: 610,
    size: 14,
    font: serif,
    color: rgb(0.32, 0.32, 0.36),
  });
  coverPage.drawText(`${options.category}  ·  Published via Calligr.cc.cd`, {
    x: 72,
    y: 100,
    size: 9.5,
    font: sans,
    color: rgb(0.45, 0.45, 0.48),
  });

  // Chapters
  for (const chapter of options.chapters) {
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawText(chapter.heading, {
      x: 72,
      y: 750,
      size: 18,
      font: serifBold,
      color: rgb(0.12, 0.12, 0.14),
    });

    const words = chapter.body.split(/\s+/);
    let line = '';
    let y = 710;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (test.length > 78) {
        page.drawText(line, {
          x: 72,
          y,
          size: 12,
          font: serif,
          color: rgb(0.18, 0.18, 0.2),
        });
        y -= 20;
        line = word;
        if (y < 80) break;
      } else {
        line = test;
      }
    }
    if (line && y >= 80) {
      page.drawText(line, {
        x: 72,
        y,
        size: 12,
        font: serif,
        color: rgb(0.18, 0.18, 0.2),
      });
    }
  }

  return Buffer.from(await pdfDoc.save());
}
