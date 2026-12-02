import { jsonrepair } from 'jsonrepair';
import type { IndentOption } from './jsonHelpers';

export type RepairResult =
  | { ok: true; repaired: string; changed: boolean }
  | { ok: false; error: string };

/**
 * Attempts to repair malformed JSON (unquoted keys, single quotes, trailing commas,
 * comments, missing brackets, Python literals, etc.) and formats the result.
 */
export function repairJsonSafe(raw: string, indent: IndentOption = 2): RepairResult {
  if (!raw.trim()) {
    return { ok: false, error: 'Document is empty.' };
  }
  try {
    const repairedRaw = jsonrepair(raw);
    const parsed = JSON.parse(repairedRaw);
    const formatted = JSON.stringify(parsed, null, indent);
    return {
      ok: true,
      repaired: formatted,
      changed: formatted !== raw.trim() && repairedRaw !== raw,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to repair JSON.',
    };
  }
}
