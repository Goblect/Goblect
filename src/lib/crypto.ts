/**
 * Goblect — Client-Side Cryptography & .gob Container Engine (v2)
 * ─────────────────────────────────────────────────────────────────────────────
 * 100% browser-native double-layer AES-256-GCM encryption via Web Crypto API.
 * Zero network calls, zero servers, zero external dependencies.
 *
 * Layer 1 (Outer Envelope):
 *   PBKDF2-HMAC-SHA256(password, outerSalt, 150,000 iters) → AES-256-GCM key
 *   Encrypts the inner container JSON, hiding originalName, timestamp, and salts.
 *
 * Layer 2 (Inner Payload):
 *   PBKDF2-HMAC-SHA256(password, innerSalt, 600,000 iters) → AES-256-GCM key
 *   Encrypts the raw file bytes with OWASP-grade iteration hardening.
 */

import { GOBLECT_CONFIG } from './config';
import { base64ToBytes, bytesToBase64 } from './format';

export class GoblectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoblectError';
  }
}

export interface GobOuterEnvelope {
  version: number;
  outerSalt: Uint8Array;
  outerIv: Uint8Array;
  payload: Uint8Array;
  outerIterations: number;
}

export interface GobInnerContainer {
  version: number;
  timestamp: string | null;
  originalName: string;
  originalSize?: number;
  innerSalt: Uint8Array;
  innerIv: Uint8Array;
  innerIterations: number;
  ciphertext: Uint8Array;
}

const NOTICE_START = '--- GOBLECT PROTECTED FILE ---';
const NOTICE_END = GOBLECT_CONFIG.GOB_END_MARKER;

const NOTICE_LINES = [
  NOTICE_START,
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
  crypto.getRandomValues(buf);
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

    return await crypto.subtle.deriveKey(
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
  } catch {
    throw new GoblectError('Failed to derive encryption key locally. Please try again.');
  }
}

export async function aesgcmEncrypt(
  plainBytes: Uint8Array,
  cryptoKey: CryptoKey,
  iv: Uint8Array,
): Promise<Uint8Array> {
  try {
    const buf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      cryptoKey,
      plainBytes as BufferSource,
    );
    return new Uint8Array(buf);
  } catch {
    throw new GoblectError('Encryption failed unexpectedly. Please try again.');
  }
}

export async function aesgcmDecrypt(
  cipherBytes: Uint8Array,
  cryptoKey: CryptoKey,
  iv: Uint8Array,
): Promise<Uint8Array> {
  try {
    const buf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      cryptoKey,
      cipherBytes as BufferSource,
    );
    return new Uint8Array(buf);
  } catch {
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }
}

