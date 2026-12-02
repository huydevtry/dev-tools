import { describe, expect, it } from 'vitest';
import { applyStructuredTransform, evaluateJmesPath } from '../jsonTransform';

const sample = {
  books: [
    { id: 1, title: 'Zebra', price: 30, inStock: true },
    { id: 2, title: 'Alpha', price: 15, inStock: false },
    { id: 3, title: 'Middle', price: 25, inStock: true },
  ],
};

describe('jsonTransform', () => {
  it('evaluates JMESPath expressions', () => {
    const res = evaluateJmesPath(sample, 'books[?inStock].title');
    expect(res.ok).toBe(true);
    expect(res.result).toEqual(['Zebra', 'Middle']);
  });

  it('returns error on invalid JMESPath expression', () => {
    const res = evaluateJmesPath(sample, 'books[?invalid');
    expect(res.ok).toBe(false);
  });

  it('applies structured filter, sort, and pick', () => {
    const res = applyStructuredTransform(sample, {
      targetPath: 'books',
      filterField: 'inStock',
      filterOp: 'equals',
      filterValue: 'true',
      sortField: 'price',
      sortOrder: 'asc',
      pickFields: 'title, price',
    });
    expect(res.ok).toBe(true);
    expect(res.result).toEqual([
      { title: 'Middle', price: 25 },
      { title: 'Zebra', price: 30 },
    ]);
  });
});
