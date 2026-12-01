import { JSONPath } from 'jsonpath-plus';
import { getJsonValueType, type JsonValueType } from './jsonHelpers';

export interface QueryResult {
  ok: boolean;
  values: unknown[];
  paths: string[];
  error?: string;
}

export const SAMPLE_QUERIES = [
  { label: 'All book titles', expression: '$.store.books[*].title' },
  { label: 'Books under $35', expression: '$.store.books[?(@.price < 35)]' },
  { label: 'In-stock book authors', expression: '$.store.books[?(@.inStock == true)].author' },
  { label: 'All tags (recursive)', expression: '$..tags[*]' },
  { label: 'All IDs (recursive)', expression: '$..id' },
];

export function evaluateJsonPath(data: unknown, expression: string): QueryResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: true, values: [], paths: [] };
  }
  if (data === undefined) {
    return { ok: false, values: [], paths: [], error: 'No valid JSON data to query.' };
  }

  try {
    const values = JSONPath({ path: trimmed, json: data as object, resultType: 'value' }) as unknown[];
    const paths = JSONPath({ path: trimmed, json: data as object, resultType: 'path' }) as string[];
    return {
      ok: true,
      values: Array.isArray(values) ? values : [values],
      paths: Array.isArray(paths) ? paths : [paths],
    };
  } catch (err) {
    return {
      ok: false,
      values: [],
      paths: [],
      error: err instanceof Error ? err.message : 'Invalid JSONPath expression',
    };
  }
}

export interface FilteredTreeResult {
  matched: boolean;
  data: unknown;
}

/**
 * Recursively filters a JSON structure by search term (matching key or primitive value)
 * and/or value type, preserving parent hierarchy for matching descendants.
 */
export function filterJsonTree(
  data: unknown,
  searchTerm: string,
  typeFilter: JsonValueType | 'all' = 'all',
  currentKey?: string,
): FilteredTreeResult {
  const term = searchTerm.trim().toLowerCase();
  const valueType = getJsonValueType(data);
  const keyMatches = currentKey !== undefined && term !== '' && currentKey.toLowerCase().includes(term);

  const matchesType = typeFilter === 'all' || valueType === typeFilter;

  if (valueType !== 'object' && valueType !== 'array') {
    const strVal = String(data).toLowerCase();
    const valMatches = term === '' || strVal.includes(term) || keyMatches;
    return {
      matched: valMatches && matchesType,
      data,
    };
  }

  if (Array.isArray(data)) {
    const filteredItems: unknown[] = [];
    for (let i = 0; i < data.length; i++) {
      const childRes = filterJsonTree(data[i], searchTerm, typeFilter, String(i));
      if (childRes.matched) {
        filteredItems.push(childRes.data);
      }
    }
    const selfMatch = (term === '' || keyMatches) && typeFilter === 'array';
    if (filteredItems.length > 0) {
      return { matched: true, data: filteredItems };
    }
    if (selfMatch) {
      return { matched: true, data };
    }
    return { matched: false, data: [] };
  }

  const obj = data as Record<string, unknown>;
  const filteredObj: Record<string, unknown> = {};
  let hasChildMatch = false;

  for (const [k, v] of Object.entries(obj)) {
    const childRes = filterJsonTree(v, searchTerm, typeFilter, k);
    if (childRes.matched) {
      filteredObj[k] = childRes.data;
      hasChildMatch = true;
    }
  }

  const selfMatch = (term === '' || keyMatches) && typeFilter === 'object';
  if (hasChildMatch) {
    return { matched: true, data: filteredObj };
  }
  if (selfMatch) {
    return { matched: true, data: obj };
  }
  return { matched: false, data: {} };
}
