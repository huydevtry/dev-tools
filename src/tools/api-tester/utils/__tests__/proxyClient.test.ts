import { describe, expect, it, vi } from 'vitest';
import { executeProxyRequest, type ProxyRequestPayload } from '../proxyClient';

const SAMPLE_PAYLOAD: ProxyRequestPayload = {
  url: 'https://api.example.com/data',
  method: 'GET',
  headers: { Accept: 'application/json' },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('executeProxyRequest', () => {
  it('uses self-hosted proxy when configured in auto mode and succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        status: 200,
        statusText: 'OK',
        headers: [['content-type', 'application/json']],
        body: '{"ok":true}',
        sizeBytes: 11,
        elapsedMs: 42,
        finalUrl: SAMPLE_PAYLOAD.url,
      }),
    );

    const result = await executeProxyRequest(SAMPLE_PAYLOAD, {
      mode: 'auto',
      selfHostedUrl: 'https://proxy.example.com/api/proxy',
      selfHostedSecret: 'sec-123',
      fetchImpl: fetchMock,
    });

    expect(result.via).toBe('self-hosted');
    expect(result.response.via).toBe('self-hosted');
    expect(result.response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://proxy.example.com/api/proxy',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-Proxy-Secret': 'sec-123',
        }),
      }),
    );
  });

  it('falls back to Cloudflare Worker when self-hosted proxy throws network error', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        jsonResponse({
          status: 200,
          statusText: 'OK',
          headers: [],
          body: '{"fallback":true}',
          sizeBytes: 17,
          elapsedMs: 85,
          finalUrl: SAMPLE_PAYLOAD.url,
        }),
      );

    const result = await executeProxyRequest(SAMPLE_PAYLOAD, {
      mode: 'auto',
      selfHostedUrl: 'https://proxy.example.com/api/proxy',
      fetchImpl: fetchMock,
    });

    expect(result.via).toBe('worker-fallback');
    expect(result.response.via).toBe('worker-fallback');
    expect(result.response.body).toBe('{"fallback":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/proxy');
  });

  it('falls back to Cloudflare Worker when Cloudflare Tunnel returns 530 HTML', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>Error 1033 Argo Tunnel error</html>', { status: 530 }))
      .mockResolvedValueOnce(
        jsonResponse({
          status: 200,
          statusText: 'OK',
          headers: [],
          body: 'ok',
          sizeBytes: 2,
          elapsedMs: 50,
          finalUrl: SAMPLE_PAYLOAD.url,
        }),
      );

    const result = await executeProxyRequest(SAMPLE_PAYLOAD, {
      mode: 'auto',
      selfHostedUrl: 'https://proxy.example.com/api/proxy',
      fetchImpl: fetchMock,
    });

    expect(result.via).toBe('worker-fallback');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does NOT fall back when self-hosted proxy returns a structured JSON error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'Invalid target URL.' }, 400));

    await expect(
      executeProxyRequest(SAMPLE_PAYLOAD, {
        mode: 'auto',
        selfHostedUrl: 'https://proxy.example.com/api/proxy',
        fetchImpl: fetchMock,
      }),
    ).rejects.toThrow('Invalid target URL.');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does NOT fall back when request is aborted by the user', async () => {
    const controller = new AbortController();
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';

    const fetchMock = vi.fn().mockImplementationOnce(() => {
      controller.abort();
      return Promise.reject(abortErr);
    });

    await expect(
      executeProxyRequest(SAMPLE_PAYLOAD, {
        mode: 'auto',
        signal: controller.signal,
        selfHostedUrl: 'https://proxy.example.com/api/proxy',
        fetchImpl: fetchMock,
      }),
    ).rejects.toThrow('Aborted');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('uses worker directly when mode is worker or selfHostedUrl is empty', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        status: 200,
        statusText: 'OK',
        headers: [],
        body: 'worker-ok',
        sizeBytes: 9,
        elapsedMs: 12,
        finalUrl: SAMPLE_PAYLOAD.url,
      }),
    );

    const res = await executeProxyRequest(SAMPLE_PAYLOAD, {
      mode: 'worker',
      selfHostedUrl: 'https://proxy.example.com/api/proxy',
      fetchImpl: fetchMock,
    });

    expect(res.via).toBe('worker');
    expect(fetchMock).toHaveBeenCalledWith('/api/proxy', expect.anything());
  });

  it('does not bind `this` to internal options when invoking fetch', async () => {
    const contextCheckedFetch = vi.fn(function (this: unknown) {
      if (this !== undefined && this !== globalThis) {
        throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
      }
      return Promise.resolve(
        jsonResponse({
          status: 200,
          statusText: 'OK',
          headers: [],
          body: 'ok',
          sizeBytes: 2,
          elapsedMs: 5,
          finalUrl: SAMPLE_PAYLOAD.url,
        }),
      );
    }) as unknown as typeof fetch;

    const res = await executeProxyRequest(SAMPLE_PAYLOAD, {
      mode: 'worker',
      fetchImpl: contextCheckedFetch,
    });

    expect(res.via).toBe('worker');
    expect(res.response.status).toBe(200);
  });
});
