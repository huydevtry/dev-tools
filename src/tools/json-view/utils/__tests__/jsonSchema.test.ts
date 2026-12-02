import { describe, expect, it } from 'vitest';
import { SAMPLE_JSON } from '../jsonHelpers';
import { SAMPLE_JSON_SCHEMA, validateJsonWithSchema } from '../jsonSchema';

describe('jsonSchema', () => {
  it('validates valid JSON against schema', () => {
    const res = validateJsonWithSchema(SAMPLE_JSON, JSON.stringify(SAMPLE_JSON_SCHEMA));
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('reports path errors for invalid data', () => {
    const invalid = { app: 123, store: { name: 'Shop', books: [{ id: 'bad', title: 'X', price: -5 }] } };
    const res = validateJsonWithSchema(invalid, JSON.stringify(SAMPLE_JSON_SCHEMA));
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('reports schemaError for invalid schema JSON', () => {
    const res = validateJsonWithSchema({}, '{bad');
    expect(res.ok).toBe(false);
    expect(res.schemaError).toBeDefined();
  });
});
