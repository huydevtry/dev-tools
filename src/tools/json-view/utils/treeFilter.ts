import { getJsonValueType, type JsonValueType } from './jsonHelpers';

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
