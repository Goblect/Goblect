/**
 * Goblect — Data Encoding & Decoding Toolkit
 * ─────────────────────────────────────────────────────────────────────────────
 * Preserves leading zero bytes across Base64, Base64URL, RFC 4648 Base32,
 * Hexadecimal, UTF-8 text, Percent-encoding, and padded 8-bit Binary.
 */

import { base64ToBytes, base64UrlToBytes, bytesToBase64, bytesToBase64Url, bytesToHex, hexToBytes } from './format';

export type EncodingFormat =
  | 'utf8'
  | 'hex'
  | 'base64'
  | 'base64url'
  | 'base32'
  | 'percent'
  | 'binary';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE32_LOOKUP = new Map<string, number>(
  Array.from(BASE32_ALPHABET).map((ch, idx) => [ch, idx])
);

export function bytesToBase32(bytes: Uint8Array, pad = true): string {
  let bits = 0;
  let value = 0;
  let out = '';

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  if (pad) {
    while (out.length % 8 !== 0) {
      out += '=';
    }
  }
  return out;
}

export function base32ToBytes(input: string, strict = false): Uint8Array {
  const raw = strict ? input : input.replace(/[\s-]/g, '').toUpperCase();
  if (raw.length === 0) return new Uint8Array(0);

  if (strict) {
    if (!/^[A-Z2-7]+=*$/.test(raw)) {
      throw new TypeError('Strict Base32 allows only uppercase A-Z, 2-7, and trailing =.');
    }
    if (raw.length % 8 !== 0) {
      throw new TypeError('Strict RFC 4648 Base32 requires 8-character padded blocks (=).');
    }
  }

  const unpadded = raw.replace(/=+$/g, '');
  if (!/^[A-Z2-7]*$/.test(unpadded)) {
    throw new TypeError('Invalid Base32 character detected.');
  }

  // Reject impossible leftover lengths in RFC 4648 Base32 (1, 3, or 6 trailing chars)
  const rem = unpadded.length % 8;
  if (rem === 1 || rem === 3 || rem === 6) {
    throw new TypeError('Invalid Base32 quantum length.');
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < unpadded.length; i++) {
    const idx = BASE32_LOOKUP.get(unpadded[i]);
    if (idx === undefined) throw new TypeError('Invalid Base32 symbol.');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

export function decodeToBytes(input: string, format: EncodingFormat, strict: boolean): Uint8Array {
  switch (format) {
    case 'utf8':
      return new TextEncoder().encode(input);
    case 'hex': {
      const cleaned = strict ? input : input.replace(/^0x/i, '').replace(/[\s:-]/g, '');
      return hexToBytes(cleaned, strict);
    }
    case 'base64': {
      const cleaned = strict ? input : input.replace(/\s+/g, '');
      const padded =
        !strict && cleaned.length % 4 !== 0
          ? cleaned + '='.repeat(4 - (cleaned.length % 4))
          : cleaned;
      return base64ToBytes(padded, strict);
    }
    case 'base64url': {
      const cleaned = strict ? input : input.replace(/\s+/g, '');
      return base64UrlToBytes(cleaned, strict);
    }
    case 'base32':
      return base32ToBytes(input, strict);
    case 'percent': {
      try {
        const decoded = decodeURIComponent(input);
        return new TextEncoder().encode(decoded);
      } catch {
        throw new TypeError('Malformed percent-encoded sequence.');
      }
    }
    case 'binary': {
      const cleaned = strict ? input.trim() : input.replace(/[^01]/g, '');
      const compact = strict ? cleaned.replace(/\s+/g, '') : cleaned;
      if (compact.length === 0) return new Uint8Array(0);
      if (strict && !/^[01]+$/.test(compact)) {
        throw new TypeError('Strict binary input accepts only 0, 1, and separating spaces.');
      }
      if (compact.length % 8 !== 0) {
        throw new TypeError('Binary bit string length must be a multiple of 8 bits.');
      }
      const out = new Uint8Array(compact.length / 8);
      for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(compact.slice(i * 8, i * 8 + 8), 2);
      }
      return out;
    }
  }
}

export function encodeFromBytes(bytes: Uint8Array, format: EncodingFormat): string {
  switch (format) {
    case 'utf8':
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    case 'hex':
      return bytesToHex(bytes);
    case 'base64':
      return bytesToBase64(bytes);
    case 'base64url':
      return bytesToBase64Url(bytes);
    case 'base32':
      return bytesToBase32(bytes, true);
    case 'percent': {
      let out = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        // Unreserved URI characters per RFC 3986
        if (
          (b >= 0x41 && b <= 0x5a) ||
          (b >= 0x61 && b <= 0x7a) ||
          (b >= 0x30 && b <= 0x39) ||
          b === 0x2d ||
          b === 0x2e ||
          b === 0x5f ||
          b === 0x7e
        ) {
          out += String.fromCharCode(b);
        } else {
          out += `%${b.toString(16).toUpperCase().padStart(2, '0')}`;
        }
      }
      return out;
    }
    case 'binary':
      return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' ');
  }
}

export function convertEncoding(
  input: string,
  from: EncodingFormat,
  to: EncodingFormat,
  strict = true
): { output: string; byteLength: number } {
  const bytes = decodeToBytes(input, from, strict);
  return {
    output: encodeFromBytes(bytes, to),
    byteLength: bytes.length,
  };
}
