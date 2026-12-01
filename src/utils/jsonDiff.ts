import { formatPathToJsonPath, getJsonValueType } from './jsonHelpers';

export type DiffType = 'added' | 'removed' | 'modified';
export type DiffStatus = DiffType | 'ancestor';

export interface DiffEntry {
  pathKey: string;
  path: (string | number)[];
  type: DiffType;
  leftValue?: unknown;
  rightValue?: unknown;
}

export interface DiffSummary {
  added: number;
  removed: number;
  modified: number;
  total: number;
}

export interface JsonDiffResult {
  entries: DiffEntry[];
  leftMap: Record<string, DiffStatus>;
  rightMap: Record<string, DiffStatus>;
  summary: DiffSummary;
}

function markAncestors(map: Record<string, DiffStatus>, path: (string | number)[]) {
  for (let i = 0; i < path.length; i++) {
    const ancestorKey = formatPathToJsonPath(path.slice(0, i));
    if (!map[ancestorKey]) {
      map[ancestorKey] = 'ancestor';
    }
  }
}

export function diffJson(left: unknown, right: unknown): JsonDiffResult {
  const entries: DiffEntry[] = [];
  const leftMap: Record<string, DiffStatus> = {};
  const rightMap: Record<string, DiffStatus> = {};

  function walk(a: unknown, b: unknown, path: (string | number)[]) {
    const typeA = getJsonValueType(a);
    const typeB = getJsonValueType(b);
    const pathKey = formatPathToJsonPath(path);

    if (typeA !== typeB) {
      entries.push({ pathKey, path, type: 'modified', leftValue: a, rightValue: b });
      leftMap[pathKey] = 'modified';
      rightMap[pathKey] = 'modified';
      markAncestors(leftMap, path);
      markAncestors(rightMap, path);
      return;
    }

    if (typeA === 'object' && a !== null && b !== null) {
      const objA = a as Record<string, unknown>;
      const objB = b as Record<string, unknown>;
      const keys = new Set([...Object.keys(objA), ...Object.keys(objB)]);

      for (const key of keys) {
        const nextPath = [...path, key];
        const nextKey = formatPathToJsonPath(nextPath);
        const inA = Object.prototype.hasOwnProperty.call(objA, key);
        const inB = Object.prototype.hasOwnProperty.call(objB, key);

        if (inA && !inB) {
          entries.push({ pathKey: nextKey, path: nextPath, type: 'removed', leftValue: objA[key] });
          leftMap[nextKey] = 'removed';
          markAncestors(leftMap, nextPath);
          markAncestors(rightMap, path);
          if (path.length > 0 && !rightMap[pathKey]) rightMap[pathKey] = 'ancestor';
        } else if (!inA && inB) {
          entries.push({ pathKey: nextKey, path: nextPath, type: 'added', rightValue: objB[key] });
          rightMap[nextKey] = 'added';
          markAncestors(rightMap, nextPath);
          markAncestors(leftMap, path);
          if (path.length > 0 && !leftMap[pathKey]) leftMap[pathKey] = 'ancestor';
        } else {
          walk(objA[key], objB[key], nextPath);
        }
      }
      return;
    }

    if (typeA === 'array') {
      const arrA = a as unknown[];
      const arrB = b as unknown[];
      const maxLen = Math.max(arrA.length, arrB.length);

      for (let i = 0; i < maxLen; i++) {
        const nextPath = [...path, i];
        const nextKey = formatPathToJsonPath(nextPath);

        if (i >= arrB.length) {
          entries.push({ pathKey: nextKey, path: nextPath, type: 'removed', leftValue: arrA[i] });
          leftMap[nextKey] = 'removed';
          markAncestors(leftMap, nextPath);
          markAncestors(rightMap, path);
          if (path.length > 0 && !rightMap[pathKey]) rightMap[pathKey] = 'ancestor';
        } else if (i >= arrA.length) {
          entries.push({ pathKey: nextKey, path: nextPath, type: 'added', rightValue: arrB[i] });
          rightMap[nextKey] = 'added';
          markAncestors(rightMap, nextPath);
          markAncestors(leftMap, path);
          if (path.length > 0 && !leftMap[pathKey]) leftMap[pathKey] = 'ancestor';
        } else {
          walk(arrA[i], arrB[i], nextPath);
        }
      }
      return;
    }

    if (!Object.is(a, b)) {
      entries.push({ pathKey, path, type: 'modified', leftValue: a, rightValue: b });
      leftMap[pathKey] = 'modified';
      rightMap[pathKey] = 'modified';
      markAncestors(leftMap, path);
      markAncestors(rightMap, path);
    }
  }

  walk(left, right, []);

  const summary = entries.reduce<DiffSummary>(
    (acc, entry) => {
      acc[entry.type] += 1;
      acc.total += 1;
      return acc;
    },
    { added: 0, removed: 0, modified: 0, total: 0 },
  );

  return { entries, leftMap, rightMap, summary };
}
