/**
 * pbfoReader.ts
 * Reader & Validator for .pbfo (Paid Book Folder) and .pbfc (Encrypted Content Container) packages.
 *
 * Security Architecture:
 * - Zero hardcoded encryption keys in client source code (safe for public GitHub repositories).
 * - Fetches the decryption key dynamically from the backend via fetchKeyFromBackend(bookId, userAuthToken)
 *   only after backend verification confirms the user purchased/owns the book.
 * - Decrypts .pbfc containers strictly in browser memory via Web Crypto API (AES-GCM) and returns
 *   ephemeral Blob + ObjectURL handles for secure rendering.
 */

import JSZip from 'jszip';
import type {
  DecryptedAsset,
  ParsedPbfcFile,
  PbfcContainerPayload,
  PbfoManifest,
  ValidatedPbfoPackage,
} from './pbfoTypes';

export interface ReadableDirectoryHandle {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<ReadableDirectoryEntry>;
}

export interface ReadableFileHandle {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

export type ReadableDirectoryEntry = ReadableDirectoryHandle | ReadableFileHandle;

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) {
    throw new Error('Invalid hex key format.');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Parses either a Base64 (44-char) or Hex (64-char) 256-bit AES-GCM key string
 * and imports it into the browser's Web Crypto subtle engine.
 */
async function importAesGcmKey(keyString: string): Promise<CryptoKey> {
  const trimmed = keyString.trim();
  if (!trimmed) {
    throw new Error('A valid decryption key is required to unlock this .pbfo book.');
  }

  let keyBytes: Uint8Array;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    keyBytes = hexToBytes(trimmed);
  } else {
    keyBytes = base64ToBytes(trimmed);
  }

  if (keyBytes.byteLength !== 32) {
    throw new Error(
      `Invalid key length (${keyBytes.byteLength * 8} bits). Expected a 256-bit AES-GCM key.`
    );
  }

  const keyArrayBuffer = new ArrayBuffer(keyBytes.byteLength);
  new Uint8Array(keyArrayBuffer).set(keyBytes);

  return crypto.subtle.importKey(
    'raw',
    keyArrayBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

function assertValidManifest(raw: unknown): PbfoManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid manifest.json: expected a JSON object.');
  }
  const m = raw as Partial<PbfoManifest>;
  if (m.format !== 'pbfo' || !m.bookId || !m.title || !Array.isArray(m.contents)) {
    throw new Error(
      'Invalid manifest.json: missing required .pbfo format fields (format, bookId, title, contents).'
    );
  }
  if (!m.encryption || m.encryption.algorithm !== 'AES-GCM' || m.encryption.keyLengthBits !== 256) {
    throw new Error('Unsupported encryption descriptor in manifest.json. Expected AES-GCM 256-bit.');
  }
  return m as PbfoManifest;
}

