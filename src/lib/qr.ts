/**
 * Goblect — Local QR Code Generator & Decoder
 * ─────────────────────────────────────────────────────────────────────────────
 * Uses bundled `qrcode` for PNG/SVG generation and `jsqr` for local scanning.
 * Never opens scanned URLs automatically and never uses innerHTML on untrusted input.
 */

import jsQR from 'jsqr';
import QRCode from 'qrcode';

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiQrPayload(opts: {
  ssid: string;
  password?: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
}): string {
  const s = escapeWifiField(opts.ssid);
  const p = opts.encryption === 'nopass' ? '' : escapeWifiField(opts.password ?? '');
  const h = opts.hidden ? 'true' : 'false';
  return `WIFI:T:${opts.encryption};S:${s};P:${p};H:${h};;`;
}

export function buildVCardQrPayload(opts: {
  fullName: string;
  org?: string;
  phone?: string;
  email?: string;
  url?: string;
}): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${opts.fullName.trim()}`];
  if (opts.org?.trim()) lines.push(`ORG:${opts.org.trim()}`);
  if (opts.phone?.trim()) lines.push(`TEL:${opts.phone.trim()}`);
  if (opts.email?.trim()) lines.push(`EMAIL:${opts.email.trim()}`);
  if (opts.url?.trim()) lines.push(`URL:${opts.url.trim()}`);
  lines.push('END:VCARD');
  return lines.join('\n');
}

export async function generateQrOutputs(
  text: string,
  level: QrErrorCorrection = 'M',
  width = 320
): Promise<{ pngDataUrl: string; svgText: string }> {
  if (!text) {
    throw new Error('QR content cannot be empty.');
  }
  if (text.length > 2953) {
    throw new Error('Payload exceeds standard QR byte capacity (max ~2,953 bytes).');
  }
  const [pngDataUrl, svgText] = await Promise.all([
    QRCode.toDataURL(text, {
      errorCorrectionLevel: level,
      width,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }),
    QRCode.toString(text, {
      type: 'svg',
      errorCorrectionLevel: level,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    }),
  ]);
  return { pngDataUrl, svgText };
}

export function decodeQrFromImageData(imageData: ImageData): {
  data: string;
  isHttpUrl: boolean;
  isOtpAuth: boolean;
  isWifi: boolean;
} | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  if (!result) return null;
  const payload = result.data;
  const lower = payload.trim().toLowerCase();
  return {
    data: payload,
    isHttpUrl: lower.startsWith('https://') || lower.startsWith('http://'),
    isOtpAuth: lower.startsWith('otpauth://'),
    isWifi: lower.startsWith('wifi:'),
  };
}
