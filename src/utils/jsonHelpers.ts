export type IndentOption = 2 | 4 | '\t';

export type JsonValueType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'array'
  | 'object';

export interface ParseResult {
  ok: boolean;
  data?: unknown;
  error?: string;
  line?: number;
  column?: number;
}

export function getJsonValueType(value: unknown): JsonValueType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const t = typeof value;
  if (t === 'string') return 'string';
  if (t === 'number') return 'number';
  if (t === 'boolean') return 'boolean';
  return 'object';
}

function positionToLineCol(text: string, pos: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(pos, text.length));
  const slice = text.slice(0, clamped);
  const lines = slice.split('\n');
  return {
    line: lines.length,
    column: lines[lines.length - 1].length + 1,
  };
}

export function parseJsonSafe(raw: string): ParseResult {
  if (!raw.trim()) {
    return { ok: false, error: 'Empty input', line: 1, column: 1 };
  }
  try {
    const data = JSON.parse(raw);
    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    let line: number | undefined;
    let column: number | undefined;

    const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (lineColMatch) {
      line = Number(lineColMatch[1]);
      column = Number(lineColMatch[2]);
    } else {
      const posMatch = message.match(/position\s+(\d+)/i);
      if (posMatch) {
        const coords = positionToLineCol(raw, Number(posMatch[1]));
        line = coords.line;
        column = coords.column;
      }
    }

    return { ok: false, error: message, line, column };
  }
}

export function formatJson(raw: string, indent: IndentOption = 2): string {
  const parsed = JSON.parse(raw);
  return JSON.stringify(parsed, null, indent);
}

export function minifyJson(raw: string): string {
  const parsed = JSON.parse(raw);
  return JSON.stringify(parsed);
}

export function sortJsonKeys(data: unknown, order: 'asc' | 'desc' = 'asc'): unknown {
  if (Array.isArray(data)) {
    return data.map((item) => sortJsonKeys(item, order));
  }
  if (data !== null && typeof data === 'object') {
    const entries = Object.entries(data as Record<string, unknown>);
    entries.sort(([a], [b]) => (order === 'asc' ? a.localeCompare(b) : b.localeCompare(a)));
    const result: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      result[k] = sortJsonKeys(v, order);
    }
    return result;
  }
  return data;
}

export function escapeJsonString(raw: string): string {
  return JSON.stringify(raw);
}

export function unescapeJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === 'string') {
      return parsed;
    }
  }
  const wrapped = `"${trimmed}"`;
  const parsed = JSON.parse(wrapped);
  return typeof parsed === 'string' ? parsed : raw;
}

export function formatPathToJsonPath(path: (string | number)[]): string {
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') {
      return `${acc}[${seg}]`;
    }
    if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(seg)) {
      return `${acc}.${seg}`;
    }
    const escaped = seg.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `${acc}['${escaped}']`;
  }, '$');
}

export function updateValueAtPath(
  root: unknown,
  path: (string | number)[],
  newValue: unknown,
): unknown {
  if (path.length === 0) return newValue;
  const [head, ...tail] = path;

  if (Array.isArray(root) && typeof head === 'number') {
    return root.map((item, idx) =>
      idx === head ? updateValueAtPath(item, tail, newValue) : item,
    );
  }

  if (root !== null && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    const key = String(head);
    return {
      ...obj,
      [key]: updateValueAtPath(obj[key], tail, newValue),
    };
  }

  return root;
}

export function renameKeyAtPath(
  root: unknown,
  path: (string | number)[],
  newKey: string,
): unknown {
  if (path.length === 0) return root;
  if (path.length === 1) {
    const oldKey = String(path[0]);
    if (root === null || typeof root !== 'object' || Array.isArray(root)) {
      return root;
    }
    const obj = root as Record<string, unknown>;
    if (oldKey === newKey || !(oldKey in obj)) return root;

    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === oldKey) {
        result[newKey] = v;
      } else if (k !== newKey) {
        result[k] = v;
      }
    }
    return result;
  }

  const [head, ...tail] = path;
  if (Array.isArray(root) && typeof head === 'number') {
    return root.map((item, idx) =>
      idx === head ? renameKeyAtPath(item, tail, newKey) : item,
    );
  }
  if (root !== null && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    const key = String(head);
    return {
      ...obj,
      [key]: renameKeyAtPath(obj[key], tail, newKey),
    };
  }
  return root;
}

