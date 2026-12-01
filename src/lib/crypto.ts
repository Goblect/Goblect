/**
 * Goblect — Client-Side Cryptography, Text Encryption, Archive & .gob Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Supports:
 *   - .gob v2: Double-layer AES-256-GCM with AAD-authenticated headers and
 *              single-file or safe multi-file ZIP archive payloads.
 *   - .gob v1 (Goblect & legacy Gob-Goblet): Full backward-compatible parsing
 *              and decryption (including optional legacy pepper for old containers).
 *   - gobtext1: Portable versioned AES-256-GCM text encryption format.
 */

import { zipSync, unzipSync } from 'fflate';
import { GOBLECT_CONFIG } from './config';
import {
  base64ToBytes,
  base64UrlToBytes,
  bytesToBase64,
  bytesToBase64Url,
  zeroizeBytes,
} from './format';

export class GoblectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoblectError';
  }
}

export type GobPayloadKind = 'file' | 'archive';

export interface GobOuterEnvelope {
  version: number;
  isLegacyFormat: boolean;
  kdf: string;
  outerSalt: Uint8Array;
  outerIv: Uint8Array;
  outerIterations: number;
  aadString: string | null;
  payload: Uint8Array;
}

export interface GobInnerContainer {
  version: number;
  kind: GobPayloadKind;
  timestamp: string | null;
  originalName: string;
  originalSize?: number;
  innerSalt: Uint8Array;
  innerIv: Uint8Array;
  innerIterations: number;
  ciphertext: Uint8Array;
}

export interface ExtractedArchiveEntry {
  path: string;
  bytes: Uint8Array;
  size: number;
}

const NOTICE_END = GOBLECT_CONFIG.GOB_END_MARKER;

const NOTICE_LINES = [
  '--- GOBLECT PROTECTED FILE ---',
  'This file has been placed under the protection of Goblect.',
  'Everything is encrypted and decrypted 100% locally in your browser.',
  'A correct password is required to access its contents.',
  'Do not modify or delete the data below this notice.',
  'Renaming this file is permitted and will not affect decryption.',
  NOTICE_END,
].join('\n');

export function isCryptoSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.crypto != null &&
    typeof window.crypto.subtle?.importKey === 'function' &&
    typeof window.crypto.subtle?.deriveKey === 'function' &&
    typeof window.crypto.subtle?.encrypt === 'function' &&
    typeof window.crypto.subtle?.decrypt === 'function' &&
    typeof window.crypto.subtle?.digest === 'function' &&
    typeof window.crypto.getRandomValues === 'function'
  );
}

export function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65536) {
    const end = Math.min(offset + 65536, length);
    crypto.getRandomValues(buf.subarray(offset, end));
  }
  return buf;
}

export function toGobFilename(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  const base = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  return `${base}.gob`;
}

export function isGobFile(text: string): boolean {
  return text.trimStart().startsWith(GOBLECT_CONFIG.GOB_MAGIC);
}

function decodeLegacyPepper(pepper: string): Uint8Array {
  if (!pepper) return new Uint8Array(0);
  if (pepper.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(pepper)) {
    const bytes = new Uint8Array(pepper.length / 2);
    for (let i = 0; i < pepper.length; i += 2) {
      bytes[i / 2] = parseInt(pepper.slice(i, i + 2), 16);
    }
    return bytes;
  }
  return new TextEncoder().encode(pepper);
}

export async function deriveAesGcmKey(
  password: string,
  saltBytes: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  try {
    const passwordBytes = new TextEncoder().encode(password);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBytes,
      { name: 'PBKDF2' },
      false,
      ['deriveKey'],
    );

    const key = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes as BufferSource,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    zeroizeBytes(passwordBytes);
    return key;
  } catch {
    throw new GoblectError('Failed to derive encryption key locally. Please try again.');
  }
}

export async function aesgcmEncrypt(
  plainBytes: Uint8Array,
  cryptoKey: CryptoKey,
  iv: Uint8Array,
  aad?: Uint8Array,
): Promise<Uint8Array> {
  try {
    const params: AesGcmParams = aad
      ? { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource }
      : { name: 'AES-GCM', iv: iv as BufferSource };
    const buf = await crypto.subtle.encrypt(params, cryptoKey, plainBytes as BufferSource);
    return new Uint8Array(buf);
  } catch {
    throw new GoblectError('Encryption failed unexpectedly. Please try again.');
  }
}

