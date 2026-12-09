const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

export interface UnserializeOptions {
  /** Whether to include `__php_class` and `__serialized` metadata for PHP objects */
  preservePhpObjects?: boolean;
  /** JSON indentation spaces (0 for minified) */
  indent?: number;
  /** Recursively unserialize nested PHP serialized strings (default: false) */
  recursive?: boolean;
  /** Maximum recursion depth for nested unserialization (default: 10) */
  maxDepth?: number;
}

export interface NestedSerializedInfo {
  /** True when the root unserialized value is itself a PHP serialized string */
  isTopLevelString: boolean;
  /** Total number of nested PHP serialized string nodes found */
  count: number;
  /** Sample paths to nested serialized strings (capped at 5) */
  paths: string[];
  /** Maximum nesting depth detected (>= 2 when nested data exists) */
  maxDepth: number;
}

export interface SerializeOptions {
  /** Whether objects with `__php_class` should serialize as PHP `O:...` objects */
  restorePhpObjects?: boolean;
}

export type InputFormat = 'php' | 'json' | 'unknown';

/**
 * Normalizes PHP object property names by stripping visibility prefixes:
 * - Protected: `\0*\0propName` -> `propName`
 * - Private: `\0ClassName\0propName` -> `propName`
 */
function normalizePhpPropertyName(rawKey: string): string {
  if (!rawKey.startsWith('\0')) {
    return rawKey;
  }
  const secondNull = rawKey.indexOf('\0', 1);
  if (secondNull !== -1) {
    return rawKey.slice(secondNull + 1);
  }
  return rawKey;
}

class PhpUnserializer {
  private readonly bytes: Uint8Array;
  private offset = 0;
  private readonly refs: unknown[] = [];

  constructor(input: string) {
    this.bytes = textEncoder.encode(input.trim());
  }

  private peekByte(): number {
    if (this.offset >= this.bytes.length) {
      throw new Error(`Unexpected end of input at byte offset ${this.offset}.`);
    }
    return this.bytes[this.offset];
  }

  private readByte(): number {
    const byte = this.peekByte();
    this.offset += 1;
    return byte;
  }

  private expectChar(expected: string): void {
    const expectedByte = expected.charCodeAt(0);
    const actual = this.readByte();
    if (actual !== expectedByte) {
      throw new Error(
        `Expected '${expected}' at byte offset ${this.offset - 1}, got '${String.fromCharCode(actual)}'.`,
      );
    }
  }

  private readUntil(delimiter: string): string {
    const delimByte = delimiter.charCodeAt(0);
    const start = this.offset;
    while (this.offset < this.bytes.length && this.bytes[this.offset] !== delimByte) {
      this.offset += 1;
    }
    if (this.offset >= this.bytes.length) {
      throw new Error(`Expected '${delimiter}' starting from byte offset ${start}.`);
    }
    const slice = this.bytes.subarray(start, this.offset);
    this.offset += 1; // consume delimiter
    return textDecoder.decode(slice);
  }

  private readInt(delimiter: string): number {
    const start = this.offset;
    const raw = this.readUntil(delimiter);
    if (!/^-?\d+$/.test(raw)) {
      throw new Error(`Invalid integer "${raw}" at byte offset ${start}.`);
    }
    const num = Number(raw);
    if (!Number.isSafeInteger(num)) {
      // Keep large integers as strings if they exceed JS safe integer precision?
      // Still return Number for standard integers, or throw if NaN.
      if (Number.isNaN(num)) {
        throw new Error(`Invalid integer "${raw}" at byte offset ${start}.`);
      }
    }
    return num;
  }

  private readStringBody(): string {
    const start = this.offset;
    const byteLength = this.readInt(':');
    if (byteLength < 0) {
      throw new Error(`Negative string length ${byteLength} at byte offset ${start}.`);
    }
    this.expectChar('"');
    if (this.offset + byteLength > this.bytes.length) {
      throw new Error(
        `String length ${byteLength} exceeds remaining input at byte offset ${this.offset}.`,
      );
    }
    const strBytes = this.bytes.subarray(this.offset, this.offset + byteLength);
    this.offset += byteLength;
    this.expectChar('"');
    return textDecoder.decode(strBytes);
  }

