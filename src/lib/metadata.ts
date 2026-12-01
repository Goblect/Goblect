export type MetadataCategory =
  | 'GPS'
  | 'EXIF'
  | 'XMP'
  | 'IPTC'
  | 'Device'
  | 'Author/Creator'
  | 'Thumbnail'
  | 'Audio Tags'
  | 'Document Properties'
  | 'Comments'
  | 'Color Profile (ICC)';

export interface MetadataFinding {
  id: string;
  category: MetadataCategory;
  name: string;
  detail: string;
  byteCount?: number;
  removable: boolean;
}

export interface MetadataAnalysisResult {
  format: string;
  mimeType: string;
  fileSize: number;
  supportedForCleaning: boolean;
  findings: MetadataFinding[];
  categoriesPresent: MetadataCategory[];
  warnings: string[];
}

export interface MetadataCleanResult {
  cleanedBytes: Uint8Array;
  cleanedMimeType: string;
  cleanedFileName: string;
  originalBytes: number;
  finalBytes: number;
  removedFindings: MetadataFinding[];
  remainingFindings: MetadataFinding[];
  warnings: string[];
}

const td = new TextDecoder('utf-8', { fatal: false });
const te = new TextEncoder();

function readU16BE(b: Uint8Array, o: number): number {
  return (b[o] << 8) | b[o + 1];
}

function readU16LE(b: Uint8Array, o: number): number {
  return b[o] | (b[o + 1] << 8);
}

function readU32BE(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}

function readU32LE(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

function writeU32BE(b: Uint8Array, o: number, v: number): void {
  b[o] = (v >>> 24) & 0xff;
  b[o + 1] = (v >>> 16) & 0xff;
  b[o + 2] = (v >>> 8) & 0xff;
  b[o + 3] = v & 0xff;
}

function writeU32LE(b: Uint8Array, o: number, v: number): void {
  b[o] = v & 0xff;
  b[o + 1] = (v >>> 8) & 0xff;
  b[o + 2] = (v >>> 16) & 0xff;
  b[o + 3] = (v >>> 24) & 0xff;
}

function ascii(b: Uint8Array, start: number, len: number): string {
  let out = '';
  const end = Math.min(b.length, start + len);
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(b[i]);
  }
  return out;
}

function matchesPrefix(b: Uint8Array, offset: number, prefix: string): boolean {
  if (offset + prefix.length > b.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (b[offset + i] !== prefix.charCodeAt(i)) return false;
  }
  return true;
}

function isJpeg(b: Uint8Array): boolean {
  return b.length >= 4 && b[0] === 0xff && b[1] === 0xd8;
}

function isPng(b: Uint8Array): boolean {
  return (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  );
}

function isWebP(b: Uint8Array): boolean {
  return b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP';
}

function isTiff(b: Uint8Array): boolean {
  if (b.length < 8) return false;
  return (
    (b[0] === 0x49 && b[1] === 0x49 && readU16LE(b, 2) === 42) ||
    (b[0] === 0x4d && b[1] === 0x4d && readU16BE(b, 2) === 42)
  );
}

function isMp3(b: Uint8Array, name: string): boolean {
  if (b.length >= 3 && ascii(b, 0, 3) === 'ID3') return true;
  if (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return true;
  return name.toLowerCase().endsWith('.mp3');
}

function isPdf(b: Uint8Array, name: string): boolean {
  if (b.length >= 5 && ascii(b, 0, 5) === '%PDF-') return true;
  return name.toLowerCase().endsWith('.pdf');
}

function isSvg(b: Uint8Array, name: string): boolean {
  const lowerName = name.toLowerCase();
  if (lowerName.endsWith('.svg')) return true;
  const head = td.decode(b.subarray(0, Math.min(b.length, 512))).trimStart();
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

interface TiffTagLocation {
  category: MetadataCategory;
  name: string;
  detail: string;
  entryOffset: number;
  valueOffset?: number;
  valueBytes: number;
}

const TIFF_TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  6: 1, // SBYTE
  7: 1, // UNDEFINED
  8: 2, // SSHORT
  9: 4, // SLONG
  10: 8, // SRATIONAL
  11: 4, // FLOAT
  12: 8, // DOUBLE
};

function readTiffAscii(tiff: Uint8Array, type: number, count: number, valueOrOffset: number): string {
  if (type !== 2 || count === 0) return '';
  if (count <= 4) {
    // Packed directly in the 4-byte value field
    const bytes = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      // Handle via raw slice when available
      bytes[i] = 0;
    }
    return '';
  }
  if (valueOrOffset + count > tiff.length) return '';
  return td.decode(tiff.subarray(valueOrOffset, valueOrOffset + count)).replace(/\0+$/, '').trim();
}

