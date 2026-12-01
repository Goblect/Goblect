/**
 * Goblect — Client-Side Metadata Inspector & Remover
 * ─────────────────────────────────────────────────────────────────────────────
 * Inspects and strips hidden metadata 100% locally in the browser.
 *
 * Lossless binary scrubbers:
 *   - JPEG: strips APP1 (EXIF/XMP), APP2..APP15 (optional ICC), COM comments
 *   - PNG:  strips eXIf, tEXt, zTXt, iTXt, tIME, pHYs, etc.
 *   - WebP: strips EXIF & XMP RIFF chunks and updates VP8X flags
 *   - SVG:  strips <metadata>, <title>, <desc>, comments, editor attributes
 *   - MP3:  strips ID3v2 headers and ID3v1/1.1 footers
 *
 * Deep Pixel Re-encode mode (Canvas):
 *   - Converts any browser-decodable image (GIF, BMP, AVIF, PNG, JPEG, WebP)
 *     into a clean pixel-only image with zero embedded metadata.
 */

export interface MetadataFinding {
  category: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
}

export interface MetadataReport {
  format: 'JPEG' | 'PNG' | 'WEBP' | 'SVG' | 'MP3' | 'PDF' | 'IMAGE_OTHER' | 'UNKNOWN';
  supportsLossless: boolean;
  supportsCanvasReencode: boolean;
  findings: MetadataFinding[];
  originalSize: number;
}

export interface ScrubResult {
  cleanedBytes: Uint8Array;
  outputFilename: string;
  mimeType: string;
  method: 'lossless' | 'canvas';
  removedFindings: MetadataFinding[];
  remainingCount: number;
  originalSize: number;
  cleanedSize: number;
}

function readAscii(bytes: Uint8Array, offset: number, len: number): string {
  let s = '';
  const end = Math.min(bytes.length, offset + len);
  for (let i = offset; i < end; i++) {
    s += String.fromCharCode(bytes[i]);
  }
  return s;
}

function hasPrefix(bytes: Uint8Array, prefix: number[]): boolean {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

export function detectFileFormat(
  bytes: Uint8Array,
  filename: string,
  mimeType = '',
): MetadataReport['format'] {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG';
  }
  if (hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'PNG';
  }
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  ) {
    return 'WEBP';
  }
  if (readAscii(bytes, 0, 5) === '%PDF-') {
    return 'PDF';
  }
  const lowerName = filename.toLowerCase();
  if (
    lowerName.endsWith('.svg') ||
    mimeType === 'image/svg+xml' ||
    new TextDecoder().decode(bytes.subarray(0, 512)).includes('<svg')
  ) {
    return 'SVG';
  }
  if (
    readAscii(bytes, 0, 3) === 'ID3' ||
    lowerName.endsWith('.mp3') ||
    mimeType === 'audio/mpeg'
  ) {
    return 'MP3';
  }
  if (
    mimeType.startsWith('image/') ||
    /\.(gif|bmp|avif|ico|tif|tiff)$/i.test(lowerName)
  ) {
    return 'IMAGE_OTHER';
  }
  return 'UNKNOWN';
}

// ─── JPEG Parser & Lossless Scrubber ──────────────────────────────────────────

const JPEG_STRIP_MARKERS = new Set([
  0xe1, // APP1 (EXIF / XMP)
  0xe2, // APP2 (ICC Profile / FlashPix)
  0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xeb,
  0xec, // APP12 (Picture Info / Ducky)
  0xed, // APP13 (IPTC / Photoshop)
  0xee, // APP14 (Adobe)
  0xef, // APP15
  0xfe, // COM (Comment)
]);

function inspectJpeg(bytes: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  let pos = 2; // Skip FFD8
  while (pos + 4 <= bytes.length) {
    if (bytes[pos] !== 0xff) break;
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos];
    pos++;
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS (entropy stream follows)
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > bytes.length) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) break;

    const segData = bytes.subarray(pos + 2, pos + segLen);
    if (marker === 0xe1) {
      const header = readAscii(segData, 0, 6);
      if (header.startsWith('Exif')) {
        const textPeek = new TextDecoder('latin1').decode(segData);
        const hasGps = /GPS|WGS-84/i.test(textPeek) || segData.includes(0x88) && segData.includes(0x25);
        findings.push({
          category: 'EXIF (APP1)',
          detail: hasGps
            ? `Camera/device EXIF block (${segLen} B) — may include GPS & timestamps`
            : `Camera/device EXIF block (${segLen} B)`,
          severity: 'high',
        });
      } else if (readAscii(segData, 0, 28).includes('adobe.com/xap')) {
        findings.push({
          category: 'XMP (APP1)',
          detail: `Adobe/XMP XML metadata (${segLen} B)`,
          severity: 'high',
        });
      } else {
        findings.push({
          category: 'APP1 Segment',
          detail: `Application metadata segment (${segLen} B)`,
          severity: 'medium',
        });
      }
    } else if (marker === 0xed) {
      findings.push({
        category: 'IPTC / Photoshop (APP13)',
        detail: `Editorial / author tags (${segLen} B)`,
        severity: 'high',
      });
    } else if (marker === 0xfe) {
      const comment = new TextDecoder('utf-8', { fatal: false })
        .decode(segData)
        .replace(/[^\x20-\x7e]/g, ' ')
        .trim()
        .slice(0, 60);
      findings.push({
        category: 'JPEG Comment (COM)',
        detail: comment ? `"${comment}"` : `Comment block (${segLen} B)`,
        severity: 'medium',
      });
    } else if (JPEG_STRIP_MARKERS.has(marker)) {
      findings.push({
        category: `APP${marker - 0xe0}`,
        detail: `Extended metadata / profile segment (${segLen} B)`,
        severity: 'low',
      });
    }

    pos += segLen;
  }
  return findings;
}

