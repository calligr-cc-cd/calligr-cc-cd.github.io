/**
 * pbfoPackager.ts
 * Author Packager & Random 256-bit Key Generator for .pbfo book folders.
 *
 * - Generates a fresh, cryptographically random 256-bit AES-GCM key per package.
 * - Encrypts each uploaded file (.pdf, .doc, .docx, .epub, .txt, images) into a .pbfc container,
 *   preserving original filename and MIME type both in the container header and inside the
 *   authenticated AES-GCM encrypted payload.
 * - Exports the complete BookName.pbfo/ directory via File System Access API (showDirectoryPicker)
 *   with automatic JSZip fallback (downloaded as BookName.pbfo) for non-Chromium browsers or iframes.
 */

import JSZip from 'jszip';
import type {
  PbfcContainerHeader,
  PbfcContainerPayload,
  PbfoContentEntry,
  PbfoExportMethod,
  PbfoManifest,
  PbfoPackageMetadata,
  PbfoPackageResult,
} from './pbfoTypes';

interface DirectoryHandleWritable {
  write: (data: string | Blob | ArrayBuffer) => Promise<void>;
  close: () => Promise<void>;
}

interface DirectoryPickerHandle {
  name: string;
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<DirectoryPickerHandle>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{ createWritable: () => Promise<DirectoryHandleWritable> }>;
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
    id?: string;
  }) => Promise<DirectoryPickerHandle>;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return bytesToHex(new Uint8Array(digest));
}

function sanitizeFolderSegment(input: string, fallback = 'Untitled-Book'): string {
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mimeMap: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    epub: 'application/epub+zip',
    txt: 'text/plain; charset=utf-8',
    md: 'text/markdown; charset=utf-8',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    svg: 'image/svg+xml',
  };
  return mimeMap[ext] || 'application/octet-stream';
}

export interface GeneratedPbfoKey {
  cryptoKey: CryptoKey;
  keyBase64: string;
  keyHex: string;
}

/**
 * Generates a cryptographically secure random 256-bit AES-GCM key
 * using the browser's native Web Crypto API.
 */
export async function generateRandomPbfoKey(): Promise<GeneratedPbfoKey> {
  const cryptoKey = await crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  );

  const rawBuffer = await crypto.subtle.exportKey('raw', cryptoKey);
  const rawBytes = new Uint8Array(rawBuffer);

  return {
    cryptoKey,
    keyBase64: bytesToBase64(rawBytes),
    keyHex: bytesToHex(rawBytes),
  };
}

/**
 * Encrypts a single source file into a .pbfc container payload using AES-GCM.
 * Both the container header and the encrypted inner envelope record original filename & MIME type.
 */
export async function encryptFileToPbfc(
  file: File,
  bookId: string,
  cryptoKey: CryptoKey,
  containerFilename: string
): Promise<{
  serializedJson: string;
  entry: PbfoContentEntry;
}> {
  const plainBuffer = await file.arrayBuffer();
  const mimeType = inferMimeType(file);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const createdAt = new Date().toISOString();
  const plaintextSha256Hex = await sha256Hex(plainBuffer);

  // Preserve original metadata inside the encrypted payload itself so tampering is detected
  const innerEnvelope = JSON.stringify({
    originalFilename: file.name,
    mimeType,
    saltBase64: bytesToBase64(salt),
    dataBase64: bytesToBase64(new Uint8Array(plainBuffer)),
  });
  const encodedEnvelope = new TextEncoder().encode(innerEnvelope);

  const header: PbfcContainerHeader = {
    containerFormat: 'pbfc',
    containerVersion: '1.0.0',
    bookId,
    originalFilename: file.name,
    mimeType,
    originalSizeBytes: file.size,
    ivBase64: bytesToBase64(iv),
    saltBase64: bytesToBase64(salt),
    createdAt,
  };

  // Bind container header metadata as AES-GCM Additional Authenticated Data (AAD)
  const aadBytes = new TextEncoder().encode(
    `${header.bookId}|${header.originalFilename}|${header.mimeType}|${header.saltBase64}`
  );

  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: aadBytes,
      tagLength: 128,
    },
    cryptoKey,
    encodedEnvelope
  );

  const payload: PbfcContainerPayload = {
    header,
    ciphertextBase64: bytesToBase64(new Uint8Array(ciphertextBuffer)),
  };

  const relativePath = `content/${containerFilename}`;
  const entry: PbfoContentEntry = {
    containerPath: relativePath,
    containerFilename,
    originalFilename: file.name,
    mimeType,
    originalSizeBytes: file.size,
    plaintextSha256Hex,
  };

  return {
    serializedJson: JSON.stringify(payload, null, 2),
    entry,
  };
}

/**
 * Builds an encrypted .pbfo package in memory from book metadata and source files.
 */