function inspectTiffHeaderPayload(
  tiff: Uint8Array,
  baseOffset = 0
): { findings: MetadataFinding[]; tagLocations: TiffTagLocation[] } {
  const findings: MetadataFinding[] = [];
  const tagLocations: TiffTagLocation[] = [];
  if (tiff.length - baseOffset < 8) return { findings, tagLocations };

  const sub = tiff.subarray(baseOffset);
  const le = sub[0] === 0x49 && sub[1] === 0x49;
  const be = sub[0] === 0x4d && sub[1] === 0x4d;
  if (!le && !be) return { findings, tagLocations };

  const u16 = (o: number) => (le ? readU16LE(sub, o) : readU16BE(sub, o));
  const u32 = (o: number) => (le ? readU32LE(sub, o) : readU32BE(sub, o));
  if (u16(2) !== 42) return { findings, tagLocations };

  const ifd0Offset = u32(4);
  if (ifd0Offset < 8 || ifd0Offset + 2 > sub.length) return { findings, tagLocations };

  const readIfd = (
    offset: number,
    seen: Set<number>,
    kind: 'ifd0' | 'ifd1' | 'exif' | 'gps'
  ): { nextIfd: number; exifPtr?: number; gpsPtr?: number } => {
    if (offset < 8 || offset + 2 > sub.length || seen.has(offset)) {
      return { nextIfd: 0 };
    }
    seen.add(offset);
    const count = u16(offset);
    if (offset + 2 + count * 12 + 4 > sub.length) return { nextIfd: 0 };
    let exifPtr: number | undefined;
    let gpsPtr: number | undefined;

    for (let i = 0; i < count; i++) {
      const eOff = offset + 2 + i * 12;
      const tag = u16(eOff);
      const type = u16(eOff + 2);
      const valCount = u32(eOff + 4);
      const valOrOff = u32(eOff + 8);
      const typeSize = TIFF_TYPE_SIZES[type] ?? 1;
      const totalBytes = valCount * typeSize;
      const strVal =
        type === 2
          ? valCount <= 4
            ? td.decode(sub.subarray(eOff + 8, eOff + 8 + valCount)).replace(/\0+$/, '').trim()
            : readTiffAscii(sub, type, valCount, valOrOff)
          : '';

      if (kind === 'ifd0') {
        if (tag === 0x8769) exifPtr = valOrOff;
        else if (tag === 0x8825) {
          gpsPtr = valOrOff;
          tagLocations.push({
            category: 'GPS',
            name: 'GPS IFD Pointer (0x8825)',
            detail: 'Points to embedded GPS location coordinates IFD.',
            entryOffset: baseOffset + eOff,
            valueBytes: 0,
          });
        } else if (tag === 0x02bc && totalBytes > 0) {
          findings.push({
            id: `tiff-xmp-${eOff}`,
            category: 'XMP',
            name: 'TIFF Embedded XMP (0x02BC)',
            detail: `${totalBytes} bytes of XMP XML metadata.`,
            byteCount: totalBytes,
            removable: true,
          });
          tagLocations.push({
            category: 'XMP',
            name: 'TIFF XMP',
            detail: 'XMP XML metadata',
            entryOffset: baseOffset + eOff,
            valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
            valueBytes: totalBytes,
          });
        } else if (tag === 0x83bb && totalBytes > 0) {
          findings.push({
            id: `tiff-iptc-${eOff}`,
            category: 'IPTC',
            name: 'TIFF Embedded IPTC (0x83BB)',
            detail: `${totalBytes} bytes of IPTC press/caption metadata.`,
            byteCount: totalBytes,
            removable: true,
          });
          tagLocations.push({
            category: 'IPTC',
            name: 'TIFF IPTC',
            detail: 'IPTC metadata',
            entryOffset: baseOffset + eOff,
            valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
            valueBytes: totalBytes,
          });
        } else if (tag === 0x010f || tag === 0x0110 || tag === 0x0131 || tag === 0x0132) {
          const names: Record<number, string> = {
            0x010f: 'Camera Make',
            0x0110: 'Camera Model',
            0x0131: 'Software',
            0x0132: 'DateTime',
          };
          findings.push({
            id: `tiff-dev-${tag}`,
            category: tag === 0x0132 ? 'EXIF' : 'Device',
            name: names[tag] ?? `Tag 0x${tag.toString(16)}`,
            detail: strVal || `${totalBytes} bytes`,
            byteCount: totalBytes,
            removable: true,
          });
          tagLocations.push({
            category: tag === 0x0132 ? 'EXIF' : 'Device',
            name: names[tag] ?? `Tag 0x${tag.toString(16)}`,
            detail: strVal,
            entryOffset: baseOffset + eOff,
            valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
            valueBytes: totalBytes,
          });
        } else if (tag === 0x013b || tag === 0x8298) {
          const label = tag === 0x013b ? 'Artist' : 'Copyright';
          findings.push({
            id: `tiff-auth-${tag}`,
            category: 'Author/Creator',
            name: label,
            detail: strVal || `${totalBytes} bytes`,
            byteCount: totalBytes,
            removable: true,
          });
          tagLocations.push({
            category: 'Author/Creator',
            name: label,
            detail: strVal,
            entryOffset: baseOffset + eOff,
            valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
            valueBytes: totalBytes,
          });
        }
      } else if (kind === 'gps') {
        const gpsNames: Record<number, string> = {
          0x0001: 'GPS Latitude Ref',
          0x0002: 'GPS Latitude',
          0x0003: 'GPS Longitude Ref',
          0x0004: 'GPS Longitude',
          0x0006: 'GPS Altitude',
          0x0007: 'GPS Timestamp',
          0x001d: 'GPS Date',
        };
        findings.push({
          id: `gps-${tag}-${eOff}`,
          category: 'GPS',
          name: gpsNames[tag] ?? `GPS Tag 0x${tag.toString(16)}`,
          detail: strVal || `${valCount} values (${totalBytes} bytes)`,
          byteCount: totalBytes,
          removable: true,
        });
        tagLocations.push({
          category: 'GPS',
          name: gpsNames[tag] ?? `GPS Tag 0x${tag.toString(16)}`,
          detail: strVal,
          entryOffset: baseOffset + eOff,
          valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
          valueBytes: totalBytes,
        });
      } else if (kind === 'exif') {
        const exifNames: Record<number, string> = {
          0x9003: 'DateTimeOriginal',
          0x9004: 'DateTimeDigitized',
          0x9286: 'UserComment',
          0xa430: 'CameraOwnerName',
          0xa431: 'BodySerialNumber',
          0xa434: 'LensModel',
          0xa435: 'LensSerialNumber',
        };
        const cat: MetadataCategory =
          tag === 0xa430 ? 'Author/Creator' : tag === 0xa431 || tag === 0xa434 || tag === 0xa435 ? 'Device' : 'EXIF';
        if (exifNames[tag] || tag === 0x927c) {
          findings.push({
            id: `exif-${tag}-${eOff}`,
            category: cat,
            name: tag === 0x927c ? 'MakerNote (Proprietary)' : exifNames[tag],
            detail: strVal || `${totalBytes} bytes`,
            byteCount: totalBytes,
            removable: true,
          });
          tagLocations.push({
            category: cat,
            name: exifNames[tag] ?? `EXIF 0x${tag.toString(16)}`,
            detail: strVal,
            entryOffset: baseOffset + eOff,
            valueOffset: totalBytes > 4 ? baseOffset + valOrOff : undefined,
            valueBytes: totalBytes,
          });
        }
      }
    }

    const nextIfd = u32(offset + 2 + count * 12);
    return { nextIfd, exifPtr, gpsPtr };
  };

  const seen = new Set<number>();
  const r0 = readIfd(ifd0Offset, seen, 'ifd0');
  if (r0.exifPtr) readIfd(r0.exifPtr, seen, 'exif');
  if (r0.gpsPtr) readIfd(r0.gpsPtr, seen, 'gps');
  if (r0.nextIfd > 0 && r0.nextIfd < sub.length) {
    findings.push({
      id: 'tiff-ifd1-thumb',
      category: 'Thumbnail',
      name: 'Embedded EXIF Thumbnail (IFD1)',
      detail: 'Unstripped preview thumbnail may preserve the uncropped original image.',
      removable: true,
    });
  }

  return { findings, tagLocations };
}