  private readKey(): string | number {
    const typeChar = String.fromCharCode(this.readByte());
    if (typeChar === 'i') {
      this.expectChar(':');
      return this.readInt(';');
    }
    if (typeChar === 's') {
      this.expectChar(':');
      const str = this.readStringBody();
      this.expectChar(';');
      return str;
    }
    throw new Error(
      `Invalid array/object key type '${typeChar}' at byte offset ${this.offset - 1}.`,
    );
  }

  private readValue(preservePhpObjects = true): unknown {
    const typeOffset = this.offset;
    const typeChar = String.fromCharCode(this.readByte());

    switch (typeChar) {
      case 'N': {
        this.expectChar(';');
        this.refs.push(null);
        return null;
      }
      case 'b': {
        this.expectChar(':');
        const raw = this.readUntil(';');
        if (raw !== '0' && raw !== '1') {
          throw new Error(`Invalid boolean "${raw}" at byte offset ${typeOffset}.`);
        }
        const val = raw === '1';
        this.refs.push(val);
        return val;
      }
      case 'i': {
        this.expectChar(':');
        const val = this.readInt(';');
        this.refs.push(val);
        return val;
      }
      case 'd': {
        this.expectChar(':');
        const raw = this.readUntil(';');
        let val: number;
        if (raw === 'INF') {
          val = Infinity;
        } else if (raw === '-INF') {
          val = -Infinity;
        } else if (raw === 'NAN') {
          val = NaN;
        } else {
          val = Number(raw);
          if (raw === '' || Number.isNaN(val)) {
            throw new Error(`Invalid float "${raw}" at byte offset ${typeOffset}.`);
          }
        }
        this.refs.push(val);
        return val;
      }
      case 's': {
        this.expectChar(':');
        const val = this.readStringBody();
        this.expectChar(';');
        this.refs.push(val);
        return val;
      }
      case 'a': {
        this.expectChar(':');
        const count = this.readInt(':');
        if (count < 0) {
          throw new Error(`Negative array count ${count} at byte offset ${typeOffset}.`);
        }
        this.expectChar('{');

        // Reserve slot in refs table before reading children
        const refIndex = this.refs.length;
        const tempObj: Record<string, unknown> = {};
        this.refs.push(tempObj);

        const entries: Array<[string | number, unknown]> = [];
        let isSequentialArray = true;

        for (let i = 0; i < count; i += 1) {
          const key = this.readKey();
          const val = this.readValue(preservePhpObjects);
          if (typeof key !== 'number' || key !== i) {
            isSequentialArray = false;
          }
          entries.push([key, val]);
        }

        this.expectChar('}');

        if (isSequentialArray) {
          const arr = entries.map(([, v]) => v);
          this.refs[refIndex] = arr;
          return arr;
        }

        for (const [k, v] of entries) {
          tempObj[String(k)] = v;
        }
        return tempObj;
      }
      case 'O': {
        this.expectChar(':');
        const className = this.readStringBody();
        this.expectChar(':');
        const propCount = this.readInt(':');
        if (propCount < 0) {
          throw new Error(`Negative property count ${propCount} at byte offset ${typeOffset}.`);
        }
        this.expectChar('{');

        const obj: Record<string, unknown> = preservePhpObjects
          ? { __php_class: className }
          : {};
        this.refs.push(obj);

        for (let i = 0; i < propCount; i += 1) {
          const rawKey = this.readKey();
          const val = this.readValue(preservePhpObjects);
          const propName =
            typeof rawKey === 'string' ? normalizePhpPropertyName(rawKey) : String(rawKey);
          obj[propName] = val;
        }

        this.expectChar('}');
        return obj;
      }
      case 'C': {
        this.expectChar(':');
        const className = this.readStringBody();
        this.expectChar(':');
        const dataLength = this.readInt(':');
        if (dataLength < 0) {
          throw new Error(`Negative custom data length ${dataLength} at byte offset ${typeOffset}.`);
        }
        this.expectChar('{');
        if (this.offset + dataLength > this.bytes.length) {
          throw new Error(
            `Custom serialized data length ${dataLength} exceeds remaining input at byte offset ${this.offset}.`,
          );
        }
        const rawBytes = this.bytes.subarray(this.offset, this.offset + dataLength);
        this.offset += dataLength;
        this.expectChar('}');

        const result = {
          __php_class: className,
          __serialized: textDecoder.decode(rawBytes),
        };
        this.refs.push(result);
        return result;
      }
      case 'r':
      case 'R': {
        this.expectChar(':');
        const targetIndex = this.readInt(';');
        const refVal = this.refs[targetIndex - 1];
        this.refs.push(refVal);
        return refVal;
      }
      default:
        throw new Error(
          `Unsupported or invalid PHP serialized type '${typeChar}' at byte offset ${typeOffset}.`,
        );
    }
  }