export function deleteAtPath(root: unknown, path: (string | number)[]): unknown {
  if (path.length === 0) return root;
  const [head, ...tail] = path;

  if (path.length === 1) {
    if (Array.isArray(root) && typeof head === 'number') {
      return root.filter((_, idx) => idx !== head);
    }
    if (root !== null && typeof root === 'object' && !Array.isArray(root)) {
      const obj = { ...(root as Record<string, unknown>) };
      delete obj[String(head)];
      return obj;
    }
    return root;
  }

  if (Array.isArray(root) && typeof head === 'number') {
    return root.map((item, idx) => (idx === head ? deleteAtPath(item, tail) : item));
  }
  if (root !== null && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    const key = String(head);
    return {
      ...obj,
      [key]: deleteAtPath(obj[key], tail),
    };
  }
  return root;
}

export function addNodeAtPath(
  root: unknown,
  path: (string | number)[],
  key: string,
  value: unknown,
): unknown {
  if (path.length === 0) {
    if (Array.isArray(root)) {
      return [...root, value];
    }
    if (root !== null && typeof root === 'object') {
      return { ...(root as Record<string, unknown>), [key]: value };
    }
    return root;
  }

  const [head, ...tail] = path;
  if (Array.isArray(root) && typeof head === 'number') {
    return root.map((item, idx) =>
      idx === head ? addNodeAtPath(item, tail, key, value) : item,
    );
  }
  if (root !== null && typeof root === 'object' && !Array.isArray(root)) {
    const obj = root as Record<string, unknown>;
    const k = String(head);
    return {
      ...obj,
      [k]: addNodeAtPath(obj[k], tail, key, value),
    };
  }
  return root;
}

export function parsePrimitiveInput(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === 'null') return null;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
    return Number(trimmed);
  }
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return raw;
    }
  }
  return raw;
}

export const SAMPLE_JSON = {
  app: 'JSON View Studio',
  version: '1.0.0',
  deployedOn: 'Cloudflare Pages',
  features: ['Format', 'Edit', 'Query (JSONPath)', 'Filter', 'Tree View'],
  store: {
    name: 'DevBooks',
    open: true,
    rating: 4.9,
    books: [
      {
        id: 101,
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        price: 38.5,
        inStock: true,
        tags: ['distributed-systems', 'architecture'],
      },
      {
        id: 102,
        title: 'Clean Architecture',
        author: 'Robert C. Martin',
        price: 29.0,
        inStock: true,
        tags: ['software-design', 'patterns'],
      },
      {
        id: 103,
        title: 'The Pragmatic Programmer',
        author: 'David Thomas & Andrew Hunt',
        price: 34.99,
        inStock: false,
        tags: ['craftsmanship', 'career'],
      },
    ],
  },
  metadata: null,
};

export const SAMPLE_JSON_RIGHT = {
  app: 'JSON View Studio',
  version: '2.0.0',
  deployedOn: 'Cloudflare Pages',
  features: ['Format', 'Edit', 'Query (JSONPath)', 'Filter', 'Tree View', 'Compare Diff'],
  store: {
    name: 'DevBooks Pro',
    open: true,
    rating: 4.9,
    books: [
      {
        id: 101,
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        price: 38.5,
        inStock: true,
        tags: ['distributed-systems', 'architecture'],
      },
      {
        id: 102,
        title: 'Clean Architecture',
        author: 'Robert C. Martin',
        price: 25.0,
        inStock: true,
        tags: ['software-design', 'patterns'],
      },
    ],
  },
  extraInfo: { compareReady: true },
};