function stripTiffBytesInPlace(bytes: Uint8Array, baseOffset: number, categories: Set<MetadataCategory>): Uint8Array {
  const out = new Uint8Array(bytes);
  const sub = out.subarray(baseOffset);
  if (sub.length < 8) return out;
  const le = sub[0] === 0x49 && sub[1] === 0x49;
  const be = sub[0] === 0x4d && sub[1] === 0x4d;
  if (!le && !be) return out;

  const u16 = (o: number) => (le ? readU16LE(sub, o) : readU16BE(sub, o));
  const u32 = (o: number) => (le ? readU32LE(sub, o) : readU32BE(sub, o));
  const w16 = (o: number, v: number) => {
    if (le) {
      sub[o] = v & 0xff;
      sub[o + 1] = (v >>> 8) & 0xff;
    } else {
      sub[o] = (v >>> 8) & 0xff;
      sub[o + 1] = v & 0xff;
    }
  };
  const w32 = (o: number, v: number) => (le ? writeU32LE(sub, o, v) : writeU32BE(sub, o, v));

  const ifd0Offset = u32(4);
  const { tagLocations } = inspectTiffHeaderPayload(out, baseOffset);

  const shouldRemoveTag = (cat: MetadataCategory) =>
    categories.has(cat) || (categories.has('EXIF') && (cat === 'GPS' || cat === 'Device' || cat === 'Thumbnail'));

  // Overwrite out-of-line values with zeros
  for (const loc of tagLocations) {
    if (!shouldRemoveTag(loc.category)) continue;
    if (loc.valueOffset !== undefined && loc.valueBytes > 4 && loc.valueOffset + loc.valueBytes <= out.length) {
      out.fill(0, loc.valueOffset, loc.valueOffset + loc.valueBytes);
    }
    // Zero inline 4-byte data field if not an IFD pointer we filter cleanly
    out.fill(0, loc.entryOffset + 8, loc.entryOffset + 12);
  }

  // Filter IFD0 entries in-place so offsets to image strips remain intact
  const filterIfd = (ifdOff: number, removeTags: Set<number>, zeroNextIfd: boolean) => {
    if (ifdOff < 8 || ifdOff + 2 > sub.length) return;
    const count = u16(ifdOff);
    if (ifdOff + 2 + count * 12 + 4 > sub.length) return;
    const kept: Uint8Array[] = [];
    for (let i = 0; i < count; i++) {
      const eOff = ifdOff + 2 + i * 12;
      const tag = u16(eOff);
      if (!removeTags.has(tag)) {
        kept.push(sub.slice(eOff, eOff + 12));
      }
    }
    const nextIfdVal = zeroNextIfd ? 0 : u32(ifdOff + 2 + count * 12);
    w16(ifdOff, kept.length);
    for (let i = 0; i < kept.length; i++) {
      sub.set(kept[i], ifdOff + 2 + i * 12);
    }
    w32(ifdOff + 2 + kept.length * 12, nextIfdVal);
    // Zero leftover old IFD tail bytes
    const newEnd = ifdOff + 2 + kept.length * 12 + 4;
    const oldEnd = ifdOff + 2 + count * 12 + 4;
    if (oldEnd > newEnd) sub.fill(0, newEnd, oldEnd);
  };

  const removeIfd0Tags = new Set<number>();
  if (categories.has('GPS') || categories.has('EXIF')) removeIfd0Tags.add(0x8825);
  if (categories.has('EXIF')) removeIfd0Tags.add(0x8769);
  if (categories.has('EXIF')) removeIfd0Tags.add(0x0132);
  if (categories.has('Device') || categories.has('EXIF')) {
    removeIfd0Tags.add(0x010f);
    removeIfd0Tags.add(0x0110);
    removeIfd0Tags.add(0x0131);
  }
  if (categories.has('Author/Creator') || categories.has('EXIF')) {
    removeIfd0Tags.add(0x013b);
    removeIfd0Tags.add(0x8298);
  }
  if (categories.has('XMP')) removeIfd0Tags.add(0x02bc);
  if (categories.has('IPTC')) removeIfd0Tags.add(0x83bb);
  if (categories.has('Color Profile (ICC)')) removeIfd0Tags.add(0x8773);

  filterIfd(ifd0Offset, removeIfd0Tags, categories.has('Thumbnail') || categories.has('EXIF'));
  return out;
}