function scrubJpegLossless(bytes: Uint8Array, keepIccProfile = false): Uint8Array {
  const chunks: Uint8Array[] = [bytes.subarray(0, 2)]; // FFD8 SOI
  let pos = 2;

  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) {
      // Unexpected byte — copy remainder intact
      chunks.push(bytes.subarray(pos));
      break;
    }
    const markerStart = pos;
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }
    const marker = bytes[pos];
    pos++;

    // Start of Scan or End of Image: copy everything from markerStart to EOF
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    // Standalone markers without length
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) {
      chunks.push(bytes.subarray(markerStart, pos));
      continue;
    }

    if (pos + 2 > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2 || pos + segLen > bytes.length) {
      chunks.push(bytes.subarray(markerStart));
      break;
    }

    const segEnd = pos + segLen;
    const isIcc = marker === 0xe2 && readAscii(bytes, pos + 2, 11) === 'ICC_PROFILE';
    const shouldStrip = JPEG_STRIP_MARKERS.has(marker) && !(keepIccProfile && isIcc);

    if (!shouldStrip) {
      chunks.push(bytes.subarray(markerStart, segEnd));
    }
    pos = segEnd;
  }

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

// ─── PNG Parser & Lossless Scrubber ───────────────────────────────────────────

const PNG_META_CHUNKS = new Set([
  'eXIf',
  'tEXt',
  'zTXt',
  'iTXt',
  'tIME',
  'pHYs',
  'oFFs',
  'pCAL',
  'sCAL',
  'hIST',
]);

function inspectPng(bytes: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8; // Skip PNG signature
  while (pos + 12 <= bytes.length) {
    const len = dv.getUint32(pos, false);
    const type = readAscii(bytes, pos + 4, 4);
    const nextPos = pos + 12 + len;
    if (nextPos > bytes.length) break;

    if (PNG_META_CHUNKS.has(type)) {
      let detail = `${type} chunk (${len} B)`;
      if (type === 'tEXt' || type === 'iTXt') {
        const preview = new TextDecoder('latin1')
          .decode(bytes.subarray(pos + 8, pos + 8 + Math.min(len, 48)))
          .replace(/\0/g, ': ')
          .replace(/[^\x20-\x7e]/g, ' ');
        detail = `${type}: ${preview}`;
      }
      findings.push({
        category: `PNG ${type}`,
        detail,
        severity: type === 'eXIf' || type === 'tIME' || type === 'tEXt' || type === 'iTXt' ? 'high' : 'low',
      });
    }
    pos = nextPos;
    if (type === 'IEND') break;
  }
  return findings;
}

function scrubPngLossless(bytes: Uint8Array): Uint8Array {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let pos = 8;

  while (pos + 12 <= bytes.length) {
    const len = dv.getUint32(pos, false);
    const type = readAscii(bytes, pos + 4, 4);
    const nextPos = pos + 12 + len;
    if (nextPos > bytes.length) {
      chunks.push(bytes.subarray(pos));
      break;
    }
    if (!PNG_META_CHUNKS.has(type)) {
      chunks.push(bytes.subarray(pos, nextPos));
    }
    pos = nextPos;
    if (type === 'IEND') break;
  }

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

// ─── WebP Parser & Lossless Scrubber ──────────────────────────────────────────

const WEBP_META_CHUNKS = new Set(['EXIF', 'XMP ']);

function inspectWebp(bytes: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const fourcc = readAscii(bytes, pos, 4);
    const chunkSize = dv.getUint32(pos + 4, true);
    const padded = chunkSize + (chunkSize % 2);
    if (pos + 8 + padded > bytes.length) break;
    if (WEBP_META_CHUNKS.has(fourcc)) {
      findings.push({
        category: `WebP ${fourcc.trim()}`,
        detail: `Embedded ${fourcc.trim()} chunk (${chunkSize} B)`,
        severity: 'high',
      });
    }
    pos += 8 + padded;
  }
  return findings;
}

