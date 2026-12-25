import {
  formatOffsetLabel,
  getTimeZoneOffsetMs,
  getWallTimeParts,
  wallTimeToUtcMs,
  type WallTimeParts,
} from './timezones';

export type EpochUnit = 's' | 'ms' | 'us' | 'ns';
export type EpochUnitMode = 'auto' | EpochUnit;
export type ClockMode = '24h' | '12h';
export type Meridiem = 'AM' | 'PM';

export const EPOCH_UNIT_LABELS: Record<EpochUnit, string> = {
  s: 'Seconds',
  ms: 'Milliseconds',
  us: 'Microseconds',
  ns: 'Nanoseconds',
};

export interface ParsedEpochData {
  detectedUnit: EpochUnit;
  effectiveUnit: EpochUnit;
  epochMs: number;
  epochNs: bigint;
  date: Date;
  seconds: string;
  milliseconds: string;
  microseconds: string;
  nanoseconds: string;
}

export type ParsedEpochResult =
  | { ok: true; data: ParsedEpochData }
  | { ok: false; empty?: boolean; error?: string };

export interface FormattedDateOutput {
  gmt: string;
  selectedTz: string;
  selectedTzOffset: string;
  isoUtc: string;
  isoSelectedTz: string;
  rfc2822: string;
  relative: string;
}

export interface DatePickerInput {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
  clockMode: ClockMode;
  meridiem: Meridiem;
}

const MAX_DATE_MS = 8_640_000_000_000_000;
const NUMERIC_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;

function absBigInt(n: bigint): bigint {
  return n < 0n ? -n : n;
}

function divFloorBigInt(a: bigint, b: bigint): bigint {
  const q = a / b;
  const r = a % b;
  if (r !== 0n && (a < 0n) !== (b < 0n)) {
    return q - 1n;
  }
  return q;
}

function sanitizeNumericInput(raw: string): string {
  return raw.trim().replace(/[,_\s]/g, '');
}

export function detectEpochUnit(raw: string): EpochUnit {
  const cleaned = sanitizeNumericInput(raw);
  if (!NUMERIC_RE.test(cleaned)) return 's';

  const unsigned = cleaned.replace(/^[+-]/, '');
  const [intPartRaw] = unsigned.split('.');
  const intPart = intPartRaw === '' ? '0' : intPartRaw;
  const absVal = BigInt(intPart);

  if (absVal < 100_000_000_000n) return 's';
  if (absVal < 100_000_000_000_000n) return 'ms';
  if (absVal < 100_000_000_000_000_000n) return 'us';
  return 'ns';
}

function scaleDecimalToNanoseconds(cleaned: string, unit: EpochUnit): bigint {
  const negative = cleaned.startsWith('-');
  const unsigned = cleaned.replace(/^[+-]/, '');
  const [intPartRaw, fracPartRaw = ''] = unsigned.split('.');
  const intPart = intPartRaw === '' ? '0' : intPartRaw;

  const shiftDigits: Record<EpochUnit, number> = {
    s: 9,
    ms: 6,
    us: 3,
    ns: 0,
  };
  const shift = shiftDigits[unit];

  const paddedFrac = fracPartRaw.padEnd(shift, '0').slice(0, shift);
  const combined = BigInt(intPart) * 10n ** BigInt(shift) + (paddedFrac ? BigInt(paddedFrac) : 0n);
  return negative ? -combined : combined;
}

export function buildParsedEpochFromNs(
  epochNs: bigint,
  detectedUnit: EpochUnit,
  effectiveUnit: EpochUnit,
): ParsedEpochResult {
  const epochMsBigInt = divFloorBigInt(epochNs, 1_000_000n);
  if (absBigInt(epochMsBigInt) > BigInt(MAX_DATE_MS)) {
    return {
      ok: false,
      error: 'Timestamp is outside the valid JavaScript Date range (±271,821 years from 1970).',
    };
  }

  const epochMs = Number(epochMsBigInt);
  const date = new Date(epochMs);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, error: 'Unable to convert timestamp to a valid date.' };
  }

  return {
    ok: true,
    data: {
      detectedUnit,
      effectiveUnit,
      epochMs,
      epochNs,
      date,
      seconds: divFloorBigInt(epochNs, 1_000_000_000n).toString(),
      milliseconds: epochMsBigInt.toString(),
      microseconds: divFloorBigInt(epochNs, 1_000n).toString(),
      nanoseconds: epochNs.toString(),
    },
  };
}

export function parseEpochInput(
  raw: string,
  mode: EpochUnitMode = 'auto',
): ParsedEpochResult {
  if (!raw.trim()) {
    return { ok: false, empty: true };
  }

  const cleaned = sanitizeNumericInput(raw);
  if (!NUMERIC_RE.test(cleaned)) {
    return {
      ok: false,
      error: 'Enter a valid numeric Unix timestamp (e.g. 1798183096, -86400, or 1798183096.25).',
    };
  }

  const detectedUnit = detectEpochUnit(cleaned);
  const effectiveUnit = mode === 'auto' ? detectedUnit : mode;

  try {
    const epochNs = scaleDecimalToNanoseconds(cleaned, effectiveUnit);
    return buildParsedEpochFromNs(epochNs, detectedUnit, effectiveUnit);
  } catch {
    return { ok: false, error: 'Invalid timestamp format.' };
  }
}