// ==========================================
// Inspection
// ==========================================

function inspectJpeg(b: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  let pos = 2;
  let idx = 0;
  while (pos + 4 <= b.length) {
    if (b[pos] !== 0xff) break;
    while (pos < b.length && b[pos] === 0xff) pos++;
    if (pos >= b.length) break;
    const marker = b[pos++];
    if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (pos + 2 > b.length) break;
    const len = readU16BE(b, pos);
    if (len < 2 || pos + len > b.length) break;
    const payload = b.subarray(pos + 2, pos + len);
    idx++;

    if (marker === 0xe1) {
      if (matchesPrefix(payload, 0, 'Exif\0\0')) {
        findings.push({
          id: `jpeg-exif-${idx}`,
          category: 'EXIF',
          name: 'EXIF Header Segment (APP1)',
          detail: `${payload.length} bytes of EXIF container data.`,
          byteCount: payload.length,
          removable: true,
        });
        const tiffRes = inspectTiffHeaderPayload(payload, 6);
        findings.push(...tiffRes.findings);
      } else if (matchesPrefix(payload, 0, 'http://ns.adobe.com/xap/')) {
        findings.push({
          id: `jpeg-xmp-${idx}`,
          category: 'XMP',
          name: 'XMP Packet (APP1)',
          detail: `${payload.length} bytes of Adobe XMP XML metadata.`,
          byteCount: payload.length,
          removable: true,
        });
      } else {
        findings.push({
          id: `jpeg-app1-${idx}`,
          category: 'EXIF',
          name: 'APP1 Application Metadata',
          detail: `${payload.length} bytes.`,
          byteCount: payload.length,
          removable: true,
        });
      }
    } else if (marker === 0xe2 && matchesPrefix(payload, 0, 'ICC_PROFILE\0')) {
      findings.push({
        id: `jpeg-icc-${idx}`,
        category: 'Color Profile (ICC)',
        name: 'ICC Color Profile (APP2)',
        detail: `${payload.length} bytes (color profile — removing may alter wide-gamut colors).`,
        byteCount: payload.length,
        removable: true,
      });
    } else if (marker === 0xed) {
      findings.push({
        id: `jpeg-iptc-${idx}`,
        category: 'IPTC',
        name: 'Photoshop / IPTC Metadata (APP13)',
        detail: `${payload.length} bytes of IPTC caption/credit/software tags.`,
        byteCount: payload.length,
        removable: true,
      });
    } else if (marker === 0xec) {
      findings.push({
        id: `jpeg-ducky-${idx}`,
        category: 'Device',
        name: 'Adobe Ducky Quality Tag (APP12)',
        detail: `${payload.length} bytes.`,
        byteCount: payload.length,
        removable: true,
      });
    } else if (marker === 0xfe) {
      const txt = td.decode(payload).replace(/\0/g, '').trim();
      findings.push({
        id: `jpeg-com-${idx}`,
        category: 'Comments',
        name: 'JPEG Comment Marker (COM)',
        detail: txt ? `"${txt.slice(0, 120)}"` : `${payload.length} bytes.`,
        byteCount: payload.length,
        removable: true,
      });
    } else if (marker >= 0xe3 && marker <= 0xef) {
      findings.push({
        id: `jpeg-appn-${marker}-${idx}`,
        category: 'Comments',
        name: `Application Segment APP${marker - 0xe0}`,
        detail: `${payload.length} bytes.`,
        byteCount: payload.length,
        removable: true,
      });
    }

    pos += len;
  }
  return findings;
}

function inspectPng(b: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  let pos = 8;
  let idx = 0;
  while (pos + 12 <= b.length) {
    const len = readU32BE(b, pos);
    const type = ascii(b, pos + 4, 4);
    if (pos + 12 + len > b.length) break;
    const data = b.subarray(pos + 8, pos + 8 + len);
    idx++;

    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const text = td.decode(data.subarray(0, Math.min(data.length, 160)));
      const key = text.split('\0')[0] || type;
      const isXmp = key.includes('XMP') || text.includes('http://ns.adobe.com/xap/');
      findings.push({
        id: `png-${type}-${idx}`,
        category: isXmp ? 'XMP' : 'Comments',
        name: `PNG ${type} Chunk (${key})`,
        detail: isXmp ? `XMP packet (${len} bytes)` : `Embedded text tag (${len} bytes)`,
        byteCount: len,
        removable: true,
      });
    } else if (type === 'eXIf') {
      findings.push({
        id: `png-exif-${idx}`,
        category: 'EXIF',
        name: 'PNG eXIf Chunk',
        detail: `${len} bytes of embedded EXIF/TIFF metadata.`,
        byteCount: len,
        removable: true,
      });
      findings.push(...inspectTiffHeaderPayload(data, 0).findings);
    } else if (type === 'tIME') {
      findings.push({
        id: `png-time-${idx}`,
        category: 'EXIF',
        name: 'PNG Modification Timestamp (tIME)',
        detail: `${len} bytes recording last modification time.`,
        byteCount: len,
        removable: true,
      });
    } else if (type === 'pHYs') {
      findings.push({
        id: `png-phys-${idx}`,
        category: 'Device',
        name: 'PNG Pixel Dimensions (pHYs)',
        detail: `${len} bytes encoding physical print DPI/aspect.`,
        byteCount: len,
        removable: true,
      });
    } else if (type === 'iCCP') {
      findings.push({
        id: `png-iccp-${idx}`,
        category: 'Color Profile (ICC)',
        name: 'PNG ICC Color Profile (iCCP)',
        detail: `${len} bytes of embedded color profile.`,
        byteCount: len,
        removable: true,
      });
    }

    pos += 12 + len;
    if (type === 'IEND') break;
  }
  return findings;
}