export async function aesgcmDecrypt(
  cipherBytes: Uint8Array,
  cryptoKey: CryptoKey,
  iv: Uint8Array,
  aad?: Uint8Array,
): Promise<Uint8Array> {
  try {
    const params: AesGcmParams = aad
      ? { name: 'AES-GCM', iv: iv as BufferSource, additionalData: aad as BufferSource }
      : { name: 'AES-GCM', iv: iv as BufferSource };
    const buf = await crypto.subtle.decrypt(params, cryptoKey, cipherBytes as BufferSource);
    return new Uint8Array(buf);
  } catch {
    throw new GoblectError('Incorrect password, tampered header, or corrupt file.');
  }
}

function buildInnerContainer(params: {
  kind: GobPayloadKind;
  originalName: string;
  originalSize: number;
  innerSalt: Uint8Array;
  innerIv: Uint8Array;
  innerIterations: number;
  ciphertext: Uint8Array;
}): Uint8Array {
  const inner = {
    version: GOBLECT_CONFIG.GOB_VERSION,
    kind: params.kind,
    timestamp: new Date().toISOString(),
    originalName: params.originalName,
    originalSize: params.originalSize,
    kdf: 'PBKDF2-HMAC-SHA256',
    innerIterations: params.innerIterations,
    innerSalt: bytesToBase64(params.innerSalt),
    innerIv: bytesToBase64(params.innerIv),
    ciphertext: bytesToBase64(params.ciphertext),
  };
  return new TextEncoder().encode(JSON.stringify(inner));
}

function buildGobFileV2(params: {
  outerSalt: Uint8Array;
  outerIv: Uint8Array;
  outerIterations: number;
  aadString: string;
  payload: Uint8Array;
}): string {
  const envelope = JSON.stringify({
    v: GOBLECT_CONFIG.GOB_VERSION,
    kdf: 'PBKDF2-HMAC-SHA256',
    outerIterations: params.outerIterations,
    aad: params.aadString,
    outerSalt: bytesToBase64(params.outerSalt),
    outerIv: bytesToBase64(params.outerIv),
    payload: bytesToBase64(params.payload),
  });

  return [
    GOBLECT_CONFIG.GOB_MAGIC,
    String(GOBLECT_CONFIG.GOB_VERSION),
    NOTICE_LINES,
    btoa(envelope),
  ].join('\n');
}