export function formatRelativeTime(targetMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.round((targetMs - nowMs) / 1000);
  if (Math.abs(diffSec) < 1) return 'just now';

  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const absSec = Math.abs(diffSec);

  if (absSec < 60) return rtf.format(diffSec, 'second');
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  const diffHour = Math.round(diffSec / 3600);
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, 'hour');
  const diffDay = Math.round(diffSec / 86_400);
  if (Math.abs(diffDay) < 30) return rtf.format(diffDay, 'day');
  const diffMonth = Math.round(diffDay / 30);
  if (Math.abs(diffMonth) < 12) return rtf.format(diffMonth, 'month');
  const diffYear = Math.round(diffDay / 365);
  return rtf.format(diffYear, 'year');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

function pad4Year(y: number): string {
  if (y < 0) return `-${String(Math.abs(y)).padStart(4, '0')}`;
  return String(y).padStart(4, '0');
}

export function formatIsoInTimeZone(date: Date, timeZone: string): string {
  if (timeZone === 'UTC') {
    return date.toISOString();
  }
  const wall = getWallTimeParts(date, timeZone);
  const offsetMs = getTimeZoneOffsetMs(date, timeZone);
  const offset = formatOffsetLabel(offsetMs, '');
  return `${pad4Year(wall.year)}-${pad2(wall.month)}-${pad2(wall.day)}T${pad2(wall.hour)}:${pad2(wall.minute)}:${pad2(wall.second)}.${pad3(wall.millisecond)}${offset}`;
}

export function formatEpochOutputs(
  parsed: ParsedEpochData,
  timeZone: string,
  nowMs: number = Date.now(),
): FormattedDateOutput {
  const { date } = parsed;
  const offsetMs = getTimeZoneOffsetMs(date, timeZone);
  const offsetLabel = formatOffsetLabel(offsetMs, 'UTC');

  let selectedTzFormatted: string;
  try {
    selectedTzFormatted = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    selectedTzFormatted = date.toUTCString();
  }

  return {
    gmt: date.toUTCString(),
    selectedTz: selectedTzFormatted,
    selectedTzOffset: offsetLabel,
    isoUtc: date.toISOString(),
    isoSelectedTz: formatIsoInTimeZone(date, timeZone),
    rfc2822: date.toUTCString().replace(/GMT$/, '+0000'),
    relative: formatRelativeTime(parsed.epochMs, nowMs),
  };
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (year >= 0 && year < 100) {
    check.setUTCFullYear(year);
  }
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function datePartsToEpoch(
  input: DatePickerInput,
  timeZone: string,
): ParsedEpochResult {
  const fields = [input.year, input.month, input.day, input.hour, input.minute, input.second];
  if (fields.every((f) => f.trim() === '')) {
    return { ok: false, empty: true };
  }

  if (input.year.trim() === '' || input.month.trim() === '' || input.day.trim() === '') {
    return { ok: false, error: 'Year, Month, and Day are required.' };
  }

  const parseIntStrict = (val: string, fallback?: number): number | null => {
    const trimmed = val.trim();
    if (trimmed === '') return fallback ?? null;
    if (!/^-?\d+$/.test(trimmed)) return null;
    return Number.parseInt(trimmed, 10);
  };

  const year = parseIntStrict(input.year);
  const month = parseIntStrict(input.month);
  const day = parseIntStrict(input.day);
  const rawHour = parseIntStrict(input.hour, input.clockMode === '12h' ? 12 : 0);
  const minute = parseIntStrict(input.minute, 0);
  const second = parseIntStrict(input.second, 0);

  if (
    year === null ||
    month === null ||
    day === null ||
    rawHour === null ||
    minute === null ||
    second === null
  ) {
    return { ok: false, error: 'All date and time fields must be valid integers.' };
  }

  if (!isValidCalendarDate(year, month, day)) {
    return {
      ok: false,
      error: `Invalid calendar date: ${year}-${pad2(month)}-${pad2(day)}.`,
    };
  }

  let hour24 = rawHour;
  if (input.clockMode === '12h') {
    if (rawHour < 1 || rawHour > 12) {
      return { ok: false, error: 'Hour must be between 1 and 12 in 12-hour mode.' };
    }
    if (input.meridiem === 'AM') {
      hour24 = rawHour === 12 ? 0 : rawHour;
    } else {
      hour24 = rawHour === 12 ? 12 : rawHour + 12;
    }
  } else if (rawHour < 0 || rawHour > 23) {
    return { ok: false, error: 'Hour must be between 0 and 23 in 24-hour mode.' };
  }

  if (minute < 0 || minute > 59) {
    return { ok: false, error: 'Minute must be between 0 and 59.' };
  }

  if (second < 0 || second > 59) {
    return { ok: false, error: 'Second must be between 0 and 59.' };
  }

  const wallParts: WallTimeParts = {
    year,
    month,
    day,
    hour: hour24,
    minute,
    second,
    millisecond: 0,
  };

  const utcMs = wallTimeToUtcMs(wallParts, timeZone);
  if (Number.isNaN(utcMs)) {
    return { ok: false, error: 'Could not convert date to Unix timestamp.' };
  }

  return buildParsedEpochFromNs(BigInt(utcMs) * 1_000_000n, 's', 's');
}

export function getNowDatePickerInput(
  timeZone: string,
  clockMode: ClockMode,
  now: Date = new Date(),
): DatePickerInput {
  const wall = getWallTimeParts(now, timeZone);
  let hourStr: string;
  let meridiem: Meridiem = 'AM';

  if (clockMode === '12h') {
    meridiem = wall.hour >= 12 ? 'PM' : 'AM';
    const h12 = wall.hour % 12 === 0 ? 12 : wall.hour % 12;
    hourStr = String(h12);
  } else {
    hourStr = pad2(wall.hour);
  }

  return {
    year: String(wall.year),
    month: pad2(wall.month),
    day: pad2(wall.day),
    hour: hourStr,
    minute: pad2(wall.minute),
    second: pad2(wall.second),
    clockMode,
    meridiem,
  };
}
