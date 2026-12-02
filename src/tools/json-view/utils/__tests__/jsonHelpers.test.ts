import { describe, expect, it } from 'vitest';
import {
  addNodeAtPath,
  convertValueType,
  deleteAtPath,
  duplicateAtPath,
  escapeJsonString,
  extractJsonValue,
  formatJson,
  formatPathToJsonPath,
  minifyJson,
  moveNodeAtPath,
  parseJsonSafe,
  parsePrimitiveInput,
  renameKeyAtPath,
  sortJsonKeys,
  sortNodeAtPath,
  unescapeJsonString,
  updateValueAtPath,
} from '../jsonHelpers';

describe('jsonHelpers', () => {
  it('parses valid JSON and reports line/col on invalid JSON', () => {
    const valid = parseJsonSafe('{"a": 1}');
    expect(valid.ok).toBe(true);
    expect(valid.data).toEqual({ a: 1 });

    const invalid = parseJsonSafe('{\n  "a": \n}');
    expect(invalid.ok).toBe(false);
    expect(invalid.empty).toBeUndefined();
    expect(invalid.error).toBeTruthy();

    const empty = parseJsonSafe('   \n  ');
    expect(empty.ok).toBe(false);
    expect(empty.empty).toBe(true);
    expect(empty.error).toBeUndefined();
  });

  it('formats and minifies JSON', () => {
    const formatted = formatJson('{"a":1,"b":[2,3]}', 2);
    expect(formatted).toBe('{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}');
    expect(minifyJson(formatted)).toBe('{"a":1,"b":[2,3]}');
  });

  it('sorts keys recursively', () => {
    const input = { z: 1, a: { d: 4, b: 2 } };
    expect(Object.keys(sortJsonKeys(input, 'asc') as Record<string, unknown>)).toEqual(['a', 'z']);
    const nested = (sortJsonKeys(input, 'asc') as Record<string, Record<string, number>>).a;
    expect(Object.keys(nested)).toEqual(['b', 'd']);
  });

  it('escapes and unescapes JSON strings', () => {
    const raw = '{"hello":"world"}';
    const escaped = escapeJsonString(raw);
    expect(escaped).toBe('"{\\"hello\\":\\"world\\"}"');
    expect(unescapeJsonString(escaped)).toBe(raw);
  });

  it('updates, renames, adds, and deletes nodes immutably', () => {
    const root = { user: { name: 'Alice', roles: ['viewer'] } };
    const updated = updateValueAtPath(root, ['user', 'name'], 'Bob');
    expect((updated as typeof root).user.name).toBe('Bob');
    expect(root.user.name).toBe('Alice');

    const renamed = renameKeyAtPath(updated, ['user', 'name'], 'fullName');
    expect((renamed as { user: Record<string, unknown> }).user.fullName).toBe('Bob');
    expect((renamed as { user: Record<string, unknown> }).user.name).toBeUndefined();

    const added = addNodeAtPath(renamed, ['user', 'roles'], '', 'admin');
    expect((added as { user: { roles: string[] } }).user.roles).toEqual(['viewer', 'admin']);

    const deleted = deleteAtPath(added, ['user', 'roles', 0]);
    expect((deleted as { user: { roles: string[] } }).user.roles).toEqual(['admin']);
  });

  it('formats JSONPath and parses primitive inputs', () => {
    expect(formatPathToJsonPath(['store', 'books', 0, 'my-key'])).toBe("$.store.books[0]['my-key']");
    expect(parsePrimitiveInput('42')).toBe(42);
    expect(parsePrimitiveInput('true')).toBe(true);
    expect(parsePrimitiveInput('null')).toBeNull();
    expect(parsePrimitiveInput('hello')).toBe('hello');
  });

  it('duplicates, moves, sorts, and converts node types', () => {
    const obj = { a: 1, b: 2 };
    const dupObj = duplicateAtPath(obj, ['a']) as Record<string, unknown>;
    expect(dupObj).toEqual({ a: 1, a_copy: 1, b: 2 });

    const arr = ['first', 'second', 'third'];
    expect(duplicateAtPath(arr, [0])).toEqual(['first', 'first', 'second', 'third']);
    expect(moveNodeAtPath(arr, [2], 'up')).toEqual(['first', 'third', 'second']);
    expect(moveNodeAtPath(arr, [0], 'down')).toEqual(['second', 'first', 'third']);
    expect(sortNodeAtPath(['c', 'a', 'b'], [], 'asc')).toEqual(['a', 'b', 'c']);

    expect(convertValueType('42', 'number')).toBe(42);
    expect(convertValueType(123, 'string')).toBe('123');
    expect(convertValueType('false', 'boolean')).toBe(false);
    expect(convertValueType('hello', 'null')).toBeNull();
    expect(convertValueType('x', 'array')).toEqual(['x']);
    expect(convertValueType('x', 'object')).toEqual({ value: 'x' });
  });

  it('extracts stringified JSON objects/arrays into parsed JSON', () => {
    expect(extractJsonValue('{"a":1,"b":[2,3]}')).toEqual({ a: 1, b: [2, 3] });
    expect(extractJsonValue('[1, 2, 3]')).toEqual([1, 2, 3]);
    expect(extractJsonValue('"{\\"nested\\":true}"')).toEqual({ nested: true });
    expect(extractJsonValue('plain text')).toBe('plain text');
    expect(extractJsonValue({ already: 'object' })).toEqual({ already: 'object' });
  });
});
