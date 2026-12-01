/**
 * Formatting, byte conversion, zeroization, and browser download helpers.
 */

export function formatBytes(n: number): string {
  if (n <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(n) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((n / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Best-effort overwrite of sensitive mutable byte buffers.
 * Note: JavaScript engines and GC copies do not guarantee full physical memory erasure.
 */
export function zeroizeBytes(buf: Uint8Array | null | undefined): void {
  if (!buf) return;
  try {
    buf.fill(0);
  } catch {
    // Ignore detached or read-only buffers
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    parts.push(String.fromCharCode(...chunk));
  }
  return btoa(parts.join(''));
}

export function base64ToBytes(b64: string, strict = false): Uint8Array {
  const trimmed = b64.trim();
  if (strict) {
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(trimmed) || trimmed.length % 4 !== 0) {
      throw new TypeError('Invalid strict Base64 string.');
    }
  }
  let bin: string;
  try {
    bin = atob(trimmed);
  } catch {
    throw new TypeError('Invalid Base64 string.');
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export function base64UrlToBytes(b64url: string, strict = false): Uint8Array {
  const trimmed = b64url.trim();
  if (strict && !/^[A-Za-z0-9_-]*$/.test(trimmed)) {
    throw new TypeError('Invalid Base64URL string.');
  }
  let padded = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) {
    padded += '=';
  }
  return base64ToBytes(padded, false);
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToBytes(hex: string, strict = false): Uint8Array {
  const cleaned = strict ? hex : hex.replace(/[\s:-]/g, '');
  if (cleaned.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(cleaned)) {
    throw new TypeError('Invalid hexadecimal string.');
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    out[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
  }
  return out;
}

export function triggerFileDownload(
  data: Uint8Array | Blob,
  filename: string,
  mimeType = 'application/octet-stream',
): void {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([data as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 2000);
}

export async function readFileSliceAsText(
  file: File,
  maxBytes?: number,
): Promise<string> {
  const src = maxBytes != null ? file.slice(0, maxBytes) : file;
  return await src.text();
}

export async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}
