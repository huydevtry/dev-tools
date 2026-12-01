import { handleProxyRequest } from './proxy';

export interface SharedPaneData {
  title: string;
  text: string;
  mode?: 'text' | 'tree' | 'query';
  indent?: 2 | 4 | '\t';
}

export interface SharedRecord {
  version: 1;
  type: 'single' | 'compare';
  left: SharedPaneData;
  right?: SharedPaneData;
  createdAt: string;
  expiresAt: string | null;
}

export interface Env {
  SHARED_JSON: KVNamespace;
  ASSETS: Fetcher;
}

export const MAX_PAYLOAD_BYTES = 1_000_000;
const DEFAULT_TTL_SECONDS = 604_800; // 7 days
const ALLOWED_TTLS = new Set([86_400, 604_800, 2_592_000]);
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const ID_LENGTH = 7;

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function generateShortId(): string {
  const bytes = new Uint8Array(ID_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < ID_LENGTH; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

function sanitizePane(raw: unknown): SharedPaneData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.text !== 'string' || obj.text.length === 0) return null;

  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 120)
      : 'Shared JSON';

  const mode =
    obj.mode === 'text' || obj.mode === 'tree' || obj.mode === 'query' ? obj.mode : 'text';

  const indent = obj.indent === 2 || obj.indent === 4 || obj.indent === '\t' ? obj.indent : 2;

  return { title, text: obj.text, mode, indent };
}

async function handleCreateShare(request: Request, env: Env): Promise<Response> {
  const contentLength = request.headers.get('content-length');
  if (contentLength && Number(contentLength) > MAX_PAYLOAD_BYTES + 4096) {
    return jsonResponse({ error: 'Payload exceeds 1 MB limit.' }, 413);
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ error: 'Unable to read request body.' }, 400);
  }

  const byteSize = new TextEncoder().encode(rawBody).length;
  if (byteSize > MAX_PAYLOAD_BYTES) {
    return jsonResponse({ error: 'Payload exceeds 1 MB limit.' }, 413);
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const type = body.type;
  if (type !== 'single' && type !== 'compare') {
    return jsonResponse({ error: 'Invalid share type. Expected "single" or "compare".' }, 400);
  }

  const left = sanitizePane(body.left);
  if (!left) {
    return jsonResponse({ error: 'Missing or empty left document text.' }, 400);
  }

  let right: SharedPaneData | undefined;
  if (type === 'compare') {
    const parsedRight = sanitizePane(body.right);
    if (!parsedRight) {
      return jsonResponse({ error: 'Missing or empty right document text for compare share.' }, 400);
    }
    right = parsedRight;
  }

  let ttlSeconds: number | null = DEFAULT_TTL_SECONDS;
  if (body.ttlSeconds === null) {
    ttlSeconds = null;
  } else if (typeof body.ttlSeconds === 'number') {
    if (!ALLOWED_TTLS.has(body.ttlSeconds)) {
      return jsonResponse({ error: 'Unsupported expiration TTL.' }, 400);
    }
    ttlSeconds = body.ttlSeconds;
  }

  let id = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateShortId();
    const existing = await env.SHARED_JSON.get(candidate);
    if (existing === null) {
      id = candidate;
      break;
    }
  }

  if (!id) {
    return jsonResponse({ error: 'Failed to allocate unique short ID. Please retry.' }, 500);
  }

  const now = Date.now();
  const expiresAt = ttlSeconds !== null ? new Date(now + ttlSeconds * 1000).toISOString() : null;

  const record: SharedRecord = {
    version: 1,
    type,
    left,
    ...(right ? { right } : {}),
    createdAt: new Date(now).toISOString(),
    expiresAt,
  };

  await env.SHARED_JSON.put(
    id,
    JSON.stringify(record),
    ttlSeconds !== null ? { expirationTtl: ttlSeconds } : undefined,
  );

  return jsonResponse(
    {
      id,
      url: `/s/${id}`,
      expiresAt,
    },
    201,
  );
}

async function handleGetShare(id: string, env: Env): Promise<Response> {
  if (!/^[A-Za-z0-9]{6,12}$/.test(id)) {
    return jsonResponse({ error: 'Invalid share ID.' }, 400);
  }

  const raw = await env.SHARED_JSON.get(id);
  if (raw === null) {
    return jsonResponse({ error: 'Shared link not found or expired.' }, 404);
  }

  return new Response(raw, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
  });
}

export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === '/api/share' && request.method === 'POST') {
    return handleCreateShare(request, env);
  }

  const shareMatch = url.pathname.match(/^\/api\/share\/([^/]+)$/);
  if (shareMatch && request.method === 'GET') {
    return handleGetShare(shareMatch[1], env);
  }

  if (url.pathname === '/api/proxy' && request.method === 'POST') {
    return handleProxyRequest(request);
  }

  if (url.pathname.startsWith('/api/')) {
    return jsonResponse({ error: 'Not found' }, 404);
  }

  return env.ASSETS.fetch(request);
}

export default {
  fetch: handleRequest,
};
