import {
  buildParsedEpochFromNs,
  isValidCalendarDate,
  type ParsedEpochData,
} from './epochConverter';
import { getWallTimeParts, isValidTimeZone, wallTimeToUtcMs } from './timezones';

export type DetectedDateFormat =
  | 'ISO 8601 / RFC 3339'
  | 'RFC 9557'
  | 'RFC 5322 / HTTP-date'
  | 'Y-M-D'
  | 'D-M-Y'
  | 'M/D/Y'
  | 'Relative'
  | 'Date String';

export type DateStringParseResult =
  | {
      ok: true;
      format: DetectedDateFormat;
      appliedTimeZone: string;
      data: ParsedEpochData;
    }
  | {
      ok: false;
      empty?: boolean;
      error?: string;
    };

function buildSuccess(
  epochNs: bigint,
  format: DetectedDateFormat,
  appliedTimeZone: string,
): DateStringParseResult {
  const parsed = buildParsedEpochFromNs(epochNs, 's', 's');
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return {
    ok: true,
    format,
    appliedTimeZone,
    data: parsed.data,
  };
}

function parseTimeComponents(
  hourStr?: string,
  minStr?: string,
  secStr?: string,
  ampm?: string,
): { ok: true; hour: number; minute: number; second: number } | { ok: false; error: string } {
  if (!hourStr) {
    return { ok: true, hour: 0, minute: 0, second: 0 };
  }
  let hour = Number.parseInt(hourStr, 10);
  const minute = minStr ? Number.parseInt(minStr, 10) : 0;
  const second = secStr ? Number.parseInt(secStr, 10) : 0;

  if (ampm) {
    if (hour < 1 || hour > 12) {
      return { ok: false, error: 'Hour must be between 1 and 12 when using AM/PM.' };
    }
    const upper = ampm.toUpperCase();
    if (upper === 'AM') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
  } else if (hour < 0 || hour > 23) {
    return { ok: false, error: 'Hour must be between 0 and 23.' };
  }

  if (minute < 0 || minute > 59 || second < 0 || second > 59) {
    return { ok: false, error: 'Minute and second must be between 0 and 59.' };
  }

  return { ok: true, hour, minute, second };
}

function parseOffsetToMs(offsetStr: string): number | null {
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(offsetStr);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = Number.parseInt(match[2], 10);
  const minutes = Number.parseInt(match[3], 10);
  if (hours > 23 || minutes > 59) return null;
  return sign * (hours * 60 + minutes) * 60_000;
}

function tryParseRelative(
  trimmed: string,
  defaultTimeZone: string,
  nowMs: number,
): DateStringParseResult | null {
  const lower = trimmed.toLowerCase().replace(/\s+/g, ' ');

  if (lower === 'now') {
    return buildSuccess(BigInt(nowMs) * 1_000_000n, 'Relative', defaultTimeZone);
  }

  if (lower === 'today' || lower === 'yesterday' || lower === 'tomorrow') {
    const wall = getWallTimeParts(new Date(nowMs), defaultTimeZone);
    const dayShift = lower === 'yesterday' ? -1 : lower === 'tomorrow' ? 1 : 0;
    const baseUtc = new Date(Date.UTC(wall.year, wall.month - 1, wall.day + dayShift, 0, 0, 0));
    const shiftedMs = wallTimeToUtcMs(
      {
        year: baseUtc.getUTCFullYear(),
        month: baseUtc.getUTCMonth() + 1,
        day: baseUtc.getUTCDate(),
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
      },
      defaultTimeZone,
    );
    return buildSuccess(BigInt(shiftedMs) * 1_000_000n, 'Relative', defaultTimeZone);
  }

  // Matches: "+2 hours", "-30 min", "in 5 days", "3 weeks ago"
  const relPatterns: Array<{ re: RegExp; signMode: 'signed' | 'plus' | 'minus' }> = [
    {
      re: /^([+-])\s*(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|mon|month|months|y|yr|yrs|year|years)$/,
      signMode: 'signed',
    },
    {
      re: /^in\s+(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|mon|month|months|y|yr|yrs|year|years)$/,
      signMode: 'plus',
    },
    {
      re: /^(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|mon|month|months|y|yr|yrs|year|years)\s+ago$/,
      signMode: 'minus',
    },
  ];

  for (const { re, signMode } of relPatterns) {
    const match = re.exec(lower);
    if (!match) continue;

    let amount: number;
    let unitRaw: string;
    if (signMode === 'signed') {
      const sign = match[1] === '-' ? -1 : 1;
      amount = sign * Number.parseInt(match[2], 10);
      unitRaw = match[3];
    } else {
      amount = (signMode === 'minus' ? -1 : 1) * Number.parseInt(match[1], 10);
      unitRaw = match[2];
    }

    const fixedUnitsMs: Record<string, number> = {
      s: 1_000,
      sec: 1_000,
      secs: 1_000,
      second: 1_000,
      seconds: 1_000,
      m: 60_000,
      min: 60_000,
      mins: 60_000,
      minute: 60_000,
      minutes: 60_000,
      h: 3_600_000,
      hr: 3_600_000,
      hrs: 3_600_000,
      hour: 3_600_000,
      hours: 3_600_000,
      d: 86_400_000,
      day: 86_400_000,
      days: 86_400_000,
      w: 604_800_000,
      wk: 604_800_000,
      wks: 604_800_000,
      week: 604_800_000,
      weeks: 604_800_000,
    };

    if (unitRaw in fixedUnitsMs) {
      const targetMs = nowMs + amount * fixedUnitsMs[unitRaw];
      return buildSuccess(BigInt(targetMs) * 1_000_000n, 'Relative', defaultTimeZone);
    }

    // Calendar-aware months / years
    const d = new Date(nowMs);
    if (unitRaw.startsWith('mo')) {
      d.setUTCMonth(d.getUTCMonth() + amount);
    } else {
      d.setUTCFullYear(d.getUTCFullYear() + amount);
    }
    return buildSuccess(BigInt(d.getTime()) * 1_000_000n, 'Relative', defaultTimeZone);
  }

  return null;
}

const ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:(Z|z)|([+-]\d{2}:?\d{2}))?)?$/;

function tryParseIsoOrRfc9557(
  trimmed: string,
  defaultTimeZone: string,
): DateStringParseResult | null {
  let core = trimmed;
  let isRfc9557 = false;
  let bracketTimeZone: string | null = null;

  // Strip RFC 9557 bracketed annotations, e.g. [Asia/Ho_Chi_Minh][u-ca=iso8601]
  const bracketMatch = /^(.*?)((?:\[[^\]]+\])+)$/.exec(trimmed);
  if (bracketMatch) {
    isRfc9557 = true;
    core = bracketMatch[1].trim();
    const annotations = Array.from(bracketMatch[2].matchAll(/\[([^\]]+)\]/g)).map((m) => m[1]);
    for (const ann of annotations) {
      if (!ann.includes('=')) {
        const tzCandidate = ann.replace(/^!/, '');
        if (isValidTimeZone(tzCandidate)) {
          bracketTimeZone = tzCandidate;
        }
      }
    }
  }

  const match = ISO_RE.exec(core);
  if (!match) return null;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (!isValidCalendarDate(year, month, day)) {
    return { ok: false, error: `Invalid calendar date: ${match[1]}-${match[2]}-${match[3]}.` };
  }

  const hasTime = match[4] !== undefined;
  const hour = hasTime ? Number.parseInt(match[4], 10) : 0;
  const minute = hasTime ? Number.parseInt(match[5], 10) : 0;
  const second = match[6] !== undefined ? Number.parseInt(match[6], 10) : 0;

  if (hour > 23 || minute > 59 || second > 59) {
    return { ok: false, error: 'Time components out of valid range.' };
  }

  const fracRaw = match[7] ?? '';
  const fracNs = BigInt(fracRaw.padEnd(9, '0').slice(0, 9));
  const msPart = Number(fracNs / 1_000_000n);
  const subMsNs = fracNs % 1_000_000n;

  const zFlag = match[8];
  const offsetStr = match[9];

  const format: DetectedDateFormat = isRfc9557
    ? 'RFC 9557'
    : hasTime || zFlag || offsetStr
      ? 'ISO 8601 / RFC 3339'
      : 'Y-M-D';

  if (zFlag) {
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, msPart);
    return buildSuccess(BigInt(utcMs) * 1_000_000n + subMsNs, format, 'UTC');
  }

  if (offsetStr) {
    const offsetMs = parseOffsetToMs(offsetStr);
    if (offsetMs === null) {
      return { ok: false, error: `Invalid timezone offset: ${offsetStr}.` };
    }
    const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, msPart) - offsetMs;
    return buildSuccess(
      BigInt(utcMs) * 1_000_000n + subMsNs,
      format,
      bracketTimeZone ?? `UTC${offsetStr}`,
    );
  }

  const effectiveTz = bracketTimeZone ?? defaultTimeZone;
  const utcMs = wallTimeToUtcMs(
    { year, month, day, hour, minute, second, millisecond: msPart },
    effectiveTz,
  );
  return buildSuccess(BigInt(utcMs) * 1_000_000n + subMsNs, format, effectiveTz);
}

