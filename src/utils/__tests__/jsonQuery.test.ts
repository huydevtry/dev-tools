import { describe, expect, it } from 'vitest';
import { SAMPLE_JSON } from '../jsonHelpers';
import { evaluateJsonPath, filterJsonTree } from '../jsonQuery';

describe('jsonQuery', () => {
  it('evaluates JSONPath expressions', () => {
    const res = evaluateJsonPath(SAMPLE_JSON, '$.store.books[*].title');
    expect(res.ok).toBe(true);
    expect(res.values).toEqual([
      'Designing Data-Intensive Applications',
      'Clean Architecture',
      'The Pragmatic Programmer',
    ]);
  });

  it('evaluates JSONPath filter predicates', () => {
    const res = evaluateJsonPath(SAMPLE_JSON, '$.store.books[?(@.price < 30)].title');
    expect(res.ok).toBe(true);
    expect(res.values).toEqual(['Clean Architecture']);
  });

  it('filters tree by search term while preserving parent hierarchy', () => {
    const res = filterJsonTree(SAMPLE_JSON, 'Kleppmann', 'all');
    expect(res.matched).toBe(true);
    const filtered = res.data as typeof SAMPLE_JSON;
    expect(filtered.store.books).toHaveLength(1);
    expect(filtered.store.books[0].author).toBe('Martin Kleppmann');
  });

  it('filters tree by value type', () => {
    const res = filterJsonTree({ a: 'text', b: 123, c: true }, '', 'number');
    expect(res.matched).toBe(true);
    expect(res.data).toEqual({ b: 123 });
  });
});
