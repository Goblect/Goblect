/**
 * Goblect — Bounded File Magic-Byte & Structural Inspector
 * ─────────────────────────────────────────────────────────────────────────────
 * Reads only bounded slices (first 16 KiB + optional small tail) so multi-GB
 * files never exhaust browser memory. Detects reported vs real MIME mismatches.
 */

import { fileTypeFromBuffer } from 'file-type';
import { inspectFileMetadata } from './metadata';

export interface FileInspectionReport {
  fileName: string;
  fileSize: number;
  reportedMime: string;
  reportedExtension: string;
  detectedMime: string | null;
  detectedExtension: string | null;
  categorySummary: string;
  mismatchDetected: boolean;
  mismatchReason: string | null;
  structuralFlags: Array<{ level: 'high' | 'medium' | 'info'; title: string; detail: string }>;
  hexPreviewLines: string[];
  metadataCount: number;
}

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'json', 'csv', 'xml', 'svg', 'html', 'htm', 'js', 'ts', 'py', 'sh', 'yaml', 'yml', 'toml', 'ini', 'log', 'pem', 'pub', 'asc',
]);

function checkExecutableMagic(b: Uint8Array): string | null {
  if (b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a) {
    return 'Windows PE / DOS Executable (MZ header)';
  }
  if (b.length >= 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) {
    return 'Linux/Unix ELF Binary executable';
  }
  if (
    b.length >= 4 &&
    ((b[0] === 0xcf && b[1] === 0xfa && b[2] === 0xed && b[3] === 0xfe) ||
      (b[0] === 0xfe && b[1] === 0xed && b[2] === 0xfa && b[3] === 0xce) ||
      (b[0] === 0xca && b[1] === 0xfe && b[2] === 0xba && b[3] === 0xbe))
  ) {
    return 'macOS Mach-O / Universal Binary or Java class';
  }
  if (b.length >= 2 && b[0] === 0x23 && b[1] === 0x21) {
    return 'Unix script with #! shebang';
  }
  return null;
}

function formatHexLines(bytes: Uint8Array, limit = 256): string[] {
  const slice = bytes.subarray(0, Math.min(bytes.length, limit));
  const lines: string[] = [];
  for (let off = 0; off < slice.length; off += 16) {
    const row = slice.subarray(off, off + 16);
    const hexParts: string[] = [];
    let asciiPart = '';
    for (let i = 0; i < 16; i++) {
      if (i < row.length) {
        hexParts.push(row[i].toString(16).padStart(2, '0'));
        const c = row[i];
        asciiPart += c >= 0x20 && c <= 0x7e ? String.fromCharCode(c) : '.';
      } else {
        hexParts.push('  ');
        asciiPart += ' ';
      }
    }
    lines.push(
      `${off.toString(16).padStart(4, '0')}  ${hexParts.slice(0, 8).join(' ')}  ${hexParts
        .slice(8)
        .join(' ')}  |${asciiPart}|`
    );
  }
  return lines;
}

function isExtensionCompatible(reportedExt: string, detectedExt: string): boolean {
  if (!reportedExt || !detectedExt) return true;
  if (reportedExt === detectedExt) return true;
  const equivGroups = [
    ['jpg', 'jpeg', 'jpe'],
    ['tif', 'tiff'],
    ['htm', 'html'],
    ['mpg', 'mpeg'],
    ['zip', 'docx', 'xlsx', 'pptx', 'odt', 'jar', 'apk', 'epub'],
  ];
  return equivGroups.some((g) => g.includes(reportedExt) && g.includes(detectedExt));
}

