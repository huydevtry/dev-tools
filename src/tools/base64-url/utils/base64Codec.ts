export const MAX_BASE64_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_BASE64_DECODE_CHARS = 14 * 1024 * 1024; // ~10.5 MB decoded binary
export const BASE64_PREVIEW_CHAR_LIMIT = 500_000;
export const BASE64_PREVIEW_SLICE_CHARS = 25_000;

export type FileBase64Format = 'raw' | 'base64url' | 'data-uri' | 'html-img' | 'css-url';

export interface DecodedBase64Result {
  bytes: Uint8Array;
  mimeFromDataUri: string | null;
  detectedMime: string;
  extension: string;
  isImage: boolean;
}

const CHUNK_SIZE = 0x8000;

export function encodeBytesToBase64(bytes: Uint8Array, base64Url = false): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    parts.push(String.fromCharCode(...chunk));
  }
  const b64 = btoa(parts.join(''));
  if (!base64Url) return b64;
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeUtf8ToBase64(text: string, base64Url = false): string {
  return encodeBytesToBase64(new TextEncoder().encode(text), base64Url);
}

export function decodeBase64ToRawBytes(input: string): {
  bytes: Uint8Array;
  mimeFromDataUri: string | null;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { bytes: new Uint8Array(0), mimeFromDataUri: null };
  }
  if (trimmed.length > MAX_BASE64_DECODE_CHARS) {
    throw new Error(
      `Input exceeds the ${formatFileSize(MAX_BASE64_DECODE_CHARS)} character decode limit.`,
    );
  }

  let mimeFromDataUri: string | null = null;
  let payload = trimmed;

  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Malformed Data URI: missing "," separator.');
    }
    const meta = trimmed.slice(5, commaIdx);
    if (!/;base64$/i.test(meta) && !/;base64;/i.test(meta)) {
      throw new Error('Data URI must specify ";base64" encoding.');
    }
    const mimeCandidate = meta.split(';')[0]?.trim();
    mimeFromDataUri = mimeCandidate || null;
    payload = trimmed.slice(commaIdx + 1);
  }

  const stripped = payload.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!stripped) {
    return { bytes: new Uint8Array(0), mimeFromDataUri };
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(stripped) || stripped.length % 4 === 1) {
    throw new Error('Input contains invalid Base64 characters or length.');
  }

  let normalized = stripped;
  while (normalized.length % 4 !== 0) {
    normalized += '=';
  }

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { bytes, mimeFromDataUri };
}

export function decodeBase64ToUtf8(input: string): string {
  const { bytes } = decodeBase64ToRawBytes(input);
  return new TextDecoder().decode(bytes);
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/bmp': '.bmp',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
  'image/avif': '.avif',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/json': '.json',
  'text/plain': '.txt',
  'text/html': '.html',
  'text/css': '.css',
  'application/octet-stream': '.bin',
};

export function extensionForMime(mime: string): string {
  const normalized = mime.toLowerCase().split(';')[0].trim();
  return MIME_TO_EXT[normalized] ?? '.bin';
}

function startsWithBytes(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix[i]) return false;
  }
  return true;
}

export function detectMimeFromBytes(bytes: Uint8Array): {
  mime: string;
  ext: string;
  isImage: boolean;
} {
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: '.png', isImage: true };
  }
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { mime: 'image/jpeg', ext: '.jpg', isImage: true };
  }
  if (
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  ) {
    return { mime: 'image/gif', ext: '.gif', isImage: true };
  }
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { mime: 'image/webp', ext: '.webp', isImage: true };
  }
  if (startsWithBytes(bytes, [0x42, 0x4d])) {
    return { mime: 'image/bmp', ext: '.bmp', isImage: true };
  }
  if (startsWithBytes(bytes, [0x00, 0x00, 0x01, 0x00])) {
    return { mime: 'image/x-icon', ext: '.ico', isImage: true };
  }
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { mime: 'application/pdf', ext: '.pdf', isImage: false };
  }
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    return { mime: 'application/zip', ext: '.zip', isImage: false };
  }

  // Inspect small prefix for SVG, JSON, or plain UTF-8 text
  try {
    const sample = new TextDecoder('utf-8', { fatal: true }).decode(
      bytes.subarray(0, Math.min(bytes.length, 4096)),
    );
    const trimmed = sample.trimStart();
    if (/^<svg[\s>]/i.test(trimmed) || (/^<\?xml/i.test(trimmed) && /<svg[\s>]/i.test(trimmed))) {
      return { mime: 'image/svg+xml', ext: '.svg', isImage: true };
    }
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      if (bytes.length <= 262_144) {
        const fullText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        JSON.parse(fullText);
        return { mime: 'application/json', ext: '.json', isImage: false };
      }
    }
    const hasBinaryControl = /[\x00-\x08\x0e-\x1f]/.test(sample);
    if (!hasBinaryControl && sample.length > 0) {
      return { mime: 'text/plain', ext: '.txt', isImage: false };
    }
  } catch {
    // Non-UTF-8 binary data
  }

  return { mime: 'application/octet-stream', ext: '.bin', isImage: false };
}

export function decodeBase64ToFileData(input: string): DecodedBase64Result {
  const { bytes, mimeFromDataUri } = decodeBase64ToRawBytes(input);
  const sniffed = detectMimeFromBytes(bytes);
  const detectedMime = mimeFromDataUri ?? sniffed.mime;
  const extension = mimeFromDataUri ? extensionForMime(mimeFromDataUri) : sniffed.ext;
  const isImage = detectedMime.toLowerCase().startsWith('image/');

  return {
    bytes,
    mimeFromDataUri,
    detectedMime,
    extension,
    isImage,
  };
}

export function formatBase64FileOutput(
  rawBase64: string,
  mimeType: string,
  format: FileBase64Format,
): string {
  if (!rawBase64) return '';
  const safeMime = mimeType || 'application/octet-stream';

  switch (format) {
    case 'raw':
      return rawBase64;
    case 'base64url':
      return rawBase64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    case 'data-uri':
      return `data:${safeMime};base64,${rawBase64}`;
    case 'html-img':
      return `<img src="data:${safeMime};base64,${rawBase64}" alt="image" />`;
    case 'css-url':
      return `background-image: url("data:${safeMime};base64,${rawBase64}");`;
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