export function parseGobFile(text: string): GobOuterEnvelope {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  if (lines[0]?.trim() !== GOBLECT_CONFIG.GOB_MAGIC) {
    throw new GoblectError(
      'This does not appear to be a Goblect .gob file. The magic header is missing or corrupt.',
    );
  }

  const version = parseInt(lines[1]?.trim() ?? '', 10);
  if (Number.isNaN(version)) {
    throw new GoblectError('Goblect file has an unreadable version number.');
  }
  if (version !== 1 && version !== 2) {
    throw new GoblectError(`This .gob file was created with unsupported version ${version}.`);
  }

  const endIdx = lines.findIndex((l) => l.trim() === NOTICE_END);
  if (endIdx === -1) {
    throw new GoblectError('Goblect file notice block is malformed or missing.');
  }

  const isLegacyGobGoblet = lines
    .slice(2, endIdx)
    .some((l) => l.includes('GOB GOBLET PROTECTED FILE'));

  const payloadB64 = lines.slice(endIdx + 1).join('').trim();
  if (!payloadB64) {
    throw new GoblectError('Goblect file is empty — no encrypted data found.');
  }

  let envelopeText: string;
  try {
    envelopeText = atob(payloadB64);
  } catch {
    throw new GoblectError('Goblect file data is corrupted (invalid base64).');
  }

  let envelope: Record<string, unknown>;
  try {
    envelope = JSON.parse(envelopeText) as Record<string, unknown>;
  } catch {
    throw new GoblectError('Goblect file data is corrupted (invalid envelope JSON).');
  }

  for (const field of ['outerSalt', 'outerIv', 'payload'] as const) {
    if (typeof envelope[field] !== 'string' || !envelope[field]) {
      throw new GoblectError(`Goblect file is missing required field: ${field}.`);
    }
  }

  let outerSalt: Uint8Array;
  let outerIv: Uint8Array;
  let payload: Uint8Array;

  try {
    outerSalt = base64ToBytes(envelope.outerSalt as string);
    outerIv = base64ToBytes(envelope.outerIv as string);
    payload = base64ToBytes(envelope.payload as string);
  } catch {
    throw new GoblectError('Goblect file contains invalid base64 fields.');
  }

  if (outerSalt.length !== GOBLECT_CONFIG.SALT_BYTES) {
    throw new GoblectError('Goblect file: outerSalt must be 16 bytes.');
  }
  if (outerIv.length !== GOBLECT_CONFIG.IV_BYTES) {
    throw new GoblectError('Goblect file: outerIv must be 12 bytes.');
  }
  if (payload.length < 16) {
    throw new GoblectError('Goblect file: payload is too short.');
  }

  const hasExplicitIterations = typeof envelope.outerIterations === 'number';
  const isLegacyFormat = version === 1 && (isLegacyGobGoblet || !hasExplicitIterations);

  const outerIterations =
    typeof envelope.outerIterations === 'number' &&
    envelope.outerIterations >= 10_000 &&
    envelope.outerIterations <= 5_000_000
      ? envelope.outerIterations
      : isLegacyFormat
        ? GOBLECT_CONFIG.LEGACY_V1_ITERATIONS
        : GOBLECT_CONFIG.OUTER_KDF_ITERATIONS;

  const aadString = typeof envelope.aad === 'string' ? envelope.aad : null;
  const kdf = typeof envelope.kdf === 'string' ? envelope.kdf : 'PBKDF2-HMAC-SHA256';

  return {
    version,
    isLegacyFormat,
    kdf,
    outerSalt,
    outerIv,
    outerIterations,
    aadString,
    payload,
  };
}

export function parseInnerContainer(
  innerBytes: Uint8Array,
  outerEnvelope: GobOuterEnvelope,
): GobInnerContainer {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(innerBytes);
  } catch {
    throw new GoblectError('Inner container could not be decoded as UTF-8.');
  }

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }

  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }

  for (const field of ['originalName', 'innerSalt', 'innerIv', 'ciphertext'] as const) {
    if (typeof obj[field] !== 'string' || !obj[field]) {
      throw new GoblectError(`Inner container is missing required field: ${field}.`);
    }
  }

  let innerSalt: Uint8Array;
  let innerIv: Uint8Array;
  let ciphertext: Uint8Array;

  try {
    innerSalt = base64ToBytes(obj.innerSalt as string);
    innerIv = base64ToBytes(obj.innerIv as string);
    ciphertext = base64ToBytes(obj.ciphertext as string);
  } catch {
    throw new GoblectError('Inner container contains invalid base64 fields.');
  }

  if (innerSalt.length !== GOBLECT_CONFIG.SALT_BYTES) {
    throw new GoblectError('Inner container: innerSalt must be 16 bytes.');
  }
  if (innerIv.length !== GOBLECT_CONFIG.IV_BYTES) {
    throw new GoblectError('Inner container: innerIv must be 12 bytes.');
  }
  if (ciphertext.length < 16) {
    throw new GoblectError('Inner container: ciphertext is too short.');
  }

  const innerIterations =
    typeof obj.innerIterations === 'number' &&
    obj.innerIterations >= 10_000 &&
    obj.innerIterations <= 5_000_000
      ? obj.innerIterations
      : outerEnvelope.isLegacyFormat
        ? GOBLECT_CONFIG.LEGACY_V1_ITERATIONS
        : GOBLECT_CONFIG.INNER_KDF_ITERATIONS;

  const kind: GobPayloadKind = obj.kind === 'archive' ? 'archive' : 'file';

  return {
    version: typeof obj.version === 'number' ? obj.version : outerEnvelope.version,
    kind,
    timestamp: typeof obj.timestamp === 'string' ? obj.timestamp : null,
    originalName: obj.originalName as string,
    originalSize: typeof obj.originalSize === 'number' ? obj.originalSize : undefined,
    innerSalt,
    innerIv,
    innerIterations,
    ciphertext,
  };
}

