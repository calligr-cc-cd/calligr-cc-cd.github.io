/**
 * pbfoTypes.ts
 * Strict TypeScript interfaces for the Calligr .pbfo (Paid Book Folder)
 * and .pbfc (Encrypted Book Content Container) specification.
 *
 * Security Principle: No encryption or decryption keys are ever hardcoded
 * in client-side source code. Keys are generated dynamically per package
 * via Web Crypto API and stored/verified only on the backend.
 */

export type SupportedBookExtension =
  | 'pdf'
  | 'doc'
  | 'docx'
  | 'epub'
  | 'txt'
  | 'md'
  | 'png'
  | 'jpg'
  | 'jpeg'
  | 'webp'
  | 'svg'
  | string;

export interface PbfoContentEntry {
  /** Relative path inside the .pbfo folder, e.g. "content/chapter-1.pbfc" */
  containerPath: string;
  /** Container filename, e.g. "chapter-1.pbfc" */
  containerFilename: string;
  /** Original unencrypted filename preserved for display & restoration */
  originalFilename: string;
  /** Original MIME type, e.g. "application/pdf" */
  mimeType: string;
  /** Original unencrypted byte size */
  originalSizeBytes: number;
  /** SHA-256 hex digest of the original plaintext bytes (for integrity checks) */
  plaintextSha256Hex: string;
}

export interface PbfoEncryptionDescriptor {
  algorithm: 'AES-GCM';
  keyLengthBits: 256;
  ivLengthBytes: 12;
  saltLengthBytes: 16;
  keyFormat: 'base64';
}

export interface PbfoManifest {
  format: 'pbfo';
  formatVersion: '1.0.0';
  /** Unique book identifier used to request keys from the backend */
  bookId: string;
  title: string;
  author: string;
  category?: string;
  priceUsd?: number;
  description?: string;
  createdAt: string;
  /** Optional relative path to cover image inside .pbfo or URL */
  coverFilename?: string;
  encryption: PbfoEncryptionDescriptor;
  /** List of .pbfc encrypted container entries inside this .pbfo folder */
  contents: PbfoContentEntry[];
  copyrightNotice: string;
}

export interface PbfcContainerHeader {
  containerFormat: 'pbfc';
  containerVersion: '1.0.0';
  bookId: string;
  /** Original filename before encryption */
  originalFilename: string;
  /** Original MIME type before encryption */
  mimeType: string;
  originalSizeBytes: number;
  /** Base64-encoded 96-bit (12-byte) AES-GCM Initialization Vector */
  ivBase64: string;
  /** Base64-encoded 128-bit (16-byte) random per-container salt */
  saltBase64: string;
  createdAt: string;
}

export interface PbfcContainerPayload {
  header: PbfcContainerHeader;
  /**
   * Base64-encoded AES-GCM ciphertext of a serialized envelope containing
   * originalFilename, mimeType, salt, and raw file bytes.
   */
  ciphertextBase64: string;
}

export interface DecryptedAsset {
  containerPath: string;
  containerFilename: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  /** In-memory decrypted Blob ready for safe preview or download */
  blob: Blob;
  /** Ephemeral Object URL created via URL.createObjectURL(blob) */
  objectUrl: string;
  /** Optional UTF-8 preview string for text/markdown/html files */
  textPreview?: string;
}

export interface PbfoPackageMetadata {
  bookId?: string;
  title: string;
  author: string;
  category?: string;
  priceUsd?: number;
  description?: string;
}

export type PbfoExportMethod = 'directory-picker' | 'jszip-archive';

export interface PbfoPackageResult {
  bookId: string;
  folderName: string;
  manifest: PbfoManifest;
  /** Randomly generated 256-bit key in Base64 (for backend vault storage) */
  keyBase64: string;
  /** Randomly generated 256-bit key in Hex (human-readable verification) */
  keyHex: string;
  /** Export method used to save the .pbfo package */
  exportMethod: PbfoExportMethod;
  /** Generated .pbfc container files ready for directory write or zipping */
  containers: Array<{
    relativePath: string;
    containerFilename: string;
    serializedJson: string;
    entry: PbfoContentEntry;
  }>;
  createdAt: string;
}

export interface ParsedPbfcFile {
  relativePath: string;
  containerFilename: string;
  payload: PbfcContainerPayload;
}

export interface ValidatedPbfoPackage {
  folderName: string;
  manifest: PbfoManifest;
  pbfcFiles: ParsedPbfcFile[];
  coverBlob?: Blob;
}
