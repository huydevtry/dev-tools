import jmespath from 'jmespath';

export type TransformOperator = 'equals' | 'not_equals' | 'contains' | 'gt' | 'lt' | 'exists';

export interface StructuredTransformConfig {
  targetPath?: string; // dot-separated path to array, empty = root
  filterField?: string;
  filterOp?: TransformOperator;
  filterValue?: string;
  sortField?: string;
  sortOrder?: 'asc' | 'desc' | 'none';
  pickFields?: string; // comma-separated field names
}

export interface TransformResult {
  ok: boolean;
  result?: unknown;
  error?: string;
}

export const SAMPLE_JMESPATH_QUERIES = [
  { label: 'All book titles', expression: 'store.books[*].title' },
  { label: 'Books under $35', expression: 'store.books[?price < `35`].{title: title, price: price}' },
  { label: 'In-stock books sorted by price', expression: 'sort_by(store.books[?inStock], &price)[*].title' },
  { label: 'Store summary', expression: '{store: store.name, totalBooks: length(store.books)}' },
];

export function evaluateJmesPath(data: unknown, expression: string): TransformResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: true, result: data };
  }
  if (data === undefined) {
    return { ok: false, error: 'No valid JSON data to transform.' };
  }
  try {
    const result = jmespath.search(data, trimmed);
    return { ok: true, result };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid JMESPath expression',
    };
  }
}

function getByDotPath(obj: unknown, dotPath: string): unknown {
  if (!dotPath.trim()) return obj;
  const parts = dotPath.split('.').filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || typeof cur !== 'object') return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      cur = Number.isInteger(idx) ? cur[idx] : undefined;
    } else {
      cur = (cur as Record<string, unknown>)[part];
    }
  }
  return cur;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

function matchesCondition(
  item: unknown,
  field: string,
  op: TransformOperator,
  rawTarget: string,
): boolean {
  const val = field ? getByDotPath(item, field) : item;
  if (op === 'exists') {
    return val !== undefined && val !== null && val !== '';
  }
  if (val === undefined) return false;

  const targetLower = rawTarget.toLowerCase();
  const valStr = typeof val === 'object' ? JSON.stringify(val) : String(val);

  switch (op) {
    case 'equals':
      return valStr.toLowerCase() === targetLower;
    case 'not_equals':
      return valStr.toLowerCase() !== targetLower;
    case 'contains':
      return valStr.toLowerCase().includes(targetLower);
    case 'gt':
      return Number(val) > Number(rawTarget);
    case 'lt':
      return Number(val) < Number(rawTarget);
    default:
      return true;
  }
}

/**
 * Applies structured Filter, Sort, and Pick operations to a target array (or root array).
 */
export function applyStructuredTransform(
  data: unknown,
  config: StructuredTransformConfig,
): TransformResult {
  if (data === undefined) {
    return { ok: false, error: 'No valid JSON data to transform.' };
  }

  const target = config.targetPath ? getByDotPath(data, config.targetPath) : data;
  if (!Array.isArray(target)) {
    return {
      ok: false,
      error: config.targetPath
        ? `Target path "${config.targetPath}" is not an array.`
        : 'Structured transform requires an array (or specify a Target Array Path like "store.books").',
    };
  }

  let items = [...target];

  // 1. Filter
  if (config.filterField?.trim() || config.filterOp === 'exists') {
    const field = config.filterField?.trim() ?? '';
    const op = config.filterOp ?? 'contains';
    const val = config.filterValue ?? '';
    if (op === 'exists' || val !== '') {
      items = items.filter((item) => matchesCondition(item, field, op, val));
    }
  }

  // 2. Sort
  if (config.sortOrder && config.sortOrder !== 'none') {
    const sortField = config.sortField?.trim() ?? '';
    const dir = config.sortOrder === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const va = sortField ? getByDotPath(a, sortField) : a;
      const vb = sortField ? getByDotPath(b, sortField) : b;
      return compareValues(va, vb) * dir;
    });
  }

  // 3. Pick fields
  const picks = (config.pickFields ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (picks.length > 0) {
    items = items.map((item) => {
      if (item === null || typeof item !== 'object' || Array.isArray(item)) return item;
      const record = item as Record<string, unknown>;
      const picked: Record<string, unknown> = {};
      for (const key of picks) {
        if (key in record) picked[key] = record[key];
      }
      return picked;
    });
  }

  return { ok: true, result: items };
}