// ─── Single-File & Multi-File Archive Encryption ──────────────────────────────

function validateArchivePath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('\0')) {
    throw new GoblectError(`Invalid archive entry name: "${rawPath}".`);
  }
  if (/^[a-zA-Z]:/.test(normalized)) {
    throw new GoblectError(`Absolute drive path rejected in archive: "${rawPath}".`);
  }
  const parts = normalized.split('/').filter(Boolean);
  if (parts.some((p) => p === '..' || p === '.')) {
    throw new GoblectError(`Path traversal sequence rejected in archive: "${rawPath}".`);
  }
  return parts.join('/');
}

export function packageFilesToZip(files: { name: string; bytes: Uint8Array }[]): Uint8Array {
  if (files.length === 0) {
    throw new GoblectError('Select at least one file to package.');
  }
  if (files.length > GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES) {
    throw new GoblectError(
      `Archive entry limit exceeded (max ${GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES} files).`,
    );
  }

  const entries: Record<string, Uint8Array> = {};
  let totalBytes = 0;
  for (const f of files) {
    totalBytes += f.bytes.byteLength;
    if (totalBytes > GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES) {
      throw new GoblectError(
        `Combined file size exceeds ${Math.round(GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES / (1024 * 1024))} MiB limit.`,
      );
    }
    const safePath = validateArchivePath(f.name);
    entries[safePath] = f.bytes;
  }

  return zipSync(entries, { level: 6 });
}

export function extractZipSafely(zipBytes: Uint8Array): ExtractedArchiveEntry[] {
  let totalUncompressed = 0;
  let entryCount = 0;
  const compressedLen = Math.max(1, zipBytes.byteLength);

  const rawMap = unzipSync(zipBytes, {
    filter: (file) => {
      entryCount++;
      if (entryCount > GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES) {
        throw new GoblectError(
          `Archive rejected: exceeds maximum ${GOBLECT_CONFIG.MAX_ARCHIVE_ENTRIES} entries.`,
        );
      }
      validateArchivePath(file.name);
      totalUncompressed += file.originalSize;
      if (totalUncompressed > GOBLECT_CONFIG.MAX_ARCHIVE_UNCOMPRESSED_BYTES) {
        throw new GoblectError(
          `Archive rejected: uncompressed size exceeds ${Math.round(GOBLECT_CONFIG.MAX_ARCHIVE_UNCOMPRESSED_BYTES / (1024 * 1024))} MiB safety limit.`,
        );
      }
      if (totalUncompressed / compressedLen > GOBLECT_CONFIG.MAX_ARCHIVE_COMPRESSION_RATIO) {
        throw new GoblectError('Archive rejected: suspicious compression ratio (potential zip bomb).');
      }
      return true;
    },
  });

  const out: ExtractedArchiveEntry[] = [];
  for (const [entryPath, bytes] of Object.entries(rawMap)) {
    if (entryPath.endsWith('/')) continue; // directory marker
    const safePath = validateArchivePath(entryPath);
    out.push({ path: safePath, bytes, size: bytes.byteLength });
  }
  return out;
}