export async function inspectFileMagicAndStructure(file: File): Promise<FileInspectionReport> {
  const headerLen = Math.min(file.size, 16384);
  const headerBuf = new Uint8Array(await file.slice(0, headerLen).arrayBuffer());

  const dot = file.name.lastIndexOf('.');
  const reportedExtension = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  const detected = await fileTypeFromBuffer(headerBuf);
  const detectedMime = detected?.mime ?? null;
  const detectedExtension = detected?.ext ?? null;

  const structuralFlags: FileInspectionReport['structuralFlags'] = [];
  const execType = checkExecutableMagic(headerBuf);
  if (execType) {
    structuralFlags.push({
      level: 'high',
      title: 'Executable Header Detected',
      detail: execType,
    });
  }

  let mismatchDetected = false;
  let mismatchReason: string | null = null;
  if (detectedExtension && reportedExtension && !isExtensionCompatible(reportedExtension, detectedExtension)) {
    mismatchDetected = true;
    mismatchReason = `Filename ends in ".${reportedExtension}", but magic bytes identify ".${detectedExtension}" (${detectedMime}).`;
  } else if (
    detectedMime &&
    file.type &&
    file.type !== 'application/octet-stream' &&
    file.type !== detectedMime &&
    !(file.type === 'image/jpg' && detectedMime === 'image/jpeg')
  ) {
    if (!isExtensionCompatible(reportedExtension, detectedExtension ?? '')) {
      mismatchDetected = true;
      mismatchReason = `Browser reported MIME "${file.type}", whereas file header matches "${detectedMime}".`;
    }
  } else if (execType && TEXT_EXTENSIONS.has(reportedExtension)) {
    mismatchDetected = true;
    mismatchReason = `Disguised binary: filename has text extension ".${reportedExtension}" but header is ${execType}.`;
  }

  // Structural heuristics on bounded sample
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(headerBuf);
  if (reportedExtension === 'svg' || headText.includes('<svg')) {
    if (/<script\b|on\w+\s*=/i.test(headText)) {
      structuralFlags.push({
        level: 'high',
        title: 'Active Script inside SVG XML',
        detail: 'SVG contains <script> or inline event handler attributes (rendered safely as plain text here).',
      });
    }
  }
  if (detectedExtension === 'pdf' || reportedExtension === 'pdf') {
    if (/\/(JavaScript|JS|OpenAction|Launch|EmbeddedFile)\b/.test(headText)) {
      structuralFlags.push({
        level: 'medium',
        title: 'Interactive / Action PDF Keywords Found',
        detail: 'Header region references /JavaScript, /OpenAction, /Launch, or /EmbeddedFile.',
      });
    }
  }
  if (headText.startsWith('%gob')) {
    structuralFlags.push({
      level: 'info',
      title: 'Goblect .gob Encrypted Container',
      detail: 'Valid .gob encrypted container header.',
    });
  }

  let metadataCount = 0;
  if (file.size <= 16 * 1024 * 1024) {
    const fullBytes = headerLen === file.size ? headerBuf : new Uint8Array(await file.arrayBuffer());
    const meta = await inspectFileMetadata(fullBytes, file.name);
    metadataCount = meta.findings.length;
    if (metadataCount > 0) {
      structuralFlags.push({
        level: 'info',
        title: `${metadataCount} Embedded Metadata Item(s)`,
        detail: `Categories: ${meta.categoriesPresent.join(', ')}. Use Metadata Scrubber to remove.`,
      });
    }
  } else {
    structuralFlags.push({
      level: 'info',
      title: 'Bounded 16 KiB Header Inspect Mode',
      detail: 'Skipped deep full-file metadata parse to preserve memory on large file.',
    });
  }

  const categorySummary = detectedMime
    ? `${detectedMime} (.${detectedExtension})`
    : execType
      ? execType
      : TEXT_EXTENSIONS.has(reportedExtension)
        ? 'Plain text / structured source'
        : 'Unknown binary payload';

  return {
    fileName: file.name,
    fileSize: file.size,
    reportedMime: file.type || '(not provided by OS)',
    reportedExtension: reportedExtension || '(none)',
    detectedMime,
    detectedExtension,
    categorySummary,
    mismatchDetected,
    mismatchReason,
    structuralFlags,
    hexPreviewLines: formatHexLines(headerBuf, 256),
    metadataCount,
  };
}
