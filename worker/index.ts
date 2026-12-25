import { handleProxyRequest } from './proxy';
import {
  buildSharePreviewMeta,
  injectShareMetaIntoHtml,
  matchSharePageRoute,
} from './sharePreview';

export type ShareToolId = 'json-view' | 'markdown-preview' | 'api-tester';

export interface SharedPaneData {
  title: string;
  text: string;
  mode?: 'text' | 'tree' | 'query' | 'split' | 'editor' | 'preview';
  indent?: 2 | 4 | '\t';
}

export interface SharedRecord {
  version: 1;
  tool?: ShareToolId;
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
export const MAX_MARKDOWN_SHARE_BYTES = 200_000;
export const MAX_API_SHARE_BYTES = 200_000;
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

function sanitizePane(raw: unknown, tool: ShareToolId = 'json-view'): SharedPaneData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.text !== 'string' || obj.text.length === 0) return null;

  const defaultTitle =
    tool === 'markdown-preview'
      ? 'Shared Markdown'
      : tool === 'api-tester'
        ? 'Shared Request'
        : 'Shared JSON';
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 120)
      : defaultTitle;

  const mode =
    tool === 'markdown-preview'
      ? obj.mode === 'split' || obj.mode === 'editor' || obj.mode === 'preview'
        ? obj.mode
        : 'preview'
      : obj.mode === 'text' || obj.mode === 'tree' || obj.mode === 'query'
        ? obj.mode
        : 'text';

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

  let tool: ShareToolId = 'json-view';
  if (body.tool !== undefined) {
    if (
      body.tool !== 'json-view' &&
      body.tool !== 'markdown-preview' &&
      body.tool !== 'api-tester'
    ) {
      return jsonResponse({ error: 'Unsupported share tool.' }, 400);
    }
    tool = body.tool;
  }

  if (tool === 'markdown-preview' && byteSize > MAX_MARKDOWN_SHARE_BYTES) {
    return jsonResponse({ error: 'Markdown share payload exceeds 200 KB limit.' }, 413);
  }

  if (tool === 'api-tester' && byteSize > MAX_API_SHARE_BYTES) {
    return jsonResponse({ error: 'API request share payload exceeds 200 KB limit.' }, 413);
  }

  const type = body.type;
  if (type !== 'single' && type !== 'compare') {
    return jsonResponse({ error: 'Invalid share type. Expected "single" or "compare".' }, 400);
  }

  const left = sanitizePane(body.left, tool);
  if (!left) {
    return jsonResponse({ error: 'Missing or empty left document text.' }, 400);
  }

  let right: SharedPaneData | undefined;
  if (type === 'compare') {
    const parsedRight = sanitizePane(body.right, tool);
    if (!parsedRight) {
      return jsonResponse({ error: 'Missing or empty right document text for compare share.' }, 400);
    }
    right = parsedRight;
  }

  let ttlSeconds: number = DEFAULT_TTL_SECONDS;
  if (body.ttlSeconds === null) {
    return jsonResponse({ error: 'Share links expire after at most 30 days.' }, 400);
  } else if (typeof body.ttlSeconds === 'number') {
    if (!ALLOWED_TTLS.has(body.ttlSeconds)) {
      return jsonResponse({ error: 'Unsupported expiration TTL.' }, 400);
    }
    ttlSeconds = body.ttlSeconds;
  } else if (body.ttlSeconds !== undefined) {
    return jsonResponse({ error: 'Unsupported expiration TTL.' }, 400);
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
    ...(tool !== 'json-view' ? { tool } : {}),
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
      url:
        tool === 'markdown-preview'
          ? `/m/${id}`
          : tool === 'api-tester'
            ? `/r/${id}`
            : `/s/${id}`,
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

async function handleSharePagePreview(
  request: Request,
  env: Env,
  prefix: 's' | 'm' | 'r',
  id: string,
): Promise<Response> {
  const url = new URL(request.url);
  const indexUrl = new URL('/', url.origin);
  const [assetRes, rawRecord] = await Promise.all([
    env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET' })),
    env.SHARED_JSON.get(id),
  ]);

  if (!assetRes.ok) {
    return assetRes;
  }

  let record: SharedRecord | null = null;
  if (rawRecord) {
    try {
      record = JSON.parse(rawRecord) as SharedRecord;
    } catch {
      record = null;
    }
  }

  const html = await assetRes.text();
  const meta = buildSharePreviewMeta(record, prefix, url.origin, url.pathname);
  const rewritten = injectShareMetaIntoHtml(html, meta);

  const headers = new Headers(assetRes.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'public, max-age=60');
  headers.delete('Content-Length');

  return new Response(request.method === 'HEAD' ? null : rewritten, {
    status: 200,
    headers,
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

  if (request.method === 'GET' || request.method === 'HEAD') {
    const sharePage = matchSharePageRoute(url.pathname);
    if (sharePage) {
      return handleSharePagePreview(request, env, sharePage.prefix, sharePage.id);
    }
  }

  return env.ASSETS.fetch(request);
}

export default {
  fetch: handleRequest,
};