export async function protectFileLocally(
  fileBytes: Uint8Array,
  originalName: string,
  password: string,
  onProgress?: (stage: string) => void,
  kind: GobPayloadKind = 'file',
): Promise<{ gobBytes: Uint8Array; gobFilename: string }> {
  if (fileBytes.byteLength > GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES) {
    throw new GoblectError(
      `File exceeds the ${Math.round(GOBLECT_CONFIG.MAX_SINGLE_FILE_BYTES / (1024 * 1024))} MiB browser AES-GCM buffer limit.`,
    );
  }

  const innerSalt = randomBytes(GOBLECT_CONFIG.SALT_BYTES);
  const innerIv = randomBytes(GOBLECT_CONFIG.IV_BYTES);

  onProgress?.('Deriving inner protection key locally (600,000 PBKDF2 rounds)...');
  const innerKey = await deriveAesGcmKey(
    password,
    innerSalt,
    GOBLECT_CONFIG.INNER_KDF_ITERATIONS,
  );

  const innerAadStr = `goblect:v2:inner:${kind}:${GOBLECT_CONFIG.INNER_KDF_ITERATIONS}`;
  const innerAad = new TextEncoder().encode(innerAadStr);

  onProgress?.('Sealing payload with AES-256-GCM...');
  const ciphertext = await aesgcmEncrypt(fileBytes, innerKey, innerIv, innerAad);

  const innerBytes = buildInnerContainer({
    kind,
    originalName,
    originalSize: fileBytes.byteLength,
    innerSalt,
    innerIv,
    innerIterations: GOBLECT_CONFIG.INNER_KDF_ITERATIONS,
    ciphertext,
  });

  const outerSalt = randomBytes(GOBLECT_CONFIG.SALT_BYTES);
  const outerIv = randomBytes(GOBLECT_CONFIG.IV_BYTES);

  onProgress?.('Deriving outer metadata-hiding envelope key...');
  const outerKey = await deriveAesGcmKey(
    password,
    outerSalt,
    GOBLECT_CONFIG.OUTER_KDF_ITERATIONS,
  );

  const outerAadStr = `goblect:v2:outer:PBKDF2-HMAC-SHA256:${GOBLECT_CONFIG.OUTER_KDF_ITERATIONS}`;
  const outerAad = new TextEncoder().encode(outerAadStr);

  onProgress?.('Assembling authenticated .gob container...');
  const payload = await aesgcmEncrypt(innerBytes, outerKey, outerIv, outerAad);
  zeroizeBytes(innerBytes);

  const gobText = buildGobFileV2({
    outerSalt,
    outerIv,
    outerIterations: GOBLECT_CONFIG.OUTER_KDF_ITERATIONS,
    aadString: outerAadStr,
    payload,
  });

  return {
    gobBytes: new TextEncoder().encode(gobText),
    gobFilename: toGobFilename(originalName),
  };
}

export async function retrieveFileLocally(
  gobEnvelope: GobOuterEnvelope,
  password: string,
  onProgress?: (stage: string) => void,
  onMeta?: (meta: {
    originalName: string;
    timestamp: string | null;
    kind: GobPayloadKind;
    version: number;
  }) => void,
  legacyPepper = '',
): Promise<{
  plainBytes: Uint8Array;
  originalName: string;
  timestamp: string | null;
  kind: GobPayloadKind;
  version: number;
}> {
  onProgress?.('Examining the outer seal locally...');
  const outerKey = await deriveAesGcmKey(
    password,
    gobEnvelope.outerSalt,
    gobEnvelope.outerIterations,
  );

  const outerAad =
    gobEnvelope.version >= 2 && gobEnvelope.aadString
      ? new TextEncoder().encode(gobEnvelope.aadString)
      : undefined;

  const innerBytes = await aesgcmDecrypt(
    gobEnvelope.payload,
    outerKey,
    gobEnvelope.outerIv,
    outerAad,
  );

  onProgress?.('Unwrapping container metadata...');
  const inner = parseInnerContainer(innerBytes, gobEnvelope);
  zeroizeBytes(innerBytes);

  onMeta?.({
    originalName: inner.originalName,
    timestamp: inner.timestamp,
    kind: inner.kind,
    version: gobEnvelope.version,
  });

  onProgress?.('Deriving inner decryption key locally...');
  let effectiveInnerSalt = inner.innerSalt;
  if (gobEnvelope.isLegacyFormat && legacyPepper) {
    const pepperBytes = decodeLegacyPepper(legacyPepper);
    const combined = new Uint8Array(pepperBytes.length + inner.innerSalt.length);
    combined.set(pepperBytes, 0);
    combined.set(inner.innerSalt, pepperBytes.length);
    effectiveInnerSalt = combined;
  }

  const innerKey = await deriveAesGcmKey(
    password,
    effectiveInnerSalt,
    inner.innerIterations,
  );

  const innerAad =
    gobEnvelope.version >= 2
      ? new TextEncoder().encode(
          `goblect:v2:inner:${inner.kind}:${inner.innerIterations}`,
        )
      : undefined;

  onProgress?.('Unsealing original payload...');
  try {
    const plainBytes = await aesgcmDecrypt(
      inner.ciphertext,
      innerKey,
      inner.innerIv,
      innerAad,
    );
    return {
      plainBytes,
      originalName: inner.originalName,
      timestamp: inner.timestamp,
      kind: inner.kind,
      version: gobEnvelope.version,
    };
  } catch {
    if (gobEnvelope.isLegacyFormat && !legacyPepper) {
      throw new GoblectError(
        'Outer seal unlocked, but inner payload failed. If this legacy container used a server pepper, supply it in Advanced Legacy Options (public repos did not ship SECRET_PEPPER).',
      );
    }
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }
}

