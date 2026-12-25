import { describe, expect, it } from 'vitest';
import {
  buildFullShareUrl,
  DEFAULT_SHARE_TTL,
  formatShareBytes,
  isValidShareTtl,
  SHARE_TTL_OPTIONS,
} from '../shareModalUtils';

describe('shareModalUtils', () => {
  it('validates supported share TTL values', () => {
    expect(isValidShareTtl(86_400)).toBe(true);
    expect(isValidShareTtl(604_800)).toBe(true);
    expect(isValidShareTtl(2_592_000)).toBe(true);
    expect(isValidShareTtl(DEFAULT_SHARE_TTL)).toBe(true);

    expect(isValidShareTtl(3600)).toBe(false);
    expect(isValidShareTtl(null)).toBe(false);
    expect(isValidShareTtl('604800')).toBe(false);
    expect(isValidShareTtl(undefined)).toBe(false);
  });

  it('exposes 1d, 7d, 30d TTL pill options in order', () => {
    expect(SHARE_TTL_OPTIONS.map((o) => o.shortLabel)).toEqual(['1d', '7d', '30d']);
    expect(SHARE_TTL_OPTIONS.map((o) => o.value)).toEqual([86_400, 604_800, 2_592_000]);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatShareBytes(0)).toBe('0 B');
    expect(formatShareBytes(-10)).toBe('0 B');
    expect(formatShareBytes(512)).toBe('512 B');
    expect(formatShareBytes(1024)).toBe('1.0 KB');
    expect(formatShareBytes(2560)).toBe('2.5 KB');
    expect(formatShareBytes(1024 * 1024)).toBe('1.00 MB');
  });

  it('builds full share URLs from relative paths or absolute URLs', () => {
    expect(buildFullShareUrl('https://tools.example.com', '/s/abc123')).toBe(
      'https://tools.example.com/s/abc123',
    );
    expect(buildFullShareUrl('https://tools.example.com/', 'm/xyz789')).toBe(
      'https://tools.example.com/m/xyz789',
    );
    expect(buildFullShareUrl('https://tools.example.com', 'https://cdn.example.com/r/123456')).toBe(
      'https://cdn.example.com/r/123456',
    );
  });
});
