/**
 * Goblect — Local Cryptographic Hash & Checksum Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Computes SHA-256, SHA-384, SHA-512, SHA-1 (via Web Crypto SubtleCrypto)
 * as well as MD5 (RFC 1321) and CRC32 completely offline in TypeScript.
 */

import { bytesToBase64, bytesToHex } from './format';

export type HashAlgorithm = 'SHA-256' | 'SHA-512' | 'SHA-384' | 'SHA-1' | 'MD5' | 'CRC32';

export interface HashResult {
  algorithm: HashAlgorithm;
  hex: string;
  base64: string;
  bits: number;
  legacyWarning?: string;
}

export const HASH_ALGORITHMS: {
  id: HashAlgorithm;
  label: string;
  bits: number;
  hexLength: number;
  legacyWarning?: string;
}[] = [
  { id: 'SHA-256', label: 'SHA-256', bits: 256, hexLength: 64 },
  { id: 'SHA-512', label: 'SHA-512', bits: 512, hexLength: 128 },
  { id: 'SHA-384', label: 'SHA-384', bits: 384, hexLength: 96 },
  {
    id: 'SHA-1',
    label: 'SHA-1',
    bits: 160,
    hexLength: 40,
    legacyWarning: 'Legacy compatibility only — collision-vulnerable for security signatures.',
  },
  {
    id: 'MD5',
    label: 'MD5',
    bits: 128,
    hexLength: 32,
    legacyWarning: 'Legacy checksum only — broken against deliberate collisions.',
  },
  {
    id: 'CRC32',
    label: 'CRC-32',
    bits: 32,
    hexLength: 8,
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

// ─── MD5 (RFC 1321) ───────────────────────────────────────────────────────────

const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = (() => {
  const k = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }
  return k;
})();

function rotl32(x: number, n: number): number {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

function computeMd5Bytes(input: Uint8Array): Uint8Array {
  const origLen = input.length;
  const bitLenLo = (origLen * 8) >>> 0;
  const bitLenHi = Math.floor((origLen * 8) / 0x100000000) >>> 0;

  // Pad to 56 mod 64 bytes + 8 bytes length
  const padLen = ((56 - ((origLen + 1) % 64) + 64) % 64) + 1;
  const totalLen = origLen + padLen + 8;
  const msg = new Uint8Array(totalLen);
  msg.set(input, 0);
  msg[origLen] = 0x80;

  const dv = new DataView(msg.buffer);
  dv.setUint32(totalLen - 8, bitLenLo, true);
  dv.setUint32(totalLen - 4, bitLenHi, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const M = new Uint32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let j = 0; j < 16; j++) {
      M[j] = dv.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }

      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + rotl32(F, MD5_S[i])) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, a0, true);
  outDv.setUint32(4, b0, true);
  outDv.setUint32(8, c0, true);
  outDv.setUint32(12, d0, true);
  return out;
}

// ─── Public Hashing API ───────────────────────────────────────────────────────

export async function computeHash(
  data: Uint8Array,
  algorithm: HashAlgorithm,
): Promise<HashResult> {
  const meta = HASH_ALGORITHMS.find((a) => a.id === algorithm)!;
  let digestBytes: Uint8Array;

  if (algorithm === 'MD5') {
    digestBytes = computeMd5Bytes(data);
  } else if (algorithm === 'CRC32') {
    digestBytes = computeCrc32Bytes(data);
  } else {
    const buf = await crypto.subtle.digest(algorithm, data as BufferSource);
    digestBytes = new Uint8Array(buf);
  }

  return {
    algorithm,
    hex: bytesToHex(digestBytes),
    base64: bytesToBase64(digestBytes),
    bits: meta.bits,
    legacyWarning: meta.legacyWarning,
  };
}

export async function computeAllHashes(data: Uint8Array): Promise<HashResult[]> {
  const results: HashResult[] = [];
  for (const algo of HASH_ALGORITHMS) {
    results.push(await computeHash(data, algo.id));
  }
  return results;
}

/**
 * Extracts a clean hex digest from pasted checksum formats:
 *   - raw hex ("e3b0c442...")
 *   - GNU coreutils ("<hex>  filename" or "<hex> *filename")
 *   - BSD format ("SHA256 (filename) = <hex>")
 */
export function parseChecksumInput(raw: string): {
  hex: string;
  detectedFilename: string | null;
  detectedAlgo: HashAlgorithm | null;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { hex: '', detectedFilename: null, detectedAlgo: null };
  }

  // BSD style: SHA256 (file.iso) = abcd...
  const bsdMatch = trimmed.match(/^(SHA-?1|SHA-?256|SHA-?384|SHA-?512|MD5|CRC32)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)$/i);
  if (bsdMatch) {
    const hex = bsdMatch[3].toLowerCase();
    return {
      hex,
      detectedFilename: bsdMatch[2].trim(),
      detectedAlgo: detectAlgorithmFromHex(hex),
    };
  }

  // GNU style: <hex> [* ]<filename>
  const gnuMatch = trimmed.match(/^([0-9a-fA-F]{8,128})(?:\s+\*?(.+))?$/);
  if (gnuMatch) {
    const hex = gnuMatch[1].toLowerCase();
    return {
      hex,
      detectedFilename: gnuMatch[2]?.trim() || null,
      detectedAlgo: detectAlgorithmFromHex(hex),
    };
  }

  // Strip spaces/colons if user pasted formatted hex like "ab:cd:ef..."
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

export function detectAlgorithmFromHex(hex: string): HashAlgorithm | null {
  const clean = hex.trim();
  if (!/^[0-9a-fA-F]+$/.test(clean)) return null;
  const found = HASH_ALGORITHMS.find((a) => a.hexLength === clean.length);
  return found ? found.id : null;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