function inspectWebP(b: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  let pos = 12;
  let idx = 0;
  while (pos + 8 <= b.length) {
    const fourcc = ascii(b, pos, 4);
    const size = readU32LE(b, pos + 4);
    const padded = size + (size & 1);
    if (pos + 8 + size > b.length) break;
    const payload = b.subarray(pos + 8, pos + 8 + size);
    idx++;

    if (fourcc === 'EXIF') {
      findings.push({
        id: `webp-exif-${idx}`,
        category: 'EXIF',
        name: 'WebP EXIF Chunk',
        detail: `${size} bytes.`,
        byteCount: size,
        removable: true,
      });
      const offset = matchesPrefix(payload, 0, 'Exif\0\0') ? 6 : 0;
      findings.push(...inspectTiffHeaderPayload(payload, offset).findings);
    } else if (fourcc === 'XMP ') {
      findings.push({
        id: `webp-xmp-${idx}`,
        category: 'XMP',
        name: 'WebP XMP Chunk',
        detail: `${size} bytes of XML XMP metadata.`,
        byteCount: size,
        removable: true,
      });
    } else if (fourcc === 'ICCP') {
      findings.push({
        id: `webp-iccp-${idx}`,
        category: 'Color Profile (ICC)',
        name: 'WebP ICC Profile Chunk',
        detail: `${size} bytes.`,
        byteCount: size,
        removable: true,
      });
    }

    pos += 8 + padded;
  }
  return findings;
}

function inspectMp3(b: Uint8Array): MetadataFinding[] {
  const findings: MetadataFinding[] = [];
  if (b.length >= 10 && ascii(b, 0, 3) === 'ID3') {
    const size =
      ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    findings.push({
      id: 'mp3-id3v2',
      category: 'Audio Tags',
      name: `ID3v2.${b[3]} Header Tag`,
      detail: `${10 + size} bytes (may contain Artist, Album, Title, Encoder, Cover Art, Comments).`,
      byteCount: 10 + size,
      removable: true,
    });
  }
  if (b.length >= 128 && ascii(b, b.length - 128, 3) === 'TAG') {
    findings.push({
      id: 'mp3-id3v1',
      category: 'Audio Tags',
      name: 'ID3v1 Trailer Tag',
      detail: '128-byte trailer containing Title/Artist/Album/Year/Comment.',
      byteCount: 128,
      removable: true,
    });
  }
  return findings;
}

function inspectSvg(b: Uint8Array): MetadataFinding[] {
  const text = td.decode(b);
  const findings: MetadataFinding[] = [];
  if (/<metadata\b[^>]*>[\s\S]*?<\/metadata>/i.test(text)) {
    findings.push({
      id: 'svg-metadata',
      category: 'Document Properties',
      name: '<metadata> XML Block',
      detail: 'Contains RDF / Dublin Core / software editor metadata.',
      removable: true,
    });
  }
  if (/<!--[\s\S]*?-->/.test(text)) {
    findings.push({
      id: 'svg-comments',
      category: 'Comments',
      name: 'XML Comments',
      detail: 'Embedded <!-- comments --> left by design tools or authors.',
      removable: true,
    });
  }
  if (/\b(?:inkscape|sodipodi|illustrator|sketch|figma):[a-zA-Z0-9_-]+=/i.test(text)) {
    findings.push({
      id: 'svg-editor-attrs',
      category: 'Author/Creator',
      name: 'Vector Editor Namespaced Attributes',
      detail: 'Inkscape/Sodipodi/Illustrator editor namespaces revealing software & workspace paths.',
      removable: true,
    });
  }
  if (/<(?:title|desc)\b[^>]*>[\s\S]*?<\/(?:title|desc)>/i.test(text)) {
    findings.push({
      id: 'svg-title-desc',
      category: 'Document Properties',
      name: '<title> / <desc> Elements',
      detail: 'Document title or description text embedded inside the SVG.',
      removable: true,
    });
  }
  return findings;
}