  parseWithOptions(options?: UnserializeOptions): unknown {
    if (this.bytes.length === 0) {
      throw new Error('Input is empty.');
    }
    const preservePhpObjects = options?.preservePhpObjects ?? true;
    const value = this.readValue(preservePhpObjects);
    if (this.offset < this.bytes.length) {
      throw new Error(
        `Unexpected trailing characters at byte offset ${this.offset}.`,
      );
    }
    return value;
  }
}

const DEFAULT_MAX_DEPTH = 10;
const NESTED_PHP_PREFIX_RE = /^(?:s:\d+:"|[aOC]:\d+:)/;

function tryUnserializeNestedString(
  raw: string,
  options: UnserializeOptions = {},
): { ok: true; value: unknown } | { ok: false } {
  const trimmed = raw.trim();
  if (!NESTED_PHP_PREFIX_RE.test(trimmed)) {
    return { ok: false };
  }
  try {
    const parser = new PhpUnserializer(trimmed);
    const value = parser.parseWithOptions(options);
    return { ok: true, value };
  } catch {
    return { ok: false };
  }
}

/**
 * Recursively unserializes any string values (at root or nested inside arrays/objects)
 * that are valid PHP `serialize()` payloads, up to `maxDepth`.
 */
export function unserializeDeep(
  value: unknown,
  options: UnserializeOptions = {},
  depth = 1,
): unknown {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  if (depth >= maxDepth) {
    return value;
  }

  if (typeof value === 'string') {
    const nested = tryUnserializeNestedString(value, options);
    if (nested.ok) {
      return unserializeDeep(nested.value, options, depth + 1);
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => unserializeDeep(item, options, depth));
  }

  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = unserializeDeep(v, options, depth);
    }
    return result;
  }

  return value;
}

/**
 * Scans an already-unserialized value for nested PHP `serialize()` strings.
 */
export function detectNestedSerialized(
  value: unknown,
  options: UnserializeOptions = {},
): NestedSerializedInfo {
  const maxDepthLimit = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  let count = 0;
  let maxDepth = 1;
  const paths: string[] = [];
  const isTopLevelString =
    typeof value === 'string' && tryUnserializeNestedString(value, options).ok;

  const walk = (node: unknown, path: string, depth: number) => {
    if (depth >= maxDepthLimit) {
      return;
    }

    if (typeof node === 'string') {
      const nested = tryUnserializeNestedString(node, options);
      if (nested.ok) {
        count += 1;
        if (paths.length < 5) {
          paths.push(path || '(root)');
        }
        const nextDepth = depth + 1;
        if (nextDepth > maxDepth) {
          maxDepth = nextDepth;
        }
        walk(nested.value, path, nextDepth);
      }
      return;
    }

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        walk(node[i], `${path}[${i}]`, depth);
      }
      return;
    }

    if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        const nextPath = path ? `${path}.${k}` : k;
        walk(v, nextPath, depth);
      }
    }
  };

  walk(value, '', 1);

  return {
    isTopLevelString,
    count,
    paths,
    maxDepth,
  };
}

/**
 * Parses a PHP `serialize()` string into a JavaScript value.
 */
