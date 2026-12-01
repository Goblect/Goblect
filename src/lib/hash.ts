/**
 * Goblect — Cryptographic Hashing, HMAC & Checksum Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Supports SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-512, BLAKE2b, BLAKE2s,
 * BLAKE3, HMAC-SHA256/384/512, plus clearly marked legacy SHA-1, MD5, and CRC-32.
 */

import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js';
import { sha3_256, sha3_512 } from '@noble/hashes/sha3.js';
import { blake2b, blake2s } from '@noble/hashes/blake2.js';
import { blake3 } from '@noble/hashes/blake3.js';
import { sha1, md5 } from '@noble/hashes/legacy.js';
import { bytesToBase64, bytesToHex, hexToBytes } from './format';

export type HashAlgorithm =
  | 'SHA-256'
  | 'SHA-384'
  | 'SHA-512'
  | 'SHA3-256'
  | 'SHA3-512'
  | 'BLAKE2b'
  | 'BLAKE2s'
  | 'BLAKE3'
  | 'SHA-1'
  | 'MD5'
  | 'CRC32';

export type HmacAlgorithm = 'SHA-256' | 'SHA-384' | 'SHA-512';

export interface HashResult {
  algorithm: HashAlgorithm;
  hex: string;
  base64: string;
  bits: number;
  isLegacy?: boolean;
  legacyWarning?: string;
}

export interface HashAlgoMeta {
  id: HashAlgorithm;
  label: string;
  bits: number;
  hexLength: number;
  isLegacy?: boolean;
  legacyWarning?: string;
}

export const HASH_ALGORITHMS: HashAlgoMeta[] = [
  { id: 'SHA-256', label: 'SHA-256', bits: 256, hexLength: 64 },
  { id: 'SHA-512', label: 'SHA-512', bits: 512, hexLength: 128 },
  { id: 'SHA-384', label: 'SHA-384', bits: 384, hexLength: 96 },
  { id: 'SHA3-256', label: 'SHA3-256', bits: 256, hexLength: 64 },
  { id: 'SHA3-512', label: 'SHA3-512', bits: 512, hexLength: 128 },
  { id: 'BLAKE3', label: 'BLAKE3', bits: 256, hexLength: 64 },
  { id: 'BLAKE2b', label: 'BLAKE2b (512)', bits: 512, hexLength: 128 },
  { id: 'BLAKE2s', label: 'BLAKE2s (256)', bits: 256, hexLength: 64 },
  {
    id: 'SHA-1',
    label: 'SHA-1',
    bits: 160,
    hexLength: 40,
    isLegacy: true,
    legacyWarning: 'Legacy compatibility only — collision-vulnerable for security signatures.',
  },
  {
    id: 'MD5',
    label: 'MD5',
    bits: 128,
    hexLength: 32,
    isLegacy: true,
    legacyWarning: 'Legacy checksum only — broken against deliberate collisions.',
  },
  {
    id: 'CRC32',
    label: 'CRC-32',
    bits: 32,
    hexLength: 8,
    isLegacy: true,
    legacyWarning: 'Non-cryptographic error-detection checksum.',
  },
];

// ─── CRC32 (IEEE 802.3) ───────────────────────────────────────────────────────

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32Bytes(data: Uint8Array): Uint8Array {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  crc = (crc ^ 0xffffffff) >>> 0;
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, crc, false);
  return out;
}

export async function computeHash(
  data: Uint8Array,
  algorithm: HashAlgorithm,
): Promise<HashResult> {
  const meta = HASH_ALGORITHMS.find((a) => a.id === algorithm);
  if (!meta) {
    throw new Error(`Unsupported hash algorithm: ${algorithm}`);
  }

  let digestBytes: Uint8Array;
  switch (algorithm) {
    case 'SHA-256':
      digestBytes = sha256(data);
      break;
    case 'SHA-384':
      digestBytes = sha384(data);
      break;
    case 'SHA-512':
      digestBytes = sha512(data);
      break;
    case 'SHA3-256':
      digestBytes = sha3_256(data);
      break;
    case 'SHA3-512':
      digestBytes = sha3_512(data);
      break;
    case 'BLAKE2b':
      digestBytes = blake2b(data, { dkLen: 64 });
      break;
    case 'BLAKE2s':
      digestBytes = blake2s(data, { dkLen: 32 });
      break;
    case 'BLAKE3':
      digestBytes = blake3(data, { dkLen: 32 });
      break;
    case 'SHA-1':
      digestBytes = sha1(data);
      break;
    case 'MD5':
      digestBytes = md5(data);
      break;
    case 'CRC32':
      digestBytes = computeCrc32Bytes(data);
      break;
  }

  return {
    algorithm,
    hex: bytesToHex(digestBytes),
    base64: bytesToBase64(digestBytes),
    bits: meta.bits,
    isLegacy: meta.isLegacy,
    legacyWarning: meta.legacyWarning,
  };
}

