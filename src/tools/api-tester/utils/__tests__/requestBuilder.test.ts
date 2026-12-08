import { describe, expect, it } from 'vitest';
import type { AuthConfig, KeyValueRow } from '../../types';
import {
  applyQueryParamsToUrl,
  createKeyValueRow,
  normalizeUrl,
  parseQueryParamsFromUrl,
} from '../urlParams';
import {
  buildCurlCommand,
  buildRequestBody,
  buildRequestHeaders,
  formatBytes,
  tryFormatJson,
} from '../requestBuilder';

const NO_AUTH: AuthConfig = {
  type: 'none',
  bearerToken: '',
  basicUsername: '',
  basicPassword: '',
  apiKeyName: 'X-API-Key',
  apiKeyValue: '',
};

describe('urlParams', () => {
  it('normalizes URLs without protocol to https://', () => {
    expect(normalizeUrl('api.example.com/users')).toBe('https://api.example.com/users');
    expect(normalizeUrl('http://localhost:3000/test')).toBe('http://localhost:3000/test');
    expect(normalizeUrl('   ')).toBe('');
  });

  it('parses and rebuilds query parameters preserving hash', () => {
    const parsed = parseQueryParamsFromUrl('https://example.com/search?q=hello&page=2#top');
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ key: 'q', value: 'hello', enabled: true });
    expect(parsed[1]).toMatchObject({ key: 'page', value: '2', enabled: true });

    const updated: KeyValueRow[] = [
      parsed[0],
      { ...parsed[1], enabled: false },
      createKeyValueRow('sort', 'asc', true),
    ];

    expect(applyQueryParamsToUrl('https://example.com/search?q=hello&page=2#top', updated)).toBe(
      'https://example.com/search?q=hello&sort=asc#top',
    );
  });
});

describe('requestBuilder', () => {
  it('merges custom headers, auth, and default Content-Type', () => {
    const headers = buildRequestHeaders(
      [createKeyValueRow('X-Trace', '123', true), createKeyValueRow('X-Off', 'no', false)],
      { ...NO_AUTH, type: 'bearer', bearerToken: 'secret-tok' },
      'json',
      'POST',
    );

    expect(headers).toEqual({
      'X-Trace': '123',
      Authorization: 'Bearer secret-tok',
      'Content-Type': 'application/json',
    });
  });

  it('does not override user-defined Authorization or Content-Type headers', () => {
    const headers = buildRequestHeaders(
      [
        createKeyValueRow('authorization', 'Custom abc', true),
        createKeyValueRow('content-type', 'application/merge-patch+json', true),
      ],
      { ...NO_AUTH, type: 'bearer', bearerToken: 'ignored' },
      'json',
      'PATCH',
    );

    expect(headers).toEqual({
      authorization: 'Custom abc',
      'content-type': 'application/merge-patch+json',
    });
  });

  it('encodes form body and omits body for GET/HEAD', () => {
    const formRows = [
      createKeyValueRow('user', 'huy', true),
      createKeyValueRow('skip', '1', false),
      createKeyValueRow('role', 'admin', true),
    ];

    expect(buildRequestBody('POST', 'form', '', formRows)).toBe('user=huy&role=admin');
    expect(buildRequestBody('GET', 'json', '{"a":1}', [])).toBeUndefined();
    expect(buildRequestBody('HEAD', 'text', 'hello', [])).toBeUndefined();
  });

  it('formats valid JSON and leaves invalid text untouched', () => {
    expect(tryFormatJson('{"ok":true,"n":1}')).toEqual({
      formatted: '{\n  "ok": true,\n  "n": 1\n}',
      isJson: true,
    });
    expect(tryFormatJson('<html>hi</html>')).toEqual({
      formatted: '<html>hi</html>',
      isJson: false,
    });
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.00 KB');
  });

  it('builds a valid curl command with method, headers, and escaped body', () => {
    const cmd = buildCurlCommand({
      method: 'POST',
      url: 'api.example.com/items?ok=1',
      headerRows: [createKeyValueRow('X-Custom', "a'b", true)],
      auth: { ...NO_AUTH, type: 'bearer', bearerToken: 'tok123' },
      bodyMode: 'json',
      bodyText: '{"msg":"it\'s ok"}',
      formRows: [],
    });

    expect(cmd).toContain("curl -X POST 'https://api.example.com/items?ok=1'");
    expect(cmd).toContain("-H 'X-Custom: a'\\''b'");
    expect(cmd).toContain("-H 'Authorization: Bearer tok123'");
    expect(cmd).toContain("-H 'Content-Type: application/json'");
    expect(cmd).toContain("-d '{\"msg\":\"it'\\''s ok\"}'");
  });
});
