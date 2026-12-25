import { describe, expect, it } from 'vitest';
import { parseDateString } from '../dateStringParser';

const FIXED_NOW_MS = Date.UTC(2026, 11, 25, 7, 18, 16); // 2026-12-25T07:18:16Z

describe('parseDateString', () => {
  it('returns empty state for blank input', () => {
    expect(parseDateString('  ', 'UTC', FIXED_NOW_MS)).toEqual({ ok: false, empty: true });
  });

  it('parses ISO 8601 / RFC 3339 with Z, offset, and default timezone', () => {
    const utc = parseDateString('2026-12-25T07:18:16Z', 'UTC', FIXED_NOW_MS);
    expect(utc.ok).toBe(true);
    if (utc.ok) {
      expect(utc.format).toBe('ISO 8601 / RFC 3339');
      expect(utc.data.seconds).toBe('1798183096');
    }

    const withOffset = parseDateString('2026-12-25T14:18:16+07:00', 'UTC', FIXED_NOW_MS);
    expect(withOffset.ok).toBe(true);
    if (withOffset.ok) {
      expect(withOffset.data.seconds).toBe('1798183096');
    }

    const noOffset = parseDateString('2026-12-25 14:18:16', 'Asia/Ho_Chi_Minh', FIXED_NOW_MS);
    expect(noOffset.ok).toBe(true);
    if (noOffset.ok) {
      expect(noOffset.data.seconds).toBe('1798183096');
    }
  });

  it('parses RFC 9557 bracketed timezone annotations', () => {
    const res = parseDateString(
      '2026-12-25T14:18:16+07:00[Asia/Ho_Chi_Minh]',
      'UTC',
      FIXED_NOW_MS,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.format).toBe('RFC 9557');
      expect(res.data.seconds).toBe('1798183096');
    }

    const tzOnly = parseDateString('2026-12-25T14:18:16[Asia/Ho_Chi_Minh]', 'UTC', FIXED_NOW_MS);
    expect(tzOnly.ok).toBe(true);
    if (tzOnly.ok) {
      expect(tzOnly.format).toBe('RFC 9557');
      expect(tzOnly.data.seconds).toBe('1798183096');
    }
  });

  it('parses RFC 5322 / HTTP-date strings', () => {
    const res = parseDateString('Fri, 25 Dec 2026 07:18:16 GMT', 'UTC', FIXED_NOW_MS);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.format).toBe('RFC 5322 / HTTP-date');
      expect(res.data.seconds).toBe('1798183096');
    }
  });

  it('parses Y-M-D, D-M-Y, and M/D/Y formats', () => {
    const ymd = parseDateString('2026-12-25', 'UTC', FIXED_NOW_MS);
    expect(ymd.ok).toBe(true);
    if (ymd.ok) {
      expect(ymd.format).toBe('Y-M-D');
      expect(ymd.data.date.toISOString()).toBe('2026-12-25T00:00:00.000Z');
    }

    const dmy = parseDateString('25-12-2026 14:18:16', 'Asia/Ho_Chi_Minh', FIXED_NOW_MS);
    expect(dmy.ok).toBe(true);
    if (dmy.ok) {
      expect(dmy.format).toBe('D-M-Y');
      expect(dmy.data.seconds).toBe('1798183096');
    }

    const mdy = parseDateString('12/25/2026 7:18:16 AM', 'UTC', FIXED_NOW_MS);
    expect(mdy.ok).toBe(true);
    if (mdy.ok) {
      expect(mdy.format).toBe('M/D/Y');
      expect(mdy.data.seconds).toBe('1798183096');
    }
  });

  it('parses relative date expressions', () => {
    const nowRes = parseDateString('now', 'UTC', FIXED_NOW_MS);
    expect(nowRes.ok).toBe(true);
    if (nowRes.ok) {
      expect(nowRes.format).toBe('Relative');
      expect(nowRes.data.epochMs).toBe(FIXED_NOW_MS);
    }

    const plus2h = parseDateString('+2 hours', 'UTC', FIXED_NOW_MS);
    expect(plus2h.ok).toBe(true);
    if (plus2h.ok) {
      expect(plus2h.data.epochMs).toBe(FIXED_NOW_MS + 2 * 3_600_000);
    }

    const ago = parseDateString('5 days ago', 'UTC', FIXED_NOW_MS);
    expect(ago.ok).toBe(true);
    if (ago.ok) {
      expect(ago.data.epochMs).toBe(FIXED_NOW_MS - 5 * 86_400_000);
    }

    const yesterday = parseDateString('yesterday', 'UTC', FIXED_NOW_MS);
    expect(yesterday.ok).toBe(true);
    if (yesterday.ok) {
      expect(yesterday.data.date.toISOString()).toBe('2026-12-24T00:00:00.000Z');
    }
  });

  it('rejects bare numeric timestamps and invalid date strings gracefully', () => {
    const bareNum = parseDateString('1798183096', 'UTC', FIXED_NOW_MS);
    expect(bareNum.ok).toBe(false);
    if (!bareNum.ok) expect(bareNum.error).toContain('Epoch');

    const invalidDate = parseDateString('30-02-2026', 'UTC', FIXED_NOW_MS);
    expect(invalidDate.ok).toBe(false);
    if (!invalidDate.ok) expect(invalidDate.error).toContain('Invalid D-M-Y');

    const garbage = parseDateString('definitely not a date', 'UTC', FIXED_NOW_MS);
    expect(garbage.ok).toBe(false);
    if (!garbage.ok) expect(garbage.error).toBeTruthy();
  });
});