export async function computeHashes(
  data: Uint8Array,
  algorithms: HashAlgorithm[] = HASH_ALGORITHMS.map((a) => a.id),
): Promise<HashResult[]> {
  const out: HashResult[] = [];
  for (const algo of algorithms) {
    out.push(await computeHash(data, algo));
  }
  return out;
}

// ─── Native Web Crypto HMAC Sign & Verify ─────────────────────────────────────

export async function computeHmac(
  keyBytes: Uint8Array,
  messageBytes: Uint8Array,
  algorithm: HmacAlgorithm,
): Promise<{ hex: string; base64: string }> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign'],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign('HMAC', cryptoKey, messageBytes as BufferSource),
  );
  return {
    hex: bytesToHex(sig),
    base64: bytesToBase64(sig),
  };
}

export async function verifyHmac(
  keyBytes: Uint8Array,
  messageBytes: Uint8Array,
  expectedMac: string,
  format: 'hex' | 'base64',
  algorithm: HmacAlgorithm,
): Promise<boolean> {
  const sigBytes =
    format === 'hex'
      ? hexToBytes(expectedMac.trim(), true)
      : Uint8Array.from(atob(expectedMac.trim()), (c) => c.charCodeAt(0));

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: algorithm },
    false,
    ['verify'],
  );
  return await crypto.subtle.verify(
    'HMAC',
    cryptoKey,
    sigBytes as BufferSource,
    messageBytes as BufferSource,
  );
}

// ─── Checksum Parsing & Manifest Helpers ──────────────────────────────────────

export function detectAlgorithmFromHex(hex: string): HashAlgorithm | null {
  const clean = hex.trim();
  if (!/^[0-9a-fA-F]+$/.test(clean)) return null;
  if (clean.length === 8) return 'CRC32';
  if (clean.length === 32) return 'MD5';
  if (clean.length === 40) return 'SHA-1';
  if (clean.length === 64) return 'SHA-256';
  if (clean.length === 96) return 'SHA-384';
  if (clean.length === 128) return 'SHA-512';
  return null;
}

export function parseChecksumInput(raw: string): {
  hex: string;
  detectedFilename: string | null;
  detectedAlgo: HashAlgorithm | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { hex: '', detectedFilename: null, detectedAlgo: null };
  }

  const bsdMatch = trimmed.match(
    /^(SHA3?-?(?:256|384|512)|SHA-?1|BLAKE2[bs]|BLAKE3|MD5|CRC32)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)$/i,
  );
  if (bsdMatch) {
    const algLabel = bsdMatch[1].toUpperCase();
    const hex = bsdMatch[3].toLowerCase();
    let algo = detectAlgorithmFromHex(hex);
    if (algLabel === 'SHA3-256' || algLabel === 'SHA3256') algo = 'SHA3-256';
    if (algLabel === 'SHA3-512' || algLabel === 'SHA3512') algo = 'SHA3-512';
    if (algLabel === 'BLAKE3') algo = 'BLAKE3';
    if (algLabel === 'BLAKE2B') algo = 'BLAKE2b';
    if (algLabel === 'BLAKE2S') algo = 'BLAKE2s';
    return {
      hex,
      detectedFilename: bsdMatch[2].trim(),
      detectedAlgo: algo,
    };
  }

  const gnuMatch = trimmed.match(/^([0-9a-fA-F]{8,128})(?:\s+\*?(.+))?$/);
  if (gnuMatch) {
    const hex = gnuMatch[1].toLowerCase();
    return {
      hex,
      detectedFilename: gnuMatch[2]?.trim() || null,
      detectedAlgo: detectAlgorithmFromHex(hex),
    };
  }

  const normalized = trimmed.replace(/[\s:-]/g, '').toLowerCase();
  if (/^[0-9a-f]+$/.test(normalized)) {
    return {
      hex: normalized,
      detectedFilename: null,
      detectedAlgo: detectAlgorithmFromHex(normalized),
    };
  }

  return { hex: trimmed.toLowerCase(), detectedFilename: null, detectedAlgo: null };
}

export interface ManifestEntry {
  filename: string;
  expectedHex: string;
  detectedAlgo: HashAlgorithm | null;
}

export function parseChecksumManifest(text: string): ManifestEntry[] {
  const entries: ManifestEntry[] = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parsed = parseChecksumInput(t);
    if (parsed.hex && parsed.detectedFilename) {
      entries.push({
        filename: parsed.detectedFilename,
        expectedHex: parsed.hex,
        detectedAlgo: parsed.detectedAlgo,
      });
    }
  }
  return entries;
}

export function digestsEqualHex(a: string, b: string): boolean {
  const na = a.trim().toLowerCase();
  const nb = b.trim().toLowerCase();
  if (na.length !== nb.length) return false;
  let diff = 0;
  for (let i = 0; i < na.length; i++) {
    diff |= na.charCodeAt(i) ^ nb.charCodeAt(i);
  }
  return diff === 0;
}
