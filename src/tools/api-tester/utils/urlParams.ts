import type { KeyValueRow } from '../types';

export function createKeyValueRow(key = '', value = '', enabled = true): KeyValueRow {
  return {
    id: crypto.randomUUID(),
    key,
    value,
    enabled,
  };
}

/**
 * Ensures a URL has an explicit http:// or https:// scheme.
 */
export function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Extracts query parameters from a URL string into KeyValueRow[].
 */
export function parseQueryParamsFromUrl(rawUrl: string): KeyValueRow[] {
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];

  const qIndex = trimmed.indexOf('?');
  if (qIndex === -1) return [];

  const hashIndex = trimmed.indexOf('#', qIndex);
  const queryString =
    hashIndex === -1 ? trimmed.slice(qIndex + 1) : trimmed.slice(qIndex + 1, hashIndex);

  if (!queryString) return [];

  const params = new URLSearchParams(queryString);
  const rows: KeyValueRow[] = [];
  params.forEach((value, key) => {
    rows.push(createKeyValueRow(key, value, true));
  });
  return rows;
}

/**
 * Rebuilds a URL string by replacing its query string with enabled KeyValueRow entries.
 */
export function applyQueryParamsToUrl(rawUrl: string, rows: KeyValueRow[]): string {
  const trimmed = rawUrl.trim();
  const qIndex = trimmed.indexOf('?');
  const hashIndex = trimmed.indexOf('#');

  const base =
    qIndex !== -1
      ? trimmed.slice(0, qIndex)
      : hashIndex !== -1
        ? trimmed.slice(0, hashIndex)
        : trimmed;

  const hash = hashIndex !== -1 ? trimmed.slice(hashIndex) : '';

  const search = new URLSearchParams();
  for (const row of rows) {
    if (!row.enabled) continue;
    const key = row.key.trim();
    if (!key) continue;
    search.append(key, row.value);
  }

  const qs = search.toString();
  return `${base}${qs ? `?${qs}` : ''}${hash}`;
}
