import Ajv from 'ajv';

export interface SchemaValidationError {
  path: string;
  message: string;
}

export interface SchemaValidationResult {
  ok: boolean;
  errors: SchemaValidationError[];
  schemaError?: string;
}

const ajv = new Ajv({ allErrors: true, strict: false });

export const SAMPLE_JSON_SCHEMA = {
  type: 'object',
  required: ['app', 'store'],
  properties: {
    app: { type: 'string' },
    version: { type: 'string' },
    store: {
      type: 'object',
      required: ['name', 'books'],
      properties: {
        name: { type: 'string' },
        open: { type: 'boolean' },
        books: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'title', 'price'],
            properties: {
              id: { type: 'number' },
              title: { type: 'string' },
              price: { type: 'number', minimum: 0 },
              inStock: { type: 'boolean' },
            },
          },
        },
      },
    },
  },
};

export function validateJsonWithSchema(
  data: unknown,
  schemaText: string,
): SchemaValidationResult {
  let schema: unknown;
  try {
    schema = JSON.parse(schemaText);
  } catch (err) {
    return {
      ok: false,
      errors: [],
      schemaError: err instanceof Error ? `Invalid Schema JSON: ${err.message}` : 'Invalid Schema JSON',
    };
  }

  if (schema === null || typeof schema !== 'object' || Array.isArray(schema)) {
    return {
      ok: false,
      errors: [],
      schemaError: 'JSON Schema must be a JSON object.',
    };
  }

  try {
    const validate = ajv.compile(schema as Record<string, unknown>);
    const valid = validate(data);
    if (valid) {
      return { ok: true, errors: [] };
    }
    const errors: SchemaValidationError[] = (validate.errors ?? []).map((e) => ({
      path: e.instancePath ? `$${e.instancePath.replace(/\//g, '.')}` : '$',
      message: `${e.message ?? 'Validation error'}${e.params ? ` (${JSON.stringify(e.params)})` : ''}`,
    }));
    return { ok: false, errors };
  } catch (err) {
    return {
      ok: false,
      errors: [],
      schemaError: err instanceof Error ? err.message : 'Failed to compile JSON Schema.',
    };
  }
}
