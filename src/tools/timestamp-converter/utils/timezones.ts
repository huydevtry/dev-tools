export interface WallTimeParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  millisecond: number; // 0-999
}

const FALLBACK_TIMEZONES: string[] = [
  'UTC',
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Moscow',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Ho_Chi_Minh',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
];

const BASE_POPULAR_TIMEZONES: string[] = [
  'UTC',
  'Asia/Ho_Chi_Minh',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

let cachedTimeZones: string[] | null = null;

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getAvailableTimeZones(): string[] {
  if (cachedTimeZones) return cachedTimeZones;

  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      const supported = intlWithSupported.supportedValuesOf('timeZone');
      const set = new Set<string>(['UTC', getLocalTimeZone(), ...supported]);
      cachedTimeZones = Array.from(set);
      return cachedTimeZones;
    }
  } catch {
    // Fall back to curated list
  }

  cachedTimeZones = Array.from(new Set(['UTC', getLocalTimeZone(), ...FALLBACK_TIMEZONES]));
  return cachedTimeZones;
}

export function getPopularTimeZones(localTimeZone: string = getLocalTimeZone()): string[] {
  const ordered = ['UTC', localTimeZone, ...BASE_POPULAR_TIMEZONES];
  return Array.from(new Set(ordered)).filter(isValidTimeZone);
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  if (timeZone === 'UTC') return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function getWallTimeParts(date: Date, timeZone: string): WallTimeParts {
  if (timeZone === 'UTC') {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      second: date.getUTCSeconds(),
      millisecond: date.getUTCMilliseconds(),
    };
  }

  const parts = getPartsFormatter(timeZone).formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const rawHour = Number(map.hour ?? '0');
  return {
    year: Number(map.year ?? '1970'),
    month: Number(map.month ?? '1'),
    day: Number(map.day ?? '1'),
    hour: rawHour === 24 ? 0 : rawHour,
    minute: Number(map.minute ?? '0'),
    second: Number(map.second ?? '0'),
    millisecond: date.getUTCMilliseconds(),
  };
}

/**
 * Returns the timezone offset in milliseconds (local - UTC) at the given instant.
 * Example: Asia/Ho_Chi_Minh (UTC+07:00) returns +25_200_000.
 */
export function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  if (timeZone === 'UTC') return 0;

  const wall = getWallTimeParts(date, timeZone);
  const wallAsUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
    0,
  );
  // Normalize full year for years 0..99
  const normalizedWallAsUtc =
    wall.year >= 0 && wall.year < 100
      ? (() => {
          const d = new Date(wallAsUtc);
          d.setUTCFullYear(wall.year);
          return d.getTime();
        })()
      : wallAsUtc;

  const truncatedUtc = Math.floor(date.getTime() / 1000) * 1000;
  return normalizedWallAsUtc - truncatedUtc;
}

export function formatOffsetLabel(offsetMs: number, prefix: 'UTC' | '' = 'UTC'): string {
  const totalMinutes = Math.round(offsetMs / 60_000);
  const sign = totalMinutes >= 0 ? '+' : '-';
  const absMinutes = Math.abs(totalMinutes);
  const hours = String(Math.floor(absMinutes / 60)).padStart(2, '0');
  const minutes = String(absMinutes % 60).padStart(2, '0');
  return `${prefix}${sign}${hours}:${minutes}`;
}

/**
 * Converts wall-clock date/time components in an arbitrary IANA timezone to UTC milliseconds.
 * Uses a two-pass offset lookup to accurately resolve DST transitions.
 */
export function wallTimeToUtcMs(parts: WallTimeParts, timeZone: string): number {
  const baseDate = new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      parts.millisecond,
    ),
  );
  if (parts.year >= 0 && parts.year < 100) {
    baseDate.setUTCFullYear(parts.year);
  }
  const guess = baseDate.getTime();

  if (timeZone === 'UTC') {
    return guess;
  }

  const offset1 = getTimeZoneOffsetMs(new Date(guess), timeZone);
  const utc1 = guess - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(utc1), timeZone);
  return guess - offset2;
}