function assertValidPbfcContainer(raw: unknown, filename: string): PbfcContainerPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Invalid .pbfc container "${filename}": expected JSON payload.`);
  }
  const c = raw as Partial<PbfcContainerPayload>;
  if (
    !c.header ||
    c.header.containerFormat !== 'pbfc' ||
    !c.header.bookId ||
    !c.header.originalFilename ||
    !c.header.mimeType ||
    !c.header.ivBase64 ||
    !c.header.saltBase64 ||
    !c.ciphertextBase64
  ) {
    throw new Error(`Corrupted .pbfc container header in "${filename}".`);
  }
  return c as PbfcContainerPayload;
}

async function collectFilesFromDirectoryHandle(
  dirHandle: ReadableDirectoryHandle,
  prefix = ''
): Promise<Map<string, File>> {
  const map = new Map<string, File>();
  for await (const entry of dirHandle.values()) {
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.kind === 'file') {
      const file = await entry.getFile();
      map.set(relPath, file);
    } else if (entry.kind === 'directory') {
      const nested = await collectFilesFromDirectoryHandle(entry, relPath);
      nested.forEach((val, key) => map.set(key, val));
    }
  }
  return map;
}

function isDirectoryHandle(
  source: ReadableDirectoryHandle | FileList | File[] | File
): source is ReadableDirectoryHandle {
  return typeof source === 'object' && source !== null && 'kind' in source && source.kind === 'directory';
}

/**
 * Validates a .pbfo folder provided via:
 * 1) File System Access API DirectoryHandle
 * 2) <input type="file" webkitdirectory /> FileList / File[]
 * 3) A single .pbfo JSZip archive File
 */
export async function validatePbfoInput(
  source: ReadableDirectoryHandle | FileList | File[] | File
): Promise<ValidatedPbfoPackage> {
  let folderName = '';
  const relativeFileTexts = new Map<string, string>();
  let coverBlob: Blob | undefined;

  // Case 1: Native FileSystemDirectoryHandle
  if (isDirectoryHandle(source)) {
    folderName = source.name;
    if (!folderName.toLowerCase().endsWith('.pbfo')) {
      throw new Error(
        `Invalid folder "${folderName}". Only directories ending with .pbfo are accepted.`
      );
    }
    const collected = await collectFilesFromDirectoryHandle(source);
    for (const [relPath, file] of collected.entries()) {
      if (relPath === 'manifest.json' || relPath.toLowerCase().endsWith('.pbfc')) {
        relativeFileTexts.set(relPath, await file.text());
      } else if (relPath.toLowerCase().startsWith('cover.')) {
        coverBlob = file;
      }
    }
  }
  // Case 2: Single .pbfo archive exported via JSZip fallback
  else if (source instanceof File) {
    folderName = source.name;
    if (!folderName.toLowerCase().endsWith('.pbfo')) {
      throw new Error(
        `Invalid file "${folderName}". Only .pbfo book folders or .pbfo packages are accepted.`
      );
    }
    const zip = await JSZip.loadAsync(await source.arrayBuffer());
    const entryNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);

    for (const entryPath of entryNames) {
      // Strip optional top-level "<BookName>.pbfo/" folder inside the zip
      const normalized = entryPath.replace(/^[^/]+\.pbfo\//i, '');
      if (normalized === 'manifest.json' || normalized.toLowerCase().endsWith('.pbfc')) {
        relativeFileTexts.set(normalized, await zip.files[entryPath].async('string'));
      } else if (normalized.toLowerCase().startsWith('cover.')) {
        coverBlob = await zip.files[entryPath].async('blob');
      }
    }
  }
  // Case 3: <input type="file" webkitdirectory /> FileList or File[]
  else {
    const fileArray = Array.from(source);
    if (fileArray.length === 0) {
      throw new Error('The selected .pbfo directory is empty.');
    }

    // If the user selected a single .pbfo archive via file input
    if (
      fileArray.length === 1 &&
      !fileArray[0].webkitRelativePath &&
      fileArray[0].name.toLowerCase().endsWith('.pbfo')
    ) {
      return validatePbfoInput(fileArray[0]);
    }

    const firstRel = fileArray[0].webkitRelativePath || fileArray[0].name;
    const segments = firstRel.split('/').filter(Boolean);
    const pbfoSegmentIndex = segments.findIndex((seg) => seg.toLowerCase().endsWith('.pbfo'));

    if (pbfoSegmentIndex === -1) {
      throw new Error(
        'Invalid folder selection. The uploaded directory must end with .pbfo (e.g., BookName.pbfo/).'
      );
    }

    folderName = segments[pbfoSegmentIndex];

    for (const file of fileArray) {
      const rel = file.webkitRelativePath || file.name;
      const parts = rel.split('/').filter(Boolean);
      const innerPath = parts.slice(pbfoSegmentIndex + 1).join('/');
      if (!innerPath) continue;

      if (innerPath === 'manifest.json' || innerPath.toLowerCase().endsWith('.pbfc')) {
        relativeFileTexts.set(innerPath, await file.text());
      } else if (innerPath.toLowerCase().startsWith('cover.')) {
        coverBlob = file;
      }
    }
  }

  // Validate manifest.json presence & structure
  const manifestRawText = relativeFileTexts.get('manifest.json');
  if (!manifestRawText) {
    throw new Error(
      `Invalid .pbfo package "${folderName}": missing required manifest.json at package root.`
    );
  }

  let parsedManifestJson: unknown;
  try {
    parsedManifestJson = JSON.parse(manifestRawText);
  } catch {
    throw new Error('Invalid .pbfo package: manifest.json is not valid JSON.');
  }
  const manifest = assertValidManifest(parsedManifestJson);

  // Validate .pbfc container files
  const pbfcFiles: ParsedPbfcFile[] = [];
  for (const [relPath, text] of relativeFileTexts.entries()) {
    if (!relPath.toLowerCase().endsWith('.pbfc')) continue;
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new Error(`Invalid .pbfc file "${relPath}": corrupted JSON container.`);
    }
    const payload = assertValidPbfcContainer(parsedJson, relPath);
    if (payload.header.bookId !== manifest.bookId) {
      throw new Error(
        `Container "${relPath}" belongs to book "${payload.header.bookId}", expected "${manifest.bookId}".`
      );
    }
    const containerFilename = relPath.split('/').pop() || relPath;
    pbfcFiles.push({
      relativePath: relPath,
      containerFilename,
      payload,
    });
  }

  if (pbfcFiles.length === 0) {
    throw new Error(
      `Invalid .pbfo package "${folderName}": no valid .pbfc encrypted content files were found.`
    );
  }

  return {
    folderName,
    manifest,
    pbfcFiles,
    coverBlob,
  };
}

/**
 * Dynamic backend key retrieval function.
 * NEVER hardcodes decryption keys in client source code (safe for public GitHub repos).
 *
 * The backend verifies `userAuthToken` (and/or session cookies) and checks that
 * the reader has purchased or owns `bookId` before releasing the key.
 */
export async function fetchKeyFromBackend(
  bookId: string,
  userAuthToken: string
): Promise<string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (userAuthToken.trim()) {
    headers.Authorization = `Bearer ${userAuthToken.trim()}`;
    headers['x-calligr-session'] = userAuthToken.trim();
  }

  const response = await fetch(`/api/pbfo/books/${encodeURIComponent(bookId)}/key`, {
    method: 'GET',
    credentials: 'include',
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as {
    keyBase64?: string;
    error?: string;
  };

  if (!response.ok || !data.keyBase64) {
    throw new Error(
      data.error ||
        `Access denied (${response.status}): confirm your purchase or enter your Key PDF decryption key.`
    );
  }

  return data.keyBase64;
}

/**
 * Decrypts all validated .pbfc containers strictly in memory using Web Crypto API (AES-GCM),
 * verifies original MIME/filename inside the authenticated envelope, and returns usable
 * Blob + ObjectURL objects for browser rendering.
 */
export async function decryptPbfoPackage(
  validated: ValidatedPbfoPackage,
  decryptionKey: string
): Promise<DecryptedAsset[]> {
  const cryptoKey = await importAesGcmKey(decryptionKey);
  const assets: DecryptedAsset[] = [];

  try {
    for (const item of validated.pbfcFiles) {
      const { header, ciphertextBase64 } = item.payload;
      const ivBytes = base64ToBytes(header.ivBase64);
      const ciphertextBytes = base64ToBytes(ciphertextBase64);
      const aadBytes = new TextEncoder().encode(
        `${header.bookId}|${header.originalFilename}|${header.mimeType}|${header.saltBase64}`
      );

      const ivBuffer = new ArrayBuffer(ivBytes.byteLength);
      new Uint8Array(ivBuffer).set(ivBytes);

      const cipherBuffer = new ArrayBuffer(ciphertextBytes.byteLength);
      new Uint8Array(cipherBuffer).set(ciphertextBytes);

      const plainBuffer = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: ivBuffer,
          additionalData: aadBytes,
          tagLength: 128,
        },
        cryptoKey,
        cipherBuffer
      );

      const envelopeText = new TextDecoder().decode(plainBuffer);
      const envelope = JSON.parse(envelopeText) as {
        originalFilename: string;
        mimeType: string;
        saltBase64: string;
        dataBase64: string;
      };

      const fileBytes = base64ToBytes(envelope.dataBase64);
      const safeFileBuffer = new ArrayBuffer(fileBytes.byteLength);
      new Uint8Array(safeFileBuffer).set(fileBytes);

      const mimeType = envelope.mimeType || header.mimeType || 'application/octet-stream';
      const originalFilename = envelope.originalFilename || header.originalFilename;
      const blob = new Blob([safeFileBuffer], { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);

      let textPreview: string | undefined;
      if (
        mimeType.startsWith('text/') ||
        originalFilename.toLowerCase().endsWith('.txt') ||
        originalFilename.toLowerCase().endsWith('.md')
      ) {
        textPreview = new TextDecoder().decode(safeFileBuffer);
      }

      assets.push({
        containerPath: item.relativePath,
        containerFilename: item.containerFilename,
        originalFilename,
        mimeType,
        sizeBytes: blob.size,
        blob,
        objectUrl,
        textPreview,
      });
    }

    return assets;
  } catch (err) {
    revokeDecryptedAssets(assets);
    if (err instanceof DOMException && err.name === 'OperationError') {
      throw new Error(
        'Decryption failed: the provided key does not match this .pbfo book or a .pbfc file was modified.'
      );
    }
    throw err;
  }
}

/**
 * Releases all ephemeral in-memory Object URLs created during a reading session.
 */
export function revokeDecryptedAssets(assets: DecryptedAsset[]): void {
  for (const asset of assets) {
    try {
      URL.revokeObjectURL(asset.objectUrl);
    } catch {
      // Ignore already-revoked URLs
    }
  }
}
