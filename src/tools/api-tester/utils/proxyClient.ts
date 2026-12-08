import type { ApiResponseState, ProxyMode, ProxySource } from '../types';

export interface ProxyRequestPayload {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export interface ExecuteProxyOptions {
  mode: ProxyMode;
  signal?: AbortSignal;
  selfHostedUrl?: string;
  selfHostedSecret?: string;
  workerUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ExecuteProxyResult {
  response: ApiResponseState;
  via: ProxySource;
}

interface RawProxyJson {
  error?: string;
  status?: number;
  statusText?: string;
  headers?: Array<[string, string]>;
  body?: string;
  sizeBytes?: number;
  elapsedMs?: number;
  finalUrl?: string;
}

const TUNNEL_UNAVAILABLE_STATUSES = new Set([502, 503, 521, 522, 523, 524, 530]);

export function getConfiguredSelfHostedProxyUrl(): string {
  const raw = import.meta.env?.VITE_PROXY_URL as string | undefined;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function getConfiguredSelfHostedProxySecret(): string {
  const raw = import.meta.env?.VITE_PROXY_SECRET as string | undefined;
  return typeof raw === 'string' ? raw.trim() : '';
}

async function callSingleProxy(
  endpoint: string,
  payload: ProxyRequestPayload,
  options: {
    secret?: string;
    signal?: AbortSignal;
    fetchImpl: typeof fetch;
    endpointLabel: string;
  },
): Promise<{ response: ApiResponseState; unreachable: boolean; errorMessage?: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.secret) {
    headers['X-Proxy-Secret'] = options.secret;
  }

  const fetchFn = options.fetchImpl;
  let res: Response;
  try {
    res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: options.signal,
    });
  } catch (err) {
    if (options.signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : 'Network error';
    return {
      response: {
        status: 0,
        statusText: '',
        headers: [],
        body: '',
        sizeBytes: 0,
        elapsedMs: 0,
        finalUrl: payload.url,
      },
      unreachable: true,
      errorMessage: `${options.endpointLabel} is unreachable (${msg}).`,
    };
  }

  const rawText = await res.text();
  let parsed: RawProxyJson | undefined;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as RawProxyJson;
    } catch {
      // Non-JSON response (e.g., Cloudflare Tunnel 502/530 HTML page when home server is down)
      const isTunnelDown = TUNNEL_UNAVAILABLE_STATUSES.has(res.status);
      return {
        response: {
          status: 0,
          statusText: '',
          headers: [],
          body: '',
          sizeBytes: 0,
          elapsedMs: 0,
          finalUrl: payload.url,
        },
        unreachable: isTunnelDown,
        errorMessage: `Proxy endpoint ${options.endpointLabel} returned invalid JSON (HTTP ${res.status}).`,
      };
    }
  }

  if (!res.ok || !parsed || typeof parsed.status !== 'number') {
    const hasStructuredError = typeof parsed?.error === 'string' && parsed.error.length > 0;
    const isTunnelDown = !hasStructuredError && TUNNEL_UNAVAILABLE_STATUSES.has(res.status);
    return {
      response: {
        status: 0,
        statusText: '',
        headers: [],
        body: '',
        sizeBytes: 0,
        elapsedMs: 0,
        finalUrl: payload.url,
      },
      unreachable: isTunnelDown,
      errorMessage:
        parsed?.error ||
        `Proxy endpoint ${options.endpointLabel} failed (HTTP ${res.status}). Make sure the dev server or Worker is running.`,
    };
  }

  return {
    unreachable: false,
    response: {
      status: parsed.status,
      statusText: parsed.statusText ?? '',
      headers: parsed.headers ?? [],
      body: parsed.body ?? '',
      sizeBytes: parsed.sizeBytes ?? 0,
      elapsedMs: parsed.elapsedMs ?? 0,
      finalUrl: parsed.finalUrl ?? payload.url,
    },
  };
}

/**
 * Sends a proxied HTTP request. When `selfHostedUrl` is configured and `mode` is `'auto'`,
 * it attempts the self-hosted Go proxy first and automatically falls back to `/api/proxy`
 * if the home server / Cloudflare Tunnel is unreachable.
 */
export async function executeProxyRequest(
  payload: ProxyRequestPayload,
  options: ExecuteProxyOptions,
): Promise<ExecuteProxyResult> {
  const selfHostedUrl = (options.selfHostedUrl ?? getConfiguredSelfHostedProxyUrl()).trim();
  const selfHostedSecret = (options.selfHostedSecret ?? getConfiguredSelfHostedProxySecret()).trim();
  const workerUrl = options.workerUrl ?? '/api/proxy';
  const fetchImpl = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  if (options.mode === 'worker' || !selfHostedUrl) {
    const workerRes = await callSingleProxy(workerUrl, payload, {
      signal: options.signal,
      fetchImpl,
      endpointLabel: workerUrl,
    });
    if (workerRes.errorMessage) {
      throw new Error(workerRes.errorMessage);
    }
    return { response: { ...workerRes.response, via: 'worker' }, via: 'worker' };
  }

  if (options.mode === 'self-hosted') {
    const selfRes = await callSingleProxy(selfHostedUrl, payload, {
      secret: selfHostedSecret || undefined,
      signal: options.signal,
      fetchImpl,
      endpointLabel: selfHostedUrl,
    });
    if (selfRes.errorMessage) {
      throw new Error(selfRes.errorMessage);
    }
    return { response: { ...selfRes.response, via: 'self-hosted' }, via: 'self-hosted' };
  }

  // 'auto' mode: try self-hosted first, fallback to worker only when proxy itself is unreachable
  const primary = await callSingleProxy(selfHostedUrl, payload, {
    secret: selfHostedSecret || undefined,
    signal: options.signal,
    fetchImpl,
    endpointLabel: selfHostedUrl,
  });

  if (!primary.errorMessage) {
    return { response: { ...primary.response, via: 'self-hosted' }, via: 'self-hosted' };
  }

  if (!primary.unreachable) {
    throw new Error(primary.errorMessage);
  }

  const fallback = await callSingleProxy(workerUrl, payload, {
    signal: options.signal,
    fetchImpl,
    endpointLabel: workerUrl,
  });

  if (fallback.errorMessage) {
    throw new Error(fallback.errorMessage);
  }

  return {
    response: { ...fallback.response, via: 'worker-fallback' },
    via: 'worker-fallback',
  };
}
