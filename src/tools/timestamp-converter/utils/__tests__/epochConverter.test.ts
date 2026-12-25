import { describe, expect, it } from 'vitest';
import {
  datePartsToEpoch,
  detectEpochUnit,
  formatEpochOutputs,
  formatRelativeTime,
  isValidCalendarDate,
  parseEpochInput,
} from '../epochConverter';

describe('detectEpochUnit', () => {
  it('auto-detects seconds, milliseconds, microseconds, and nanoseconds', () => {
    expect(detectEpochUnit('1798183096')).toBe('s');
    expect(detectEpochUnit('0')).toBe('s');
    expect(detectEpochUnit('-86400')).toBe('s');
    expect(detectEpochUnit('1798183096000')).toBe('ms');
    expect(detectEpochUnit('1798183096000000')).toBe('us');
    expect(detectEpochUnit('1798183096000000000')).toBe('ns');
  });

  it('handles decimal seconds and formatting separators', () => {
    expect(detectEpochUnit('1798183096.25')).toBe('s');
    expect(detectEpochUnit('1_798_183_096')).toBe('s');
    expect(detectEpochUnit('1,798,183,096,000')).toBe('ms');
  });
});

describe('parseEpochInput', () => {
  it('returns empty state for blank input', () => {
    const res = parseEpochInput('   ');
    expect(res).toEqual({ ok: false, empty: true });
  });

  it('converts seconds accurately', () => {
    const res = parseEpochInput('1798183096');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.detectedUnit).toBe('s');
    expect(res.data.date.toISOString()).toBe('2026-12-25T07:18:16.000Z');
    expect(res.data.seconds).toBe('1798183096');
    expect(res.data.milliseconds).toBe('1798183096000');
    expect(res.data.microseconds).toBe('1798183096000000');
    expect(res.data.nanoseconds).toBe('1798183096000000000');
  });

  it('preserves nanosecond precision via BigInt', () => {
    const ns = '1798183096123456789';
    const res = parseEpochInput(ns);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.detectedUnit).toBe('ns');
    expect(res.data.nanoseconds).toBe('1798183096123456789');
    expect(res.data.microseconds).toBe('1798183096123456');
    expect(res.data.milliseconds).toBe('1798183096123');
    expect(res.data.seconds).toBe('1798183096');
  });

  it('handles negative timestamps (pre-1970)', () => {
    const res = parseEpochInput('-86400');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.date.toISOString()).toBe('1969-12-31T00:00:00.000Z');
  });

  it('respects manual unit override', () => {
    const res = parseEpochInput('1000', 'ms');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.detectedUnit).toBe('s');
    expect(res.data.effectiveUnit).toBe('ms');
    expect(res.data.date.toISOString()).toBe('1970-01-01T00:00:01.000Z');
  });

  it('returns clear errors on invalid or out-of-range inputs', () => {
    const bad = parseEpochInput('not-a-number');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toBeTruthy();

    const overflow = parseEpochInput('999999999999999999999999999', 's');
    expect(overflow.ok).toBe(false);
    if (!overflow.ok) expect(overflow.error).toContain('range');
  });
});

describe('formatEpochOutputs & formatRelativeTime', () => {
  it('formats UTC and Asia/Ho_Chi_Minh outputs accurately', () => {
    const parsed = parseEpochInput('1798183096');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const out = formatEpochOutputs(parsed.data, 'Asia/Ho_Chi_Minh', 1798183096000 - 120_000);
    expect(out.isoUtc).toBe('2026-12-25T07:18:16.000Z');
    expect(out.isoSelectedTz).toBe('2026-12-25T14:18:16.000+07:00');
    expect(out.selectedTzOffset).toBe('UTC+07:00');
    expect(out.relative).toBe('in 2 minutes');
  });

  it('formats past and near-zero relative times', () => {
    expect(formatRelativeTime(1000, 1000)).toBe('just now');
    expect(formatRelativeTime(1000, 1000 + 3 * 86_400_000)).toBe('3 days ago');
  });
});

describe('datePartsToEpoch', () => {
  it('validates leap years and rejects invalid calendar dates', () => {
    expect(isValidCalendarDate(2024, 2, 29)).toBe(true);
    expect(isValidCalendarDate(2026, 2, 29)).toBe(false);
    expect(isValidCalendarDate(2026, 2, 30)).toBe(false);

    const invalid = datePartsToEpoch(
      {
        year: '2026',
        month: '02',
        day: '30',
        hour: '10',
        minute: '00',
        second: '00',
        clockMode: '24h',
        meridiem: 'AM',
      },
      'UTC',
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error).toContain('Invalid calendar date');
  });

  it('converts UTC and IANA timezones (including DST in America/New_York)', () => {
    // UTC
    const utcRes = datePartsToEpoch(
      {
        year: '2026',
        month: '12',
        day: '25',
        hour: '07',
        minute: '18',
        second: '16',
        clockMode: '24h',
        meridiem: 'AM',
      },
      'UTC',
    );
    expect(utcRes.ok).toBe(true);
    if (utcRes.ok) expect(utcRes.data.seconds).toBe('1798183096');

    // Asia/Ho_Chi_Minh (UTC+07:00) -> 14:18:16 local = 07:18:16 UTC
    const hcmRes = datePartsToEpoch(
      {
        year: '2026',
        month: '12',
        day: '25',
        hour: '14',
        minute: '18',
        second: '16',
        clockMode: '24h',
        meridiem: 'AM',
      },
      'Asia/Ho_Chi_Minh',
    );
    expect(hcmRes.ok).toBe(true);
    if (hcmRes.ok) expect(hcmRes.data.seconds).toBe('1798183096');

    // America/New_York during EDT (July -> UTC-04:00)
    const nySummer = datePartsToEpoch(
      {
        year: '2026',
        month: '07',
        day: '15',
        hour: '12',
        minute: '00',
        second: '00',
        clockMode: '24h',
        meridiem: 'AM',
      },
      'America/New_York',
    );
    expect(nySummer.ok).toBe(true);
    if (nySummer.ok) expect(nySummer.data.date.toISOString()).toBe('2026-07-15T16:00:00.000Z');
  });

  it('handles 12h AM/PM edge cases (12 AM = 00:00, 12 PM = 12:00)', () => {
    const midnight = datePartsToEpoch(
      {
        year: '2026',
        month: '12',
        day: '25',
        hour: '12',
        minute: '00',
        second: '00',
        clockMode: '12h',
        meridiem: 'AM',
      },
      'UTC',
    );
    expect(midnight.ok).toBe(true);
    if (midnight.ok) expect(midnight.data.date.toISOString()).toBe('2026-12-25T00:00:00.000Z');

    const noon = datePartsToEpoch(
      {
        year: '2026',
        month: '12',
        day: '25',
        hour: '12',
        minute: '00',
        second: '00',
        clockMode: '12h',
        meridiem: 'PM',
      },
      'UTC',
    );
    expect(noon.ok).toBe(true);
    if (noon.ok) expect(noon.data.date.toISOString()).toBe('2026-12-25T12:00:00.000Z');
  });
});
