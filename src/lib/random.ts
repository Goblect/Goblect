/**
 * Goblect — Cryptographically Secure Randomness, Bounded Integers & UUIDs
 * ─────────────────────────────────────────────────────────────────────────────
 * Uses crypto.getRandomValues with rejection sampling (no modulo bias) and
 * RFC 9562 UUID v4 & monotonic-millisecond UUID v7 generation.
 */

import { bytesToBase64, bytesToBase64Url, bytesToHex } from './format';

export type ByteFormat = 'hex' | 'base64' | 'base64url' | 'decimal' | 'binary';

export function randomBytesChunked(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0 || length > 65536) {
    throw new RangeError('Byte length must be an integer between 0 and 65,536.');
  }
  const out = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65536) {
    const end = Math.min(offset + 65536, length);
    crypto.getRandomValues(out.subarray(offset, end));
  }
  return out;
}

export function formatRandomBytes(bytes: Uint8Array, format: ByteFormat): string {
  switch (format) {
    case 'hex':
      return bytesToHex(bytes);
    case 'base64':
      return bytesToBase64(bytes);
    case 'base64url':
      return bytesToBase64Url(bytes);
    case 'decimal':
      return Array.from(bytes).join(' ');
    case 'binary':
      return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' ');
  }
}

/**
 * Generates an unbiased uniform random integer in [min, max] inclusive
 * via rejection sampling over an unsigned 32-bit range.
 */
export function randomIntRange(min: number, max: number): number {
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new RangeError('Bounds must be integers.');
  }
  if (min > max) {
    throw new RangeError('Minimum bound cannot exceed maximum bound.');
  }
  const span = max - min + 1;
  if (span <= 0 || span > 0xffffffff) {
    throw new RangeError('Span must fit within a 32-bit unsigned integer range.');
  }
  if (span === 1) return min;

  const limit = 0x100000000 - (0x100000000 % span);
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    const r = buf[0];
    if (r < limit) {
      return min + (r % span);
    }
  }
}

/** RFC 9562 UUID v4 */
export function generateUuidV4(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const b = randomBytesChunked(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return formatUuidBytes(b);
}

let lastV7Ms = -1;
let lastV7Seq = 0;

/**
 * RFC 9562 UUID v7:
 * 48-bit Unix epoch milliseconds | 4-bit version (0111) | 12-bit rand_a |
 * 2-bit variant (10) | 62-bit rand_b.
 * Uses monotonic sequence increments within the same millisecond.
 */
export function generateUuidV7(nowMs: number = Date.now()): string {
  const ms = Math.max(0, Math.floor(nowMs));
  const b = randomBytesChunked(16);

  // 48-bit big-endian Unix timestamp (ms)
  const hi = Math.floor(ms / 0x100000000);
  const lo = ms >>> 0;
  b[0] = (hi >>> 8) & 0xff;
  b[1] = hi & 0xff;
  b[2] = (lo >>> 24) & 0xff;
  b[3] = (lo >>> 16) & 0xff;
  b[4] = (lo >>> 8) & 0xff;
  b[5] = lo & 0xff;

  if (ms === lastV7Ms) {
    lastV7Seq = (lastV7Seq + 1) & 0x0fff;
  } else {
    lastV7Ms = ms;
    lastV7Seq = ((b[6] & 0x0f) << 8) | b[7];
  }

  b[6] = 0x70 | ((lastV7Seq >>> 8) & 0x0f);
  b[7] = lastV7Seq & 0xff;
  b[8] = (b[8] & 0x3f) | 0x80;

  return formatUuidBytes(b);
}

function formatUuidBytes(b: Uint8Array): string {
  const h = bytesToHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function generateBulkUuids(version: 4 | 7, count: number): string[] {
  const clamped = Math.max(1, Math.min(500, Math.floor(count)));
  const out: string[] = [];
  for (let i = 0; i < clamped; i++) {
    out.push(version === 4 ? generateUuidV4() : generateUuidV7());
  }
  return out;
}