async function inspectPdf(b: Uint8Array): Promise<{ findings: MetadataFinding[]; warnings: string[] }> {
  const findings: MetadataFinding[] = [];
  const warnings = [
    'PDF sanitization rebuilds vector pages into a fresh clean document — purging Info metadata, XMP streams, incremental revisions (%%EOF), catalog attachments/actions, and annotations. To erase visible text or graphics inside pages, use Document Redaction.',
  ];
  const rawAscii = td.decode(b);
  const eofCount = rawAscii.match(/%%EOF/g)?.length ?? 0;
  if (eofCount > 1) {
    findings.push({
      id: 'pdf-incremental-revisions',
      category: 'Document Properties',
      name: 'Incremental PDF Update History',
      detail: `File contains ${eofCount} %%EOF trailer sections (earlier revisions/edits may still remain inside raw PDF bytes).`,
      removable: true,
    });
  }
  try {
    const { PDFArray, PDFDocument, PDFName } = await import('pdf-lib');
    const doc = await PDFDocument.load(b, { updateMetadata: false, ignoreEncryption: true });
    const fields: Array<[string, string | undefined, MetadataCategory]> = [
      ['Title', doc.getTitle(), 'Document Properties'],
      ['Author', doc.getAuthor(), 'Author/Creator'],
      ['Subject', doc.getSubject(), 'Document Properties'],
      ['Keywords', doc.getKeywords(), 'Document Properties'],
      ['Creator', doc.getCreator(), 'Device'],
      ['Producer', doc.getProducer(), 'Device'],
      ['CreationDate', doc.getCreationDate()?.toISOString(), 'Document Properties'],
      ['ModificationDate', doc.getModificationDate()?.toISOString(), 'Document Properties'],
    ];
    for (const [label, value, cat] of fields) {
      if (value && value.trim()) {
        findings.push({
          id: `pdf-info-${label.toLowerCase()}`,
          category: cat,
          name: `PDF ${label}`,
          detail: value,
          removable: true,
        });
      }
    }
    if (doc.catalog.has(PDFName.of('Metadata'))) {
      findings.push({
        id: 'pdf-xmp-stream',
        category: 'XMP',
        name: 'PDF Catalog XMP /Metadata Stream',
        detail: 'Embedded XMP packet inside the PDF document catalog.',
        removable: true,
      });
    }
    if (
      doc.catalog.has(PDFName.of('Names')) ||
      doc.catalog.has(PDFName.of('OpenAction')) ||
      doc.catalog.has(PDFName.of('AcroForm'))
    ) {
      findings.push({
        id: 'pdf-catalog-objects',
        category: 'Document Properties',
        name: 'Catalog Names / Actions / Forms',
        detail: 'Catalog contains /Names (embedded files/JS), /OpenAction, or /AcroForm entries.',
        removable: true,
      });
    }
    let annotCount = 0;
    for (const page of doc.getPages()) {
      const rawAnnots = page.node.get(PDFName.of('Annots'));
      if (rawAnnots) {
        const lookedUp = doc.context.lookup(rawAnnots);
        if (lookedUp instanceof PDFArray) {
          annotCount += lookedUp.size();
        } else {
          annotCount++;
        }
      }
    }
    if (annotCount > 0) {
      findings.push({
        id: 'pdf-page-annots',
        category: 'Comments',
        name: 'PDF Page Annotations / Comments',
        detail: `Found ${annotCount} annotation / comment entry(ies) across pages.`,
        removable: true,
      });
    }
  } catch (err) {
    warnings.push(
      `PDF structural parser note: ${err instanceof Error ? err.message : 'encrypted or malformed PDF structure'}.`
    );
  }
  return { findings, warnings };
}

export async function inspectFileMetadata(
  bytes: Uint8Array,
  fileName: string
): Promise<MetadataAnalysisResult> {
  const warnings: string[] = [];
  let format = 'Unknown / Binary';
  let mimeType = 'application/octet-stream';
  let supportedForCleaning = false;
  let findings: MetadataFinding[] = [];

  if (isJpeg(bytes)) {
    format = 'JPEG';
    mimeType = 'image/jpeg';
    supportedForCleaning = true;
    findings = inspectJpeg(bytes);
  } else if (isPng(bytes)) {
    format = 'PNG';
    mimeType = 'image/png';
    supportedForCleaning = true;
    findings = inspectPng(bytes);
  } else if (isWebP(bytes)) {
    format = 'WebP';
    mimeType = 'image/webp';
    supportedForCleaning = true;
    findings = inspectWebP(bytes);
  } else if (isTiff(bytes)) {
    format = 'TIFF';
    mimeType = 'image/tiff';
    supportedForCleaning = true;
    findings = inspectTiffHeaderPayload(bytes, 0).findings;
    warnings.push(
      'TIFF lossless IFD scrubbing removes selected metadata tags in-place without re-encoding pixels or breaking strip offsets.'
    );
  } else if (isSvg(bytes, fileName)) {
    format = 'SVG';
    mimeType = 'image/svg+xml';
    supportedForCleaning = true;
    findings = inspectSvg(bytes);
  } else if (isMp3(bytes, fileName)) {
    format = 'MP3';
    mimeType = 'audio/mpeg';
    supportedForCleaning = true;
    findings = inspectMp3(bytes);
  } else if (isPdf(bytes, fileName)) {
    format = 'PDF';
    mimeType = 'application/pdf';
    supportedForCleaning = true;
    const pdfRes = await inspectPdf(bytes);
    findings = pdfRes.findings;
    warnings.push(...pdfRes.warnings);
  } else {
    warnings.push('Unsupported format for deterministic lossless metadata scrubbing.');
  }

  const categoriesPresent = Array.from(new Set(findings.map((f) => f.category)));

  return {
    format,
    mimeType,
    fileSize: bytes.length,
    supportedForCleaning,
    findings,
    categoriesPresent,
    warnings,
  };
}

// ==========================================
// Cleaning
// ==========================================

