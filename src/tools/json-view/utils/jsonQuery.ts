import { JSONPath } from 'jsonpath-plus';
export { filterJsonTree, type FilteredTreeResult } from './treeFilter';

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