// ─── Portable Text Encryption (gobtext1:) ─────────────────────────────────────

export async function encryptTextLocally(
  plaintext: string,
  password: string,
): Promise<string> {
  if (!plaintext) {
    throw new GoblectError('Enter text to encrypt.');
  }
  const plainBytes = new TextEncoder().encode(plaintext);
  const salt = randomBytes(GOBLECT_CONFIG.SALT_BYTES);
  const iv = randomBytes(GOBLECT_CONFIG.IV_BYTES);
  const iter = GOBLECT_CONFIG.INNER_KDF_ITERATIONS;
  const aadStr = `gobtext1:AES-256-GCM:PBKDF2-SHA256:${iter}`;
  const aad = new TextEncoder().encode(aadStr);

  const key = await deriveAesGcmKey(password, salt, iter);
  const ct = await aesgcmEncrypt(plainBytes, key, iv, aad);
  zeroizeBytes(plainBytes);

  const payload = {
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-HMAC-SHA256',
    iter,
    salt: bytesToBase64Url(salt),
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(ct),
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  return `${GOBLECT_CONFIG.GOB_TEXT_PREFIX}${encoded}`;
}

export async function decryptTextLocally(
  token: string,
  password: string,
): Promise<{ plaintext: string; iterations: number }> {
  const trimmed = token.trim();
  if (!trimmed.startsWith(GOBLECT_CONFIG.GOB_TEXT_PREFIX)) {
    throw new GoblectError('Invalid encrypted text format (expected gobtext1: prefix).');
  }

  let parsed: Record<string, unknown>;
  try {
    const jsonBytes = base64UrlToBytes(
      trimmed.slice(GOBLECT_CONFIG.GOB_TEXT_PREFIX.length),
      true,
    );
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(jsonBytes));
  } catch {
    throw new GoblectError('Malformed gobtext1 payload.');
  }

  if (
    parsed.v !== 1 ||
    typeof parsed.salt !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.ct !== 'string' ||
    typeof parsed.iter !== 'number'
  ) {
    throw new GoblectError('Encrypted text payload is missing required parameters.');
  }
  if (parsed.iter < 10_000 || parsed.iter > 5_000_000) {
    throw new GoblectError('Refusing unsafe KDF iteration count in encrypted text payload.');
  }

  const salt = base64UrlToBytes(parsed.salt, true);
  const iv = base64UrlToBytes(parsed.iv, true);
  const ct = base64UrlToBytes(parsed.ct, true);
  if (salt.length !== 16 || iv.length !== 12 || ct.length < 16) {
    throw new GoblectError('Invalid salt, IV, or ciphertext length in encrypted text.');
  }

  const aad = new TextEncoder().encode(
    `gobtext1:AES-256-GCM:PBKDF2-SHA256:${parsed.iter}`,
  );
  const key = await deriveAesGcmKey(password, salt, parsed.iter);
  const plainBytes = await aesgcmDecrypt(ct, key, iv, aad);
  try {
    return {
      plaintext: new TextDecoder('utf-8', { fatal: true }).decode(plainBytes),
      iterations: parsed.iter,
    };
  } finally {
    zeroizeBytes(plainBytes);
  }
}