function buildInnerContainer(params: {
  originalName: string;
  originalSize: number;
  innerSalt: Uint8Array;
  innerIv: Uint8Array;
  innerIterations: number;
  ciphertext: Uint8Array;
}): Uint8Array {
  const inner = {
    version: GOBLECT_CONFIG.GOB_VERSION,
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

function buildGobFile(params: {
  outerSalt: Uint8Array;
  outerIv: Uint8Array;
  outerIterations: number;
  payload: Uint8Array;
}): string {
  const envelope = JSON.stringify({
    kdf: 'PBKDF2-HMAC-SHA256',
    outerIterations: params.outerIterations,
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
      'This does not appear to be a Goblect file. The magic header is missing or corrupt.',
    );
  }

  const version = parseInt(lines[1]?.trim() ?? '', 10);
  if (Number.isNaN(version)) {
    throw new GoblectError('Goblect file has an unreadable version number.');
  }
  if (version !== 1 && version !== 2) {
    throw new GoblectError(
      `This .gob file was created with unsupported version ${version}.`,
    );
  }

  const endIdx = lines.findIndex((l) => l.trim() === NOTICE_END);
  if (endIdx === -1) {
    throw new GoblectError('Goblect file notice block is malformed or missing.');
  }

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
  } catch {
    throw new GoblectError('Goblect file: outerSalt is not valid base64.');
  }
  try {
    outerIv = base64ToBytes(envelope.outerIv as string);
  } catch {
    throw new GoblectError('Goblect file: outerIv is not valid base64.');
  }
  try {
    payload = base64ToBytes(envelope.payload as string);
  } catch {
    throw new GoblectError('Goblect file: payload is not valid base64.');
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

  const defaultIter =
    version === 1
      ? GOBLECT_CONFIG.LEGACY_V1_ITERATIONS
      : GOBLECT_CONFIG.OUTER_KDF_ITERATIONS;
  const outerIterations =
    typeof envelope.outerIterations === 'number' && envelope.outerIterations >= 10_000
      ? envelope.outerIterations
      : defaultIter;

  return { version, outerSalt, outerIv, payload, outerIterations };
}

export function parseInnerContainer(
  innerBytes: Uint8Array,
  outerVersion: number,
): GobInnerContainer {
  let text: string;
  try {
    text = new TextDecoder().decode(innerBytes);
  } catch {
    throw new GoblectError('Inner container could not be decoded as UTF-8.');
  }

  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }

  if (typeof obj !== 'object' || obj === null) {
    throw new GoblectError('Incorrect password or corrupt file. The pact was not recognised.');
  }

  if (outerVersion === 1) {
    throw new GoblectError(
      'This is a legacy v1 .gob container created with the retired server-side pepper architecture, which cannot be decrypted without the old server secret.',
    );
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
  } catch {
    throw new GoblectError('Inner container: innerSalt is not valid base64.');
  }
  try {
    innerIv = base64ToBytes(obj.innerIv as string);
  } catch {
    throw new GoblectError('Inner container: innerIv is not valid base64.');
  }
  try {
    ciphertext = base64ToBytes(obj.ciphertext as string);
  } catch {
    throw new GoblectError('Inner container: ciphertext is not valid base64.');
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
    typeof obj.innerIterations === 'number' && obj.innerIterations >= 10_000
      ? obj.innerIterations
      : GOBLECT_CONFIG.INNER_KDF_ITERATIONS;

  return {
    version: typeof obj.version === 'number' ? obj.version : 2,
    timestamp: typeof obj.timestamp === 'string' ? obj.timestamp : null,
    originalName: obj.originalName as string,
    originalSize: typeof obj.originalSize === 'number' ? obj.originalSize : undefined,
    innerSalt,
    innerIv,
    innerIterations,
    ciphertext,
  };
}

export async function protectFileLocally(
  fileBytes: Uint8Array,
  originalName: string,
  password: string,
  onProgress?: (stage: string) => void,
): Promise<{ gobBytes: Uint8Array; gobFilename: string }> {
  const innerSalt = randomBytes(GOBLECT_CONFIG.SALT_BYTES);
  const innerIv = randomBytes(GOBLECT_CONFIG.IV_BYTES);

  onProgress?.('Deriving inner protection key locally (600,000 PBKDF2 rounds)...');
  const innerKey = await deriveAesGcmKey(
    password,
    innerSalt,
    GOBLECT_CONFIG.INNER_KDF_ITERATIONS,
  );

  onProgress?.('Sealing file payload with AES-256-GCM...');
  const ciphertext = await aesgcmEncrypt(fileBytes, innerKey, innerIv);

  const innerBytes = buildInnerContainer({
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

  onProgress?.('Assembling double-layer .gob container...');
  const payload = await aesgcmEncrypt(innerBytes, outerKey, outerIv);
  const gobText = buildGobFile({
    outerSalt,
    outerIv,
    outerIterations: GOBLECT_CONFIG.OUTER_KDF_ITERATIONS,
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
  onMeta?: (meta: { originalName: string; timestamp: string | null }) => void,
): Promise<{ plainBytes: Uint8Array; originalName: string; timestamp: string | null }> {
  onProgress?.('Examining the outer seal locally...');
  const outerKey = await deriveAesGcmKey(
    password,
    gobEnvelope.outerSalt,
    gobEnvelope.outerIterations,
  );

  const innerBytes = await aesgcmDecrypt(
    gobEnvelope.payload,
    outerKey,
    gobEnvelope.outerIv,
  );

  onProgress?.('Unwrapping container metadata...');
  const inner = parseInnerContainer(innerBytes, gobEnvelope.version);
  onMeta?.({ originalName: inner.originalName, timestamp: inner.timestamp });

  onProgress?.('Deriving inner decryption key locally...');
  const innerKey = await deriveAesGcmKey(
    password,
    inner.innerSalt,
    inner.innerIterations,
  );

  onProgress?.('Unsealing original file bytes...');
  const plainBytes = await aesgcmDecrypt(inner.ciphertext, innerKey, inner.innerIv);

  return {
    plainBytes,
    originalName: inner.originalName,
    timestamp: inner.timestamp,
  };
}
