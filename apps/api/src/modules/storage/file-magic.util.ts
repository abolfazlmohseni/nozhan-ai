import { MediaKind } from '../../generated/prisma/enums.js';

export interface DetectedFileSignature {
  mimeType: string;
  extension: string;
  mediaKind: MediaKind;
}

/**
 * Inspects file magic bytes instead of trusting client-supplied Content-Type headers.
 */
export function detectFileSignature(buffer: Buffer): DetectedFileSignature | null {
  if (buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg', mediaKind: MediaKind.IMAGE };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png', mediaKind: MediaKind.IMAGE };
  }

  // GIF: GIF87a / GIF89a
  if (
    buffer.length >= 6 &&
    buffer.subarray(0, 6).toString('ascii').match(/^GIF8[79]a$/)
  ) {
    return { mimeType: 'image/gif', extension: 'gif', mediaKind: MediaKind.IMAGE };
  }

  // RIFF container: WebP or WAV
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    const subType = buffer.subarray(8, 12).toString('ascii');
    if (subType === 'WEBP') {
      return { mimeType: 'image/webp', extension: 'webp', mediaKind: MediaKind.IMAGE };
    }
    if (subType === 'WAVE') {
      return { mimeType: 'audio/wav', extension: 'wav', mediaKind: MediaKind.AUDIO };
    }
  }

  // ISO BMFF (ftyp at offset 4): AVIF, MP4, MOV
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') {
      return { mimeType: 'image/avif', extension: 'avif', mediaKind: MediaKind.IMAGE };
    }
    if (brand === 'qt  ') {
      return { mimeType: 'video/quicktime', extension: 'mov', mediaKind: MediaKind.VIDEO };
    }
    if (['isom', 'iso2', 'mp41', 'mp42', 'avc1', 'M4V ', 'MSNV', 'dash'].includes(brand)) {
      return { mimeType: 'video/mp4', extension: 'mp4', mediaKind: MediaKind.VIDEO };
    }
    if (brand === 'M4A ') {
      return { mimeType: 'audio/mp4', extension: 'm4a', mediaKind: MediaKind.AUDIO };
    }
  }

  // EBML container: WebM / Matroska
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    const headerSlice = buffer.subarray(0, Math.min(buffer.length, 64)).toString('ascii');
    if (headerSlice.includes('webm')) {
      return { mimeType: 'video/webm', extension: 'webm', mediaKind: MediaKind.VIDEO };
    }
    return { mimeType: 'video/x-matroska', extension: 'mkv', mediaKind: MediaKind.VIDEO };
  }

  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', extension: 'pdf', mediaKind: MediaKind.DOCUMENT };
  }

  // ZIP / Office OOXML: PK\x03\x04
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return { mimeType: 'application/zip', extension: 'zip', mediaKind: MediaKind.ARCHIVE };
  }

  // OGG: OggS
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') {
    return { mimeType: 'audio/ogg', extension: 'ogg', mediaKind: MediaKind.AUDIO };
  }

  // MP3: ID3 or MPEG frame sync
  if (
    buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return { mimeType: 'audio/mpeg', extension: 'mp3', mediaKind: MediaKind.AUDIO };
  }

  // TrueType font (.ttf): 00 01 00 00
  if (buffer[0] === 0x00 && buffer[1] === 0x01 && buffer[2] === 0x00 && buffer[3] === 0x00) {
    return { mimeType: 'font/ttf', extension: 'ttf', mediaKind: MediaKind.OTHER };
  }

  // OpenType font (.otf): OTTO
  if (buffer.subarray(0, 4).toString('ascii') === 'OTTO') {
    return { mimeType: 'font/otf', extension: 'otf', mediaKind: MediaKind.OTHER };
  }

  return null;
}

export function sanitizeOriginalFileName(rawName: string | undefined): string {
  const base = (rawName ?? 'file')
    .replace(/\\/g, '/')
    .split('/')
    .pop() ?? 'file';
  const cleaned = Array.from(base, ch => {
    const code = ch.charCodeAt(0);
    if (code < 0x20 || code === 0x7f || '<>:"|?*'.includes(ch)) return '_';
    return ch;
  })
    .join('')
    .trim()
    .slice(0, 200);
  return cleaned || 'file';
}