export async function buildPbfoPackage(
  metadata: PbfoPackageMetadata,
  files: File[]
): Promise<Omit<PbfoPackageResult, 'exportMethod'>> {
  if (!files || files.length === 0) {
    throw new Error('Select at least one book file (.pdf, .doc, .docx, .epub, .txt, image) to package.');
  }

  const createdAt = new Date().toISOString();
  const cleanTitleSlug = sanitizeFolderSegment(metadata.title, 'Calligr-Book');
  const randomSuffix = bytesToHex(crypto.getRandomValues(new Uint8Array(4)));
  const bookId = metadata.bookId?.trim() || `pbfo-${cleanTitleSlug.toLowerCase()}-${randomSuffix}`;
  const folderName = `${cleanTitleSlug}.pbfo`;

  const { cryptoKey, keyBase64, keyHex } = await generateRandomPbfoKey();

  const containers: PbfoPackageResult['containers'] = [];
  const contents: PbfoContentEntry[] = [];

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const stem = sanitizeFolderSegment(file.name.replace(/\.[^.]+$/, ''), `asset-${index + 1}`);
    const containerFilename = `${String(index + 1).padStart(2, '0')}-${stem}.pbfc`;
    const encrypted = await encryptFileToPbfc(file, bookId, cryptoKey, containerFilename);

    containers.push({
      relativePath: encrypted.entry.containerPath,
      containerFilename,
      serializedJson: encrypted.serializedJson,
      entry: encrypted.entry,
    });
    contents.push(encrypted.entry);
  }

  const manifest: PbfoManifest = {
    format: 'pbfo',
    formatVersion: '1.0.0',
    bookId,
    title: metadata.title.trim() || 'Untitled Book',
    author: metadata.author.trim() || 'Calligr Author',
    category: metadata.category?.trim() || undefined,
    priceUsd: metadata.priceUsd,
    description: metadata.description?.trim() || undefined,
    createdAt,
    encryption: {
      algorithm: 'AES-GCM',
      keyLengthBits: 256,
      ivLengthBytes: 12,
      saltLengthBytes: 16,
      keyFormat: 'base64',
    },
    contents,
    copyrightNotice: `© ${new Date().getFullYear()} ${metadata.author.trim() || 'Author'}. Published & encrypted via Calligr (.pbfo). All Rights Reserved.`,
  };

  return {
    bookId,
    folderName,
    manifest,
    keyBase64,
    keyHex,
    containers,
    createdAt,
  };
}

/**
 * Writes the .pbfo folder to the local filesystem using the Chromium File System Access API.
 */
export async function exportPbfoViaDirectoryPicker(
  pkg: Omit<PbfoPackageResult, 'exportMethod'>
): Promise<void> {
  const pickerWin = window as WindowWithDirectoryPicker;
  if (typeof pickerWin.showDirectoryPicker !== 'function') {
    throw new Error('FILE_SYSTEM_ACCESS_UNSUPPORTED');
  }

  const parentDir = await pickerWin.showDirectoryPicker({ mode: 'readwrite' });
  const pbfoDir = await parentDir.getDirectoryHandle(pkg.folderName, { create: true });
  const contentDir = await pbfoDir.getDirectoryHandle('content', { create: true });

  const manifestHandle = await pbfoDir.getFileHandle('manifest.json', { create: true });
  const manifestWriter = await manifestHandle.createWritable();
  await manifestWriter.write(JSON.stringify(pkg.manifest, null, 2));
  await manifestWriter.close();

  for (const item of pkg.containers) {
    const fileHandle = await contentDir.getFileHandle(item.containerFilename, { create: true });
    const writer = await fileHandle.createWritable();
    await writer.write(item.serializedJson);
    await writer.close();
  }
}

/**
 * JSZip fallback that packages BookName.pbfo/manifest.json + BookName.pbfo/content/*.pbfc
 * into a downloadable archive renamed to BookName.pbfo.
 */
export async function exportPbfoViaJsZip(
  pkg: Omit<PbfoPackageResult, 'exportMethod'>
): Promise<Blob> {
  const zip = new JSZip();
  const rootFolder = zip.folder(pkg.folderName);
  if (!rootFolder) {
    throw new Error('Could not initialize .pbfo archive.');
  }

  rootFolder.file('manifest.json', JSON.stringify(pkg.manifest, null, 2));

  const contentFolder = rootFolder.folder('content');
  if (!contentFolder) {
    throw new Error('Could not initialize content/ directory inside .pbfo archive.');
  }

  for (const item of pkg.containers) {
    contentFolder.file(item.containerFilename, item.serializedJson);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pkg.folderName; // e.g., BookName.pbfo
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return blob;
}

/**
 * Complete Author Packager pipeline:
 * 1. Generates a cryptographically random 256-bit AES-GCM key.
 * 2. Encrypts all uploaded files into .pbfc containers.
 * 3. Exports via File System Access API (showDirectoryPicker) when available,
 *    or falls back seamlessly to a JSZip archive named BookName.pbfo.
 */
export async function packageAndExportPbfo(
  metadata: PbfoPackageMetadata,
  files: File[],
  preferredMethod: 'auto' | PbfoExportMethod = 'auto'
): Promise<PbfoPackageResult> {
  const built = await buildPbfoPackage(metadata, files);

  if (preferredMethod === 'jszip-archive') {
    await exportPbfoViaJsZip(built);
    return { ...built, exportMethod: 'jszip-archive' };
  }

  const pickerWin = window as WindowWithDirectoryPicker;
  if (typeof pickerWin.showDirectoryPicker === 'function') {
    try {
      await exportPbfoViaDirectoryPicker(built);
      return { ...built, exportMethod: 'directory-picker' };
    } catch (err) {
      // If user explicitly cancelled the native folder picker, surface that cancellation
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Folder selection was cancelled before saving the .pbfo folder.');
      }
      // In cross-origin iframes (SecurityError) or restricted browsers, fall back to JSZip .pbfo export
      await exportPbfoViaJsZip(built);
      return { ...built, exportMethod: 'jszip-archive' };
    }
  }

  await exportPbfoViaJsZip(built);
  return { ...built, exportMethod: 'jszip-archive' };
}
