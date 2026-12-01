export const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
] as const);

export type ProxyHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export const MAX_PROXY_REQUEST_BYTES = 1_000_000; // 1 MB
export const MAX_PROXY_RESPONSE_BYTES = 2_000_000; // 2 MB
export const DEFAULT_TIMEOUT_MS = 15_000;
export const MAX_TIMEOUT_MS = 30_000;

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  '0.0.0.0',
  '::',
  '::1',
  'metadata.google.internal',
]);

const STRIPPED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
]);

export interface ProxyRequestPayload {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export interface ProxyResponsePayload {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: string;
  sizeBytes: number;
  elapsedMs: number;
  redirected: boolean;
  finalUrl: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  return false;
}

function isPrivateOrReservedIpv6(host: string): boolean {
  const normalized = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (!normalized.includes(':')) return false;
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // fc00::/7 ULA
  if (normalized.startsWith('fe80:')) return true; // fe80::/10 link-local
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice('::ffff:'.length);
    return isPrivateOrReservedIpv4(mappedV4);
  }
  return false;
}

/**
 * Validates that a target URL is a public HTTP/HTTPS URL and not targeting
 * localhost, private networks, or cloud metadata endpoints.
 */
export function validateTargetUrl(rawUrl: string): { url?: URL; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { error: 'Invalid target URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only http:// and https:// URLs are supported.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  const bareHost = hostname.replace(/^\[|\]$/g, '');

  if (
    BLOCKED_HOSTNAMES.has(bareHost) ||
    bareHost.endsWith('.local') ||
    bareHost.endsWith('.internal') ||
    bareHost.endsWith('.localhost')
  ) {
    return { error: 'Requests to localhost or internal hostnames are blocked in proxy mode.' };
  }

  if (isPrivateOrReservedIpv4(bareHost) || isPrivateOrReservedIpv6(bareHost)) {
    return { error: 'Requests to private or reserved IP ranges are blocked in proxy mode.' };
  }

  return { url: parsed };
}

function sanitizeOutgoingHeaders(rawHeaders: unknown): Headers {
  const out = new Headers();
  if (!rawHeaders || typeof rawHeaders !== 'object' || Array.isArray(rawHeaders)) {
    return out;
  }

  for (const [key, value] of Object.entries(rawHeaders as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    const lower = key.trim().toLowerCase();
    if (!lower) continue;
    if (
      STRIPPED_REQUEST_HEADERS.has(lower) ||
      lower.startsWith('cf-') ||
      lower.startsWith('x-forwarded-')
    ) {
      continue;
    }
    try {
      out.set(key.trim(), value);
    } catch {
      // Skip invalid header names/values
    }
  }
  return out;
}

async function readResponseWithLimit(
  response: Response,
  maxBytes: number,
): Promise<{ text: string; sizeBytes: number; truncated: boolean }> {
  const contentLength = response.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    return { text: '', sizeBytes: Number(contentLength), truncated: true };
  }

  const buffer = await response.arrayBuffer();
  const sizeBytes = buffer.byteLength;
  if (sizeBytes > maxBytes) {
    return { text: '', sizeBytes, truncated: true };
  }

  const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  return { text, sizeBytes, truncated: false };
}

export async function handleProxyRequest(
  request: Request,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_PROXY_REQUEST_BYTES + 4096) {
    return jsonResponse({ error: 'Proxy request payload exceeds 1 MB limit.' }, 413);
  }

  let rawPayload: string;
  try {
    rawPayload = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400);
  }

  if (new TextEncoder().encode(rawPayload).length > MAX_PROXY_REQUEST_BYTES) {
    return jsonResponse({ error: 'Proxy request payload exceeds 1 MB limit.' }, 413);
  }

  let payload: ProxyRequestPayload;
  try {
    payload = JSON.parse(rawPayload) as ProxyRequestPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON body.' }, 400);
  }

  if (!payload || typeof payload.url !== 'string' || !payload.url.trim()) {
    return jsonResponse({ error: 'Missing target URL.' }, 400);
  }

  const validation = validateTargetUrl(payload.url);
  if (!validation.url) {
    return jsonResponse({ error: validation.error ?? 'Invalid target URL.' }, 400);
  }

  const method = (payload.method ?? 'GET').toUpperCase();
  if (!ALLOWED_METHODS.has(method as ProxyHttpMethod)) {
    return jsonResponse({ error: `Unsupported HTTP method: ${method}` }, 400);
  }

  const headers = sanitizeOutgoingHeaders(payload.headers);
  const canHaveBody = method !== 'GET' && method !== 'HEAD';
  const body = canHaveBody && typeof payload.body === 'string' && payload.body.length > 0
    ? payload.body
    : undefined;

  const requestedTimeout =
    typeof payload.timeoutMs === 'number' && Number.isFinite(payload.timeoutMs)
      ? payload.timeoutMs
      : DEFAULT_TIMEOUT_MS;
  const timeoutMs = Math.min(Math.max(requestedTimeout, 1000), MAX_TIMEOUT_MS);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const upstream = await fetchImpl(validation.url.toString(), {
      method,
      headers,
      body,
      redirect: 'follow',
      signal: controller.signal,
    });

    const elapsedMs = Date.now() - startedAt;
    const { text, sizeBytes, truncated } = await readResponseWithLimit(
      upstream,
      MAX_PROXY_RESPONSE_BYTES,
    );

    if (truncated) {
      return jsonResponse(
        {
          error: `Upstream response (${sizeBytes} bytes) exceeds 2 MB proxy limit.`,
        },
        502,
      );
    }

    const responseHeaders: Array<[string, string]> = [];
    upstream.headers.forEach((value, key) => {
      responseHeaders.push([key, value]);
    });

    const result: ProxyResponsePayload = {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
      body: text,
      sizeBytes,
      elapsedMs,
      redirected: upstream.redirected,
      finalUrl: upstream.url || validation.url.toString(),
    };

    return jsonResponse(result, 200);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return jsonResponse({ error: `Upstream request timed out after ${timeoutMs} ms.` }, 504);
    }
    const message = err instanceof Error ? err.message : 'Upstream fetch failed.';
    return jsonResponse({ error: `Upstream request failed: ${message}` }, 502);
  } finally {
    clearTimeout(timer);
  }
}