const DMY_RE =
  /^(\d{1,2})[-.](\d{1,2})[-.](\d{4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i;

const MDY_RE =
  /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i;

const RFC5322_HINT_RE =
  /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+)?\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}/i;

export function parseDateString(
  raw: string,
  defaultTimeZone: string = 'UTC',
  nowMs: number = Date.now(),
): DateStringParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, empty: true };
  }

  // Reject pure numbers (those belong in Epoch -> Date)
  if (/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    return {
      ok: false,
      error: 'Input looks like a numeric Unix timestamp. Use the Epoch → Date converter above.',
    };
  }

  // 1. Relative date expressions
  const rel = tryParseRelative(trimmed, defaultTimeZone, nowMs);
  if (rel) return rel;

  // 2. ISO 8601 / RFC 3339 / RFC 9557 / Y-M-D
  const iso = tryParseIsoOrRfc9557(trimmed, defaultTimeZone);
  if (iso) return iso;

  // 3. D-M-Y (DD-MM-YYYY or DD.MM.YYYY)
  const dmyMatch = DMY_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number.parseInt(dmyMatch[1], 10);
    const month = Number.parseInt(dmyMatch[2], 10);
    const year = Number.parseInt(dmyMatch[3], 10);
    if (!isValidCalendarDate(year, month, day)) {
      return { ok: false, error: `Invalid D-M-Y date: ${dmyMatch[1]}-${dmyMatch[2]}-${dmyMatch[3]}.` };
    }
    const time = parseTimeComponents(dmyMatch[4], dmyMatch[5], dmyMatch[6], dmyMatch[7]);
    if (!time.ok) return { ok: false, error: time.error };

    const utcMs = wallTimeToUtcMs(
      { year, month, day, hour: time.hour, minute: time.minute, second: time.second, millisecond: 0 },
      defaultTimeZone,
    );
    return buildSuccess(BigInt(utcMs) * 1_000_000n, 'D-M-Y', defaultTimeZone);
  }

  // 4. M/D/Y (MM/DD/YYYY)
  const mdyMatch = MDY_RE.exec(trimmed);
  if (mdyMatch) {
    const month = Number.parseInt(mdyMatch[1], 10);
    const day = Number.parseInt(mdyMatch[2], 10);
    const year = Number.parseInt(mdyMatch[3], 10);
    if (!isValidCalendarDate(year, month, day)) {
      return { ok: false, error: `Invalid M/D/Y date: ${mdyMatch[1]}/${mdyMatch[2]}/${mdyMatch[3]}.` };
    }
    const time = parseTimeComponents(mdyMatch[4], mdyMatch[5], mdyMatch[6], mdyMatch[7]);
    if (!time.ok) return { ok: false, error: time.error };

    const utcMs = wallTimeToUtcMs(
      { year, month, day, hour: time.hour, minute: time.minute, second: time.second, millisecond: 0 },
      defaultTimeZone,
    );
    return buildSuccess(BigInt(utcMs) * 1_000_000n, 'M/D/Y', defaultTimeZone);
  }

  // 5. RFC 5322 / HTTP-date or general JS-parseable date string
  const parsedMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedMs)) {
    const format: DetectedDateFormat = RFC5322_HINT_RE.test(trimmed)
      ? 'RFC 5322 / HTTP-date'
      : 'Date String';
    return buildSuccess(BigInt(parsedMs) * 1_000_000n, format, 'Parsed from string');
  }

  return {
    ok: false,
    error:
      'Unrecognized date format. Try ISO 8601 (2026-12-25T07:18:16Z), D-M-Y (25-12-2026), M/D/Y (12/25/2026), HTTP-date, or relative (+2 hours, yesterday).',
  };
}