function cleanJpeg(b: Uint8Array, cats: Set<MetadataCategory>): Uint8Array {
  const outChunks: Uint8Array[] = [b.slice(0, 2)];
  let pos = 2;
  const fullStripApp1Exif =
    cats.has('EXIF') ||
    (cats.has('GPS') && cats.has('Device') && cats.has('Author/Creator') && cats.has('Thumbnail'));

  while (pos < b.length) {
    if (b[pos] !== 0xff) {
      outChunks.push(b.slice(pos));
      break;
    }
    const markerStart = pos;
    while (pos < b.length && b[pos] === 0xff) pos++;
    if (pos >= b.length) {
      outChunks.push(b.slice(markerStart));
      break;
    }
    const marker = b[pos++];
    if (marker === 0xda) {
      // SOS -> rest of image scan stream
      outChunks.push(b.slice(markerStart));
      break;
    }
    if (marker === 0xd9) {
      outChunks.push(b.slice(markerStart, pos));
      break;
    }
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      outChunks.push(b.slice(markerStart, pos));
      continue;
    }
    if (pos + 2 > b.length) {
      outChunks.push(b.slice(markerStart));
      break;
    }
    const len = readU16BE(b, pos);
    if (len < 2 || pos + len > b.length) {
      outChunks.push(b.slice(markerStart));
      break;
    }
    const payload = b.subarray(pos + 2, pos + len);
    const segment = b.slice(markerStart, pos + len);

    let keep = true;
    let replacement: Uint8Array | null = null;

    if (marker === 0xe1) {
      if (matchesPrefix(payload, 0, 'Exif\0\0')) {
        if (fullStripApp1Exif) {
          keep = false;
        } else if (
          cats.has('GPS') ||
          cats.has('Device') ||
          cats.has('Author/Creator') ||
          cats.has('Thumbnail') ||
          cats.has('XMP') ||
          cats.has('IPTC')
        ) {
          const updatedPayload = stripTiffBytesInPlace(payload, 6, cats);
          const patchedSeg = new Uint8Array(segment.length);
          patchedSeg.set(segment.slice(0, segment.length - payload.length), 0);
          patchedSeg.set(updatedPayload, segment.length - payload.length);
          replacement = patchedSeg;
        }
      } else if (matchesPrefix(payload, 0, 'http://ns.adobe.com/xap/')) {
        if (cats.has('XMP')) keep = false;
      } else if (cats.has('EXIF')) {
        keep = false;
      }
    } else if (marker === 0xe2 && matchesPrefix(payload, 0, 'ICC_PROFILE\0')) {
      if (cats.has('Color Profile (ICC)')) keep = false;
    } else if (marker === 0xed) {
      if (cats.has('IPTC')) keep = false;
    } else if (marker === 0xec) {
      if (cats.has('Device')) keep = false;
    } else if (marker === 0xfe || (marker >= 0xe3 && marker <= 0xef)) {
      if (cats.has('Comments')) keep = false;
    }

    if (keep) {
      outChunks.push(replacement ?? segment);
    }
    pos += len;
  }

  const total = outChunks.reduce((s, c) => s + c.length, 0);
  const res = new Uint8Array(total);
  let off = 0;
  for (const c of outChunks) {
    res.set(c, off);
    off += c.length;
  }
  return res;
}

function cleanPng(b: Uint8Array, cats: Set<MetadataCategory>): Uint8Array {
  const chunks: Uint8Array[] = [b.slice(0, 8)];
  let pos = 8;
  while (pos + 12 <= b.length) {
    const len = readU32BE(b, pos);
    const type = ascii(b, pos + 4, 4);
    if (pos + 12 + len > b.length) {
      chunks.push(b.slice(pos));
      break;
    }
    const data = b.subarray(pos + 8, pos + 8 + len);
    let drop = false;
    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const text = td.decode(data.subarray(0, Math.min(data.length, 160)));
      const key = text.split('\0')[0] || '';
      const isXmp = key.includes('XMP') || text.includes('http://ns.adobe.com/xap/');
      if ((isXmp && cats.has('XMP')) || (!isXmp && cats.has('Comments'))) drop = true;
    } else if (type === 'eXIf' && cats.has('EXIF')) {
      drop = true;
    } else if (type === 'tIME' && cats.has('EXIF')) {
      drop = true;
    } else if (type === 'pHYs' && cats.has('Device')) {
      drop = true;
    } else if (type === 'iCCP' && cats.has('Color Profile (ICC)')) {
      drop = true;
    }

    if (!drop) chunks.push(b.slice(pos, pos + 12 + len));
    pos += 12 + len;
    if (type === 'IEND') break;
  }
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const res = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    res.set(c, off);
    off += c.length;
  }
  return res;
}

function cleanWebP(b: Uint8Array, cats: Set<MetadataCategory>): Uint8Array {
  const chunks: Uint8Array[] = [];
  let pos = 12;
  let removedExif = false;
  let removedXmp = false;
  let removedIcc = false;

  while (pos + 8 <= b.length) {
    const fourcc = ascii(b, pos, 4);
    const size = readU32LE(b, pos + 4);
    const totalLen = 8 + size + (size & 1);
    if (pos + 8 + size > b.length) break;

    let drop = false;
    if (fourcc === 'EXIF' && cats.has('EXIF')) {
      drop = true;
      removedExif = true;
    } else if (fourcc === 'XMP ' && cats.has('XMP')) {
      drop = true;
      removedXmp = true;
    } else if (fourcc === 'ICCP' && cats.has('Color Profile (ICC)')) {
      drop = true;
      removedIcc = true;
    }

    if (!drop) {
      chunks.push(b.slice(pos, Math.min(b.length, pos + totalLen)));
    }
    pos += totalLen;
  }

  // Update VP8X flags if present
  for (const ch of chunks) {
    if (ascii(ch, 0, 4) === 'VP8X' && ch.length >= 12) {
      if (removedExif) ch[8] &= ~0x08;
      if (removedXmp) ch[8] &= ~0x04;
      if (removedIcc) ch[8] &= ~0x20;
    }
  }

  const bodyLen = chunks.reduce((s, c) => s + c.length, 0);
  const res = new Uint8Array(12 + bodyLen);
  res.set(b.slice(0, 12), 0);
  writeU32LE(res, 4, 4 + bodyLen);
  let off = 12;
  for (const c of chunks) {
    res.set(c, off);
    off += c.length;
  }
  return res;
}

function cleanMp3(b: Uint8Array, cats: Set<MetadataCategory>): Uint8Array {
  if (!cats.has('Audio Tags')) return b.slice();
  let start = 0;
  let end = b.length;
  if (b.length >= 10 && ascii(b, 0, 3) === 'ID3') {
    const size =
      ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    start = Math.min(b.length, 10 + size);
  }
  if (end - start >= 128 && ascii(b, end - 128, 3) === 'TAG') {
    end -= 128;
  }
  return b.slice(start, end);
}

