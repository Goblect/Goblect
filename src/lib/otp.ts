/**
 * Goblect — RFC 4226 (HOTP) & RFC 6238 (TOTP) One-Time Password Engine
 * ─────────────────────────────────────────────────────────────────────────────
 * Pure Web Crypto HMAC implementation with full unsigned 64-bit counter byte
 * packing and Base32 decoding via Goblect's strict/permissive decoder.
 */

import QRCode from 'qrcode';
import { base32ToBytes, bytesToBase32 } from './encoding';

export type OtpMode = 'totp' | 'hotp';
export type OtpAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512';

export interface OtpParams {
  mode: OtpMode;
  secretBase32: string;
  algorithm: OtpAlgorithm;
  digits: 6 | 7 | 8;
  period: number; // TOTP period in seconds
  counter: number; // HOTP 64-bit unsigned integer
  issuer?: string;
  account?: string;
}

export function generateBase32Secret(byteCount = 20): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return bytesToBase32(bytes, false);
}

/** Packs an unsigned integer / BigInt into an 8-byte big-endian buffer (RFC 4226). */
export function encodeCounter64BE(counter: number | bigint): Uint8Array {
  const big = typeof counter === 'bigint' ? counter : BigInt(Math.max(0, Math.floor(counter)));
  if (big < 0n || big > 0xffffffffffffffffn) {
    throw new RangeError('OTP counter must fit in an unsigned 64-bit integer.');
  }
  const out = new Uint8Array(8);
  let val = big;
  for (let i = 7; i >= 0; i--) {
    out[i] = Number(val & 0xffn);
    val >>= 8n;
  }
  return out;
}

export async function generateHotp(
  secretBytes: Uint8Array,
  counter: number | bigint,
  digits: 6 | 7 | 8 = 6,
  algorithm: OtpAlgorithm = 'SHA-1'
): Promise<string> {
  if (secretBytes.length === 0) {
    throw new Error('OTP secret key cannot be empty.');
  }
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes as BufferSource,
    { name: 'HMAC', hash: algorithm },
    false,
    ['sign']
  );
  const counterBytes = encodeCounter64BE(counter);
  const hmac = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, counterBytes as BufferSource)
  );

  // RFC 4226 Dynamic Truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = 10 ** digits;
  return String(binCode % mod).padStart(digits, '0');
}

export async function generateTotp(
  secretBytes: Uint8Array,
  timestampMs: number = Date.now(),
  period = 30,
  digits: 6 | 7 | 8 = 6,
  algorithm: OtpAlgorithm = 'SHA-1'
): Promise<{ code: string; counter: bigint; remainingSec: number }> {
  if (!Number.isFinite(period) || period <= 0) {
    throw new RangeError('TOTP time step period must be positive.');
  }
  const unixSec = Math.floor(timestampMs / 1000);
  const step = Math.floor(unixSec / period);
  const remainingSec = period - (unixSec % period);
  const code = await generateHotp(secretBytes, BigInt(step), digits, algorithm);
  return { code, counter: BigInt(step), remainingSec };
}

export function decodeBase32Secret(secretBase32: string): Uint8Array {
  const bytes = base32ToBytes(secretBase32, false);
  if (bytes.length === 0) {
    throw new Error('Enter a valid Base32 secret.');
  }
  return bytes;
}

export function buildOtpAuthUri(params: OtpParams): string {
  const cleanSecret = params.secretBase32.replace(/[\s=]/g, '').toUpperCase();
  const labelAccount = encodeURIComponent(params.account?.trim() || 'user@example');
  const cleanIssuer = params.issuer?.trim() || '';
  const label = cleanIssuer
    ? `${encodeURIComponent(cleanIssuer)}:${labelAccount}`
    : labelAccount;

  const url = new URL(`otpauth://${params.mode}/${label}`);
  url.searchParams.set('secret', cleanSecret);
  if (cleanIssuer) url.searchParams.set('issuer', cleanIssuer);
  url.searchParams.set('algorithm', params.algorithm.replace('-', ''));
  url.searchParams.set('digits', String(params.digits));
  if (params.mode === 'totp') {
    url.searchParams.set('period', String(params.period));
  } else {
    url.searchParams.set('counter', String(params.counter));
  }
  return url.toString();
}

export function parseOtpAuthUri(uri: string): OtpParams {
  let parsed: URL;
  try {
    parsed = new URL(uri.trim());
  } catch {
    throw new Error('Invalid otpauth:// URI format.');
  }
  if (parsed.protocol !== 'otpauth:') {
    throw new Error('URI must start with otpauth://.');
  }
  const mode = parsed.hostname === 'hotp' ? 'hotp' : parsed.hostname === 'totp' ? 'totp' : null;
  if (!mode) {
    throw new Error('Only totp and hotp hosts are supported.');
  }

  const secret = parsed.searchParams.get('secret') || '';
  decodeBase32Secret(secret);

  const rawAlg = (parsed.searchParams.get('algorithm') || 'SHA1').toUpperCase();
  const algorithm: OtpAlgorithm =
    rawAlg === 'SHA256' || rawAlg === 'SHA-256'
      ? 'SHA-256'
      : rawAlg === 'SHA512' || rawAlg === 'SHA-512'
        ? 'SHA-512'
        : 'SHA-1';

  const rawDigits = parseInt(parsed.searchParams.get('digits') || '6', 10);
  const digits: 6 | 7 | 8 = rawDigits === 8 ? 8 : rawDigits === 7 ? 7 : 6;
  const period = Math.max(5, parseInt(parsed.searchParams.get('period') || '30', 10) || 30);
  const counter = Math.max(0, parseInt(parsed.searchParams.get('counter') || '0', 10) || 0);

  const decodedPath = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
  const colonIdx = decodedPath.indexOf(':');
  const pathIssuer = colonIdx >= 0 ? decodedPath.slice(0, colonIdx) : '';
  const account = colonIdx >= 0 ? decodedPath.slice(colonIdx + 1) : decodedPath;
  const issuer = parsed.searchParams.get('issuer') || pathIssuer;

  return {
    mode,
    secretBase32: secret.toUpperCase(),
    algorithm,
    digits,
    period,
    counter,
    issuer,
    account,
  };
}

export async function renderOtpQrPng(uri: string): Promise<string> {
  return await QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', width: 220, margin: 2 });
}
