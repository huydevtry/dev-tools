import { describe, expect, it, vi } from 'vitest';
import {
  handleProxyRequest,
  MAX_PROXY_REQUEST_BYTES,
  MAX_PROXY_RESPONSE_BYTES,
  validateTargetUrl,
  type ProxyResponsePayload,
} from '../proxy';
import { handleRequest, type Env } from '../index';

describe('validateTargetUrl (SSRF protection)', () => {
  it('allows public http and https URLs', () => {
    expect(validateTargetUrl('https://jsonplaceholder.typicode.com/todos/1').url?.hostname).toBe(
      'jsonplaceholder.typicode.com',
    );
    expect(validateTargetUrl('http://example.com:8080/test').url?.port).toBe('8080');
  });

  it('rejects non-http protocols', () => {
    expect(validateTargetUrl('ftp://example.com/file').error).toBeTruthy();
    expect(validateTargetUrl('file:///etc/passwd').error).toBeTruthy();
  });

  it('blocks localhost, internal hostnames, and private/metadata IPs', () => {
    const blocked = [
      'http://localhost:3000/api',
      'http://127.0.0.1:8080',
      'http://10.0.0.5/secret',
      'http://172.16.0.10/',
      'http://192.168.1.1/',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]:8080/',
      'http://service.internal/health',
      'http://printer.local/',
    ];

    for (const url of blocked) {
      expect(validateTargetUrl(url).error, `Expected ${url} to be blocked`).toBeTruthy();
    }
  });
});

describe('handleProxyRequest', () => {
  it('forwards POST request, strips hop-by-hop/cf headers, and returns response', async () => {
    const mockFetch = vi.fn<typeof fetch>(async (_input, init) => {
      const sentHeaders = new Headers(init?.headers);
      expect(sentHeaders.get('host')).toBeNull();
      expect(sentHeaders.get('cf-connecting-ip')).toBeNull();
      expect(sentHeaders.get('x-forwarded-for')).toBeNull();
      expect(sentHeaders.get('x-custom')).toBe('hello');
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe('{"name":"alice"}');

      return new Response('{"id":101}', {
        status: 201,
        statusText: 'Created',
        headers: {
          'Content-Type': 'application/json',
          'X-RateLimit': '99',
        },
      });
    });

    const req = new Request('https://dev.ndh.id.vn/api/proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://api.example.com/users',
        method: 'POST',
        headers: {
          Host: 'evil.example',
          'CF-Connecting-IP': '1.2.3.4',
          'X-Forwarded-For': '1.2.3.4',
          'X-Custom': 'hello',
          'Content-Type': 'application/json',
        },
        body: '{"name":"alice"}',
      }),
    });

    const res = await handleProxyRequest(req, mockFetch);
    expect(res.status).toBe(200);

    const data = (await res.json()) as ProxyResponsePayload;
    expect(data.status).toBe(201);
    expect(data.statusText).toBe('Created');
    expect(data.body).toBe('{"id":101}');
    expect(data.sizeBytes).toBe(10);
    expect(data.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(data.headers).toContainEqual(['content-type', 'application/json']);
    expect(data.headers).toContainEqual(['x-ratelimit', '99']);
  });

  it('returns 400 for invalid JSON, unsupported method, or blocked URL', async () => {
    const badJson = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', { method: 'POST', body: '{bad' }),
    );
    expect(badJson.status).toBe(400);

    const badMethod = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://example.com', method: 'TRACE' }),
      }),
    );
    expect(badMethod.status).toBe(400);

    const blockedUrl = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'http://127.0.0.1:8787', method: 'GET' }),
      }),
    );
    expect(blockedUrl.status).toBe(400);
  });

  it('returns 413 when proxy request payload exceeds 1 MB', async () => {
    const huge = 'a'.repeat(MAX_PROXY_REQUEST_BYTES + 10);
    const res = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://example.com', method: 'POST', body: huge }),
      }),
    );
    expect(res.status).toBe(413);
  });

  it('returns 502 when upstream response exceeds 2 MB', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () => {
      return new Response('x'.repeat(MAX_PROXY_RESPONSE_BYTES + 100), { status: 200 });
    });

    const res = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://example.com/big', method: 'GET' }),
      }),
      mockFetch,
    );
    expect(res.status).toBe(502);
  });

  it('returns 504 on AbortError timeout and 502 on network error', async () => {
    const timeoutFetch = vi.fn<typeof fetch>(async () => {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    });

    const timeoutRes = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://example.com/slow', method: 'GET', timeoutMs: 1000 }),
      }),
      timeoutFetch,
    );
    expect(timeoutRes.status).toBe(504);

    const errorFetch = vi.fn<typeof fetch>(async () => {
      throw new Error('DNS lookup failed');
    });

    const errorRes = await handleProxyRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://nonexistent.example', method: 'GET' }),
      }),
      errorFetch,
    );
    expect(errorRes.status).toBe(502);
  });

  it('routes /api/proxy through worker handleRequest', async () => {
    const env = {
      SHARED_JSON: {} as KVNamespace,
      ASSETS: { fetch: async () => new Response('SPA') } as unknown as Fetcher,
    } satisfies Env;

    const res = await handleRequest(
      new Request('https://dev.ndh.id.vn/api/proxy', {
        method: 'POST',
        body: JSON.stringify({ url: 'http://localhost:3000', method: 'GET' }),
      }),
      env,
    );
    expect(res.status).toBe(400);
  });
});