function scrubWebpLossless(bytes: Uint8Array): Uint8Array {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept: Uint8Array[] = [];
  let pos = 12;

  while (pos + 8 <= bytes.length) {
    const fourcc = readAscii(bytes, pos, 4);
    const chunkSize = dv.getUint32(pos + 4, true);
    const padded = chunkSize + (chunkSize % 2);
    const end = Math.min(bytes.length, pos + 8 + padded);

    if (!WEBP_META_CHUNKS.has(fourcc)) {
      const copy = new Uint8Array(bytes.subarray(pos, end));
      // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags in VP8X header
      if (fourcc === 'VP8X' && copy.length >= 9) {
        copy[8] &= ~(0x08 | 0x04);
      }
      kept.push(copy);
    }
    pos = end;
  }

  const bodyLen = kept.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(12 + bodyLen);
  out.set(bytes.subarray(0, 12), 0);
  new DataView(out.buffer).setUint32(4, 4 + bodyLen, true);
  let offset = 12;
  for (const c of kept) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

// ─── SVG Inspector & Scrubber ─────────────────────────────────────────────────

function inspectSvg(bytes: Uint8Array): MetadataFinding[] {
  const text = new TextDecoder().decode(bytes);
  const findings: MetadataFinding[] = [];
  if (/<metadata[\s>]/i.test(text)) {
    findings.push({ category: 'SVG <metadata>', detail: 'Embedded RDF/Dublin Core/editor metadata block', severity: 'high' });
  }
  if (/<!--[\s\S]*?-->/.test(text)) {
    findings.push({ category: 'XML Comments', detail: 'Generator or author comments inside SVG source', severity: 'medium' });
  }
  if (/\b(?:inkscape|sodipodi|sketch|illustrator):/i.test(text)) {
    findings.push({ category: 'Editor Attributes', detail: 'Inkscape / Illustrator / Sketch software tags', severity: 'medium' });
  }
  if (/<(?:title|desc)[\s>]/i.test(text)) {
    findings.push({ category: 'SVG <title>/<desc>', detail: 'Embedded title or description text', severity: 'low' });
  }
  return findings;
}

function scrubSvg(bytes: Uint8Array): Uint8Array {
  let text = new TextDecoder().decode(bytes);
  text = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '')
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/gi, '')
    .replace(/\s+(?:xmlns:)?(?:inkscape|sodipodi):[a-zA-Z0-9_-]+="[^"]*"/gi, '')
    .replace(/\s+data-name="[^"]*"/gi, '');
  return new TextEncoder().encode(text.trim() + '\n');
}

// ─── MP3 (ID3v1 / ID3v2) Inspector & Scrubber ─────────────────────────────────

function getId3v2Size(bytes: Uint8Array): number {
  if (bytes.length < 10 || readAscii(bytes, 0, 3) !== 'ID3') return 0;
  const flags = bytes[5];
  const syncSafe =
    ((bytes[6] & 0x7f) << 21) |
    ((bytes[7] & 0x7f) << 14) |
    ((bytes[8] & 0x7f) << 7) |
    (bytes[9] & 0x7f);
  const footer = (flags & 0x10) !== 0 ? 10 : 0;
  return Math.min(bytes.length, 10 + syncSafe + footer);
}

function hasId3v1(bytes: Uint8Array): boolean {
  return bytes.length >= 128 && readAscii(bytes, bytes.length - 128, 3) === 'TAG';
}

function inspectMp3(bytes: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  const v2Size = getId3v2Size(bytes);
  if (v2Size > 0) {
    findings.push({
      category: 'ID3v2 Header',
      detail: `Audio tag header (${v2Size} B — title, artist, album, encoder, cover art)`,
      severity: 'high',
    });
  }
  if (hasId3v1(bytes)) {
    findings.push({
      category: 'ID3v1 Footer',
      detail: '128-byte trailing ID3v1 tag block',
      severity: 'medium',
    });
  }
  return findings;
}

function scrubMp3Lossless(bytes: Uint8Array): Uint8Array {
  const start = getId3v2Size(bytes);
  const end = hasId3v1(bytes) ? bytes.length - 128 : bytes.length;
  if (end <= start) return bytes;
  return bytes.slice(start, end);
}

// ─── Public Inspection & Removal API ──────────────────────────────────────────

