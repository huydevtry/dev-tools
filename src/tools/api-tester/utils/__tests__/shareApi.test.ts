import { describe, expect, it } from 'vitest';
import {
  deriveRequestTitle,
  extractApiShareIdFromPath,
  parseSharedRequest,
  serializeSharedRequest,
  type ShareableApiRequest,
} from '../shareApi';

const SAMPLE_REQUEST: ShareableApiRequest = {
  method: 'POST',
  url: 'https://api.example.com/v1/users?active=true',
  paramsRows: [{ id: 'p1', key: 'active', value: 'true', enabled: true }],
  headerRows: [{ id: 'h1', key: 'Content-Type', value: 'application/json', enabled: true }],
  bodyMode: 'json',
  bodyText: '{"name":"Alice"}',
  formRows: [],
  auth: {
    type: 'bearer',
    bearerToken: 'secret-token-123',
    basicUsername: '',
    basicPassword: '',
    apiKeyName: 'X-API-Key',
    apiKeyValue: '',
  },
};

describe('shareApi (api-tester)', () => {
  it('extracts valid share IDs from /r/:id paths', () => {
    expect(extractApiShareIdFromPath('/r/aB3x9Kp')).toBe('aB3x9Kp');
    expect(extractApiShareIdFromPath('/r/Req12345/')).toBe('Req12345');
    expect(extractApiShareIdFromPath('/r/')).toBeNull();
    expect(extractApiShareIdFromPath('/r/abc')).toBeNull();
    expect(extractApiShareIdFromPath('/s/aB3x9Kp')).toBeNull();
  });

  it('derives a concise title from method and URL', () => {
    expect(deriveRequestTitle('GET', 'https://api.example.com/v1/users')).toBe(
      'GET api.example.com/v1/users',
    );
    expect(deriveRequestTitle('POST', 'https://api.example.com/')).toBe('POST api.example.com');
    expect(deriveRequestTitle('GET', '   ')).toBe('Shared Request');
  });

  it('excludes auth credentials by default when serializing', () => {
    const serialized = serializeSharedRequest(SAMPLE_REQUEST, false);
    const parsed = parseSharedRequest(serialized);

    expect(parsed.method).toBe('POST');
    expect(parsed.url).toBe(SAMPLE_REQUEST.url);
    expect(parsed.paramsRows).toHaveLength(1);
    expect(parsed.headerRows).toHaveLength(1);
    expect(parsed.bodyMode).toBe('json');
    expect(parsed.bodyText).toBe('{"name":"Alice"}');
    expect(parsed.auth).toBeUndefined();
  });

  it('includes auth credentials when explicitly opted in', () => {
    const serialized = serializeSharedRequest(SAMPLE_REQUEST, true);
    const parsed = parseSharedRequest(serialized);

    expect(parsed.auth?.type).toBe('bearer');
    expect(parsed.auth?.bearerToken).toBe('secret-token-123');
  });

  it('throws clear errors for malformed or incomplete payloads', () => {
    expect(() => parseSharedRequest('not-json')).toThrow('Invalid shared request payload.');
    expect(() => parseSharedRequest(JSON.stringify({ method: 'GET', url: '' }))).toThrow(
      'Shared request is missing a target URL.',
    );
  });
});