export function unserializePhp(
  input: string,
  options: UnserializeOptions = {},
): unknown {
  const parser = new PhpUnserializer(input);
  const value = parser.parseWithOptions(options);
  if (options.recursive) {
    return unserializeDeep(value, options, 1);
  }
  return value;
}

/**
 * Formats an already-unserialized JS value as JSON (handling Infinity/-Infinity/NaN).
 */
export function formatUnserializedJson(
  value: unknown,
  indent = 2,
): string {
  return JSON.stringify(
    value,
    (_key, val) => {
      if (typeof val === 'number' && !Number.isFinite(val)) {
        if (Number.isNaN(val)) return 'NAN';
        return val > 0 ? 'INF' : '-INF';
      }
      return val;
    },
    indent > 0 ? indent : undefined,
  );
}

/**
 * Parses a PHP `serialize()` string and formats the result as JSON.
 */
export function unserializeToJson(
  input: string,
  options: UnserializeOptions = {},
): string {
  const value = unserializePhp(input, options);
  const indent = options.indent ?? 2;
  return formatUnserializedJson(value, indent);
}

function serializePhpString(str: string): string {
  const byteLength = textEncoder.encode(str).length;
  return `s:${byteLength}:"${str}";`;
}

/**
 * Serializes a JavaScript value into a PHP `serialize()` string.
 */
export function serializePhp(
  value: unknown,
  options: SerializeOptions = {},
): string {
  const restorePhpObjects = options.restorePhpObjects ?? true;

  if (value === null || value === undefined) {
    return 'N;';
  }

  if (typeof value === 'boolean') {
    return value ? 'b:1;' : 'b:0;';
  }

  if (typeof value === 'number') {
    if (Number.isNaN(value)) {
      return 'd:NAN;';
    }
    if (!Number.isFinite(value)) {
      return value > 0 ? 'd:INF;' : 'd:-INF;';
    }
    if (Number.isInteger(value)) {
      return `i:${value};`;
    }
    return `d:${value};`;
  }

  if (typeof value === 'string') {
    return serializePhpString(value);
  }

  if (Array.isArray(value)) {
    const items = value
      .map((item, index) => `i:${index};${serializePhp(item, options)}`)
      .join('');
    return `a:${value.length}:{${items}}`;
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;

    if (
      restorePhpObjects &&
      typeof record.__php_class === 'string' &&
      record.__php_class.length > 0
    ) {
      const className = record.__php_class;
      const entries = Object.entries(record).filter(([k]) => k !== '__php_class');
      const body = entries
        .map(([k, v]) => `${serializePhpString(k)}${serializePhp(v, options)}`)
        .join('');
      const classByteLen = textEncoder.encode(className).length;
      return `O:${classByteLen}:"${className}":${entries.length}:{${body}}`;
    }

    const entries = Object.entries(record);
    const body = entries
      .map(([k, v]) => `${serializePhpString(k)}${serializePhp(v, options)}`)
      .join('');
    return `a:${entries.length}:{${body}}`;
  }

  throw new Error(`Unsupported value type "${typeof value}" for PHP serialization.`);
}

/**
 * Parses a JSON string and converts it to a PHP `serialize()` string.
 */
export function serializeFromJson(
  jsonInput: string,
  options: SerializeOptions = {},
): string {
  const trimmed = jsonInput.trim();
  if (!trimmed) {
    throw new Error('JSON input is empty.');
  }
  const parsed: unknown = JSON.parse(trimmed);
  return serializePhp(parsed, options);
}

/**
 * Heuristically detects whether a string looks like PHP serialized data or JSON.
 */
export function detectInputFormat(input: string): InputFormat {
  const trimmed = input.trim();
  if (!trimmed) return 'unknown';
  if (/^(N;|[bid]:[^;]+;|s:\d+:"|[aOC]:\d+:)/.test(trimmed)) {
    return 'php';
  }
  if (
    trimmed.startsWith('{') ||
    trimmed.startsWith('[') ||
    trimmed.startsWith('"') ||
    trimmed === 'true' ||
    trimmed === 'false' ||
    trimmed === 'null' ||
    /^-?\d+(\.\d+)?$/.test(trimmed)
  ) {
    return 'json';
  }
  return 'unknown';
}