export function inspectFileMetadata(
  bytes: Uint8Array,
  filename: string,
  mimeType = '',
): MetadataReport {
  const format = detectFileFormat(bytes, filename, mimeType);
  let findings: MetadataFinding[] = [];

  switch (format) {
    case 'JPEG':
      findings = inspectJpeg(bytes);
      break;
    case 'PNG':
      findings = inspectPng(bytes);
      break;
    case 'WEBP':
      findings = inspectWebp(bytes);
      break;
    case 'SVG':
      findings = inspectSvg(bytes);
      break;
    case 'MP3':
      findings = inspectMp3(bytes);
      break;
    case 'PDF': {
      const pdfSample = new TextDecoder('latin1').decode(bytes);
      if (/\/(?:Author|Creator|Producer|CreationDate|ModDate)\b/.test(pdfSample)) {
        findings.push({
          category: 'PDF Info Dictionary',
          detail: 'Author / Creator / Producer / Timestamp fields detected in PDF structure.',
          severity: 'high',
        });
      }
      if (/x:xmpmeta/i.test(pdfSample)) {
        findings.push({
          category: 'PDF XMP Stream',
          detail: 'Embedded XML XMP metadata packet detected.',
          severity: 'high',
        });
      }
      break;
    }
    default:
      break;
  }

  return {
    format,
    supportsLossless: ['JPEG', 'PNG', 'WEBP', 'SVG', 'MP3'].includes(format),
    supportsCanvasReencode: ['JPEG', 'PNG', 'WEBP', 'IMAGE_OTHER'].includes(format),
    findings,
    originalSize: bytes.length,
  };
}

function buildCleanFilename(originalName: string, overrideExt?: string): string {
  const lastDot = originalName.lastIndexOf('.');
  const base = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
  const ext = overrideExt ?? (lastDot > 0 ? originalName.slice(lastDot + 1) : 'bin');
  return `${base}.clean.${ext}`;
}

async function scrubViaCanvas(
  bytes: Uint8Array,
  originalMime: string,
  targetMime: 'image/png' | 'image/jpeg' | 'image/webp',
): Promise<Uint8Array> {
  const blob = new Blob([bytes as BlobPart], {
    type: originalMime || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Browser could not decode this image for Canvas re-encoding.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');
    ctx.drawImage(img, 0, 0);

    const outBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to export scrubbed image.'))),
        targetMime,
        0.95,
      );
    });
    return new Uint8Array(await outBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function removeFileMetadata(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  options: {
    preferCanvas?: boolean;
    keepIccProfile?: boolean;
  } = {},
): Promise<ScrubResult> {
  const report = inspectFileMetadata(bytes, filename, mimeType);
  let cleanedBytes: Uint8Array;
  let method: 'lossless' | 'canvas' = 'lossless';
  let outputExt: string | undefined;
  let outMime = mimeType || 'application/octet-stream';

  if (!options.preferCanvas && report.supportsLossless) {
    switch (report.format) {
      case 'JPEG':
        cleanedBytes = scrubJpegLossless(bytes, options.keepIccProfile);
        outMime = 'image/jpeg';
        outputExt = 'jpg';
        break;
      case 'PNG':
        cleanedBytes = scrubPngLossless(bytes);
        outMime = 'image/png';
        outputExt = 'png';
        break;
      case 'WEBP':
        cleanedBytes = scrubWebpLossless(bytes);
        outMime = 'image/webp';
        outputExt = 'webp';
        break;
      case 'SVG':
        cleanedBytes = scrubSvg(bytes);
        outMime = 'image/svg+xml';
        outputExt = 'svg';
        break;
      case 'MP3':
        cleanedBytes = scrubMp3Lossless(bytes);
        outMime = 'audio/mpeg';
        outputExt = 'mp3';
        break;
      default:
        throw new Error('Unsupported format for lossless metadata removal.');
    }
  } else if (report.supportsCanvasReencode) {
    method = 'canvas';
    const targetMime: 'image/png' | 'image/jpeg' | 'image/webp' =
      report.format === 'JPEG'
        ? 'image/jpeg'
        : report.format === 'WEBP'
          ? 'image/webp'
          : 'image/png';
    cleanedBytes = await scrubViaCanvas(bytes, mimeType, targetMime);
    outMime = targetMime;
    outputExt = targetMime === 'image/jpeg' ? 'jpg' : targetMime === 'image/webp' ? 'webp' : 'png';
  } else {
    throw new Error(
      `Direct browser metadata scrubbing is supported for JPEG, PNG, WebP, SVG, GIF/BMP/AVIF images, and MP3 audio. (${report.format} requires specialized document rewriting.)`,
    );
  }

  const outputFilename = buildCleanFilename(filename, outputExt);
  const afterReport = inspectFileMetadata(cleanedBytes, outputFilename, outMime);

  return {
    cleanedBytes,
    outputFilename,
    mimeType: outMime,
    method,
    removedFindings: report.findings,
    remainingCount: afterReport.findings.length,
    originalSize: bytes.length,
    cleanedSize: cleanedBytes.length,
  };
}
