import { describe, expect, it } from 'vitest';
import {
  decodeBase64ToFileData,
  decodeBase64ToRawBytes,
  detectMimeFromBytes,
  encodeBytesToBase64,
  formatBase64FileOutput,
  formatFileSize,
} from '../base64Codec';

describe('base64Codec utilities', () => {
  it('round-trips large binary buffers exceeding chunk size 0x8000', () => {
    const size = 90_000;
    const original = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      original[i] = i % 256;
    }

    const encoded = encodeBytesToBase64(original);
    const { bytes } = decodeBase64ToRawBytes(encoded);
    expect(bytes).toEqual(original);
  });

  it('encodes Base64URL without padding and decodes Data URI cleanly', () => {
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const b64 = encodeBytesToBase64(pngHeader);
    const b64Url = encodeBytesToBase64(pngHeader, true);

    expect(b64Url).not.toContain('+');
    expect(b64Url).not.toContain('/');
    expect(b64Url).not.toContain('=');

    const dataUri = formatBase64FileOutput(b64, 'image/png', 'data-uri');
    expect(dataUri).toBe(`data:image/png;base64,${b64}`);

    const decodedFromUri = decodeBase64ToFileData(dataUri);
    expect(decodedFromUri.detectedMime).toBe('image/png');
    expect(decodedFromUri.extension).toBe('.png');
    expect(decodedFromUri.isImage).toBe(true);
    expect(decodedFromUri.bytes).toEqual(pngHeader);

    const decodedFromUrl = decodeBase64ToFileData(b64Url);
    expect(decodedFromUrl.bytes).toEqual(pngHeader);
    expect(decodedFromUrl.detectedMime).toBe('image/png');
  });

  it('sniffs MIME types via magic bytes for images, PDF, ZIP, SVG, and JSON', () => {
    expect(detectMimeFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).mime).toBe('image/jpeg');
    expect(detectMimeFromBytes(new TextEncoder().encode('GIF89a...')).mime).toBe('image/gif');
    expect(
      detectMimeFromBytes(new TextEncoder().encode('RIFF\x00\x00\x00\x00WEBP')).mime,
    ).toBe('image/webp');
    expect(detectMimeFromBytes(new TextEncoder().encode('%PDF-1.7')).mime).toBe('application/pdf');
    expect(detectMimeFromBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04])).mime).toBe(
      'application/zip',
    );
    expect(
      detectMimeFromBytes(new TextEncoder().encode('<svg viewBox="0 0 10 10"></svg>')).mime,
    ).toBe('image/svg+xml');
    expect(detectMimeFromBytes(new TextEncoder().encode('{"ok":true}')).mime).toBe(
      'application/json',
    );
  });

  it('rejects malformed Base64 and broken Data URIs gracefully', () => {
    expect(() => decodeBase64ToRawBytes('data:image/png;base64')).toThrow(/missing ","/i);
    expect(() => decodeBase64ToRawBytes('!!!invalid###')).toThrow(/invalid Base64/i);
  });

  it('formats HTML/CSS snippets and readable byte sizes', () => {
    expect(formatBase64FileOutput('AQID', 'image/webp', 'html-img')).toBe(
      '<img src="data:image/webp;base64,AQID" alt="image" />',
    );
    expect(formatBase64FileOutput('AQID', 'image/webp', 'css-url')).toBe(
      'background-image: url("data:image/webp;base64,AQID");',
    );
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(10 * 1024 * 1024)).toBe('10.00 MB');
  });
});