function cleanSvg(b: Uint8Array, cats: Set<MetadataCategory>): Uint8Array {
  let s = td.decode(b);
  if (cats.has('Document Properties')) {
    s = s.replace(/<metadata\b[^>]*>[\s\S]*?<\/metadata>/gi, '');
    s = s.replace(/<(?:title|desc)\b[^>]*>[\s\S]*?<\/(?:title|desc)>/gi, '');
  }
  if (cats.has('Comments')) {
    s = s.replace(/<!--[\s\S]*?-->/g, '');
  }
  if (cats.has('Author/Creator')) {
    s = s.replace(
      /\s+(?:xmlns:)?(?:inkscape|sodipodi|illustrator|sketch|figma)(?::[a-zA-Z0-9_-]+)?="[^"]*"/gi,
      ''
    );
    s = s.replace(/<\/?(?:sodipodi|inkscape):[^>]*>/gi, '');
  }
  return te.encode(s);
}

async function cleanPdf(b: Uint8Array, cats: Set<MetadataCategory>): Promise<Uint8Array> {
  const { PDFDict, PDFDocument, PDFName } = await import('pdf-lib');
  const srcDoc = await PDFDocument.load(b, { updateMetadata: false, ignoreEncryption: true });

  // Rebuild into a fresh PDFDocument so incremental %%EOF revisions,
  // orphaned objects, /Names (attachments/JS), /OpenAction, and /AcroForm are purged.
  const outDoc = await PDFDocument.create({ updateMetadata: false });
  const copiedPages = await outDoc.copyPages(srcDoc, srcDoc.getPageIndices());
  for (const page of copiedPages) {
    if (cats.has('Comments')) {
      page.node.delete(PDFName.of('Annots'));
    }
    outDoc.addPage(page);
  }

  // Re-apply only categories the user explicitly left unchecked
  if (!cats.has('Document Properties')) {
    const t = srcDoc.getTitle();
    const s = srcDoc.getSubject();
    const k = srcDoc.getKeywords();
    const cd = srcDoc.getCreationDate();
    const md = srcDoc.getModificationDate();
    if (t) outDoc.setTitle(t);
    if (s) outDoc.setSubject(s);
    if (k) outDoc.setKeywords(k.split(',').map((w) => w.trim()).filter(Boolean));
    if (cd) outDoc.setCreationDate(cd);
    if (md) outDoc.setModificationDate(md);
  }
  if (!cats.has('Author/Creator') && !cats.has('Document Properties')) {
    const a = srcDoc.getAuthor();
    if (a) outDoc.setAuthor(a);
  }
  if (!cats.has('Device')) {
    const cr = srcDoc.getCreator();
    const pr = srcDoc.getProducer();
    if (cr) outDoc.setCreator(cr);
    if (pr) outDoc.setProducer(pr);
  }

  // Remove any default Producer/Creator or selected keys from Info dict
  const infoRef = outDoc.context.trailerInfo.Info;
  const infoDict = infoRef ? outDoc.context.lookup(infoRef) : undefined;
  const deleteKey = (key: string) => {
    if (infoDict instanceof PDFDict) {
      infoDict.delete(PDFName.of(key));
    }
  };
  if (cats.has('Document Properties')) {
    deleteKey('Title');
    deleteKey('Subject');
    deleteKey('Keywords');
    deleteKey('CreationDate');
    deleteKey('ModDate');
  }
  if (cats.has('Author/Creator') || cats.has('Document Properties')) {
    deleteKey('Author');
  }
  if (cats.has('Device')) {
    deleteKey('Creator');
    deleteKey('Producer');
  }
  outDoc.catalog.delete(PDFName.of('Metadata'));

  const saved = await outDoc.save({ useObjectStreams: false });
  return new Uint8Array(saved);
}

export function buildCleanedFileName(originalName: string): string {
  const dot = originalName.lastIndexOf('.');
  if (dot <= 0) return `${originalName}.cleaned`;
  return `${originalName.slice(0, dot)}.cleaned${originalName.slice(dot)}`;
}

export async function cleanFileMetadata(
  bytes: Uint8Array,
  fileName: string,
  selectedCategories?: MetadataCategory[]
): Promise<MetadataCleanResult> {
  const before = await inspectFileMetadata(bytes, fileName);
  const categoriesToClean = new Set<MetadataCategory>(
    selectedCategories && selectedCategories.length > 0
      ? selectedCategories
      : before.categoriesPresent
  );

  let cleanedBytes: Uint8Array;
  if (before.format === 'JPEG') cleanedBytes = cleanJpeg(bytes, categoriesToClean);
  else if (before.format === 'PNG') cleanedBytes = cleanPng(bytes, categoriesToClean);
  else if (before.format === 'WebP') cleanedBytes = cleanWebP(bytes, categoriesToClean);
  else if (before.format === 'TIFF') cleanedBytes = stripTiffBytesInPlace(bytes, 0, categoriesToClean);
  else if (before.format === 'MP3') cleanedBytes = cleanMp3(bytes, categoriesToClean);
  else if (before.format === 'SVG') cleanedBytes = cleanSvg(bytes, categoriesToClean);
  else if (before.format === 'PDF') cleanedBytes = await cleanPdf(bytes, categoriesToClean);
  else cleanedBytes = bytes.slice();

  const after = await inspectFileMetadata(cleanedBytes, fileName);
  const remainingIds = new Set(after.findings.map((f) => f.id));
  const removedFindings = before.findings.filter((f) => !remainingIds.has(f.id));

  return {
    cleanedBytes,
    cleanedMimeType: before.mimeType,
    cleanedFileName: buildCleanedFileName(fileName),
    originalBytes: bytes.length,
    finalBytes: cleanedBytes.length,
    removedFindings,
    remainingFindings: after.findings,
    warnings: after.warnings,
  };
}
