import { describe, expect, it } from 'vitest';
import { diffJson } from '../jsonDiff';

describe('jsonDiff', () => {
  it('returns zero diffs for identical JSON', () => {
    const a = { ok: true, items: [1, 2, { name: 'a' }] };
    const b = { ok: true, items: [1, 2, { name: 'a' }] };
    const res = diffJson(a, b);
    expect(res.summary.total).toBe(0);
    expect(res.entries).toEqual([]);
  });

  it('detects added, removed, and modified object properties', () => {
    const left = { id: 1, name: 'Old', removedKey: true, nested: { a: 1 } };
    const right = { id: 1, name: 'New', addedKey: 'yes', nested: { a: 2 } };
    const res = diffJson(left, right);

    expect(res.summary).toEqual({ added: 1, removed: 1, modified: 2, total: 4 });
    expect(res.leftMap['$.name']).toBe('modified');
    expect(res.rightMap['$.name']).toBe('modified');
    expect(res.leftMap['$.removedKey']).toBe('removed');
    expect(res.rightMap['$.addedKey']).toBe('added');
    expect(res.leftMap['$.nested']).toBe('ancestor');
    expect(res.leftMap['$.nested.a']).toBe('modified');
  });

  it('detects array additions, removals, and element modifications', () => {
    const left = [1, 2, 3];
    const right = [1, 99];
    const res = diffJson(left, right);

    expect(res.summary).toEqual({ added: 0, removed: 1, modified: 1, total: 2 });
    expect(res.leftMap['$[1]']).toBe('modified');
    expect(res.leftMap['$[2]']).toBe('removed');
  });

  it('detects type mismatches', () => {
    const res = diffJson({ val: '123' }, { val: 123 });
    expect(res.summary).toEqual({ added: 0, removed: 0, modified: 1, total: 1 });
    expect(res.leftMap['$.val']).toBe('modified');
  });
});
