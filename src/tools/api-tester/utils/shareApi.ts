import type { AuthConfig, BodyMode, HttpMethod, KeyValueRow } from '../types';

export type ShareTtlSeconds = 86_400 | 604_800 | 2_592_000;

export const MAX_API_SHARE_BYTES = 200_000;

export interface ShareableApiRequest {
  method: HttpMethod;
  url: string;
  paramsRows: KeyValueRow[];
  headerRows: KeyValueRow[];
  bodyMode: BodyMode;
  bodyText: string;
  formRows: KeyValueRow[];
  auth: AuthConfig;
}

export interface SerializedApiRequest {
  version: 1;
  method: HttpMethod;
  url: string;
  paramsRows: KeyValueRow[];
  headerRows: KeyValueRow[];
  bodyMode: BodyMode;
  bodyText: string;
  formRows: KeyValueRow[];
  auth?: AuthConfig;
}

export interface CreateApiShareResponse {
  id: string;
  url: string;
  expiresAt: string | null;
}

export interface SharedApiRecord {
  version: 1;
  tool?: 'json-view' | 'markdown-preview' | 'api-tester';
  type: 'single' | 'compare';
  left: {
    title: string;
    text: string;
  };
  createdAt: string;
  expiresAt: string | null;
}

const VALID_METHODS = new Set<HttpMethod>([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

const VALID_BODY_MODES = new Set<BodyMode>(['none', 'json', 'text', 'form']);

export function extractApiShareIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/r\/([A-Za-z0-9]{6,12})\/?$/);
  return match ? match[1] : null;
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function deriveRequestTitle(method: HttpMethod, url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return 'Shared Request';
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    const target = `${parsed.host}${parsed.pathname === '/' ? '' : parsed.pathname}`;
    return `${method} ${target}`.slice(0, 120);
  } catch {
    return `${method} ${trimmed}`.slice(0, 120);
  }
}

function sanitizeRows(rows: unknown): KeyValueRow[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, idx) => ({
      id: typeof r.id === 'string' && r.id ? r.id : `row-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      key: typeof r.key === 'string' ? r.key : '',
      value: typeof r.value === 'string' ? r.value : '',
      enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
    }));
}

export function serializeSharedRequest(
  req: ShareableApiRequest,
  includeAuth: boolean,
): string {
  const payload: SerializedApiRequest = {
    version: 1,
    method: req.method,
    url: req.url,
    paramsRows: req.paramsRows,
    headerRows: req.headerRows,
    bodyMode: req.bodyMode,
    bodyText: req.bodyText,
    formRows: req.formRows,
    ...(includeAuth && req.auth.type !== 'none' ? { auth: req.auth } : {}),
  };
  return JSON.stringify(payload);
}

export function parseSharedRequest(rawText: string): SerializedApiRequest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid shared request payload.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid shared request payload.');
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.url !== 'string' || !obj.url.trim()) {
    throw new Error('Shared request is missing a target URL.');
  }

  const method =
    typeof obj.method === 'string' && VALID_METHODS.has(obj.method as HttpMethod)
      ? (obj.method as HttpMethod)
      : 'GET';

  const bodyMode =
    typeof obj.bodyMode === 'string' && VALID_BODY_MODES.has(obj.bodyMode as BodyMode)
      ? (obj.bodyMode as BodyMode)
      : 'none';

  let auth: AuthConfig | undefined;
  if (obj.auth && typeof obj.auth === 'object') {
    const a = obj.auth as Record<string, unknown>;
    const type =
      a.type === 'bearer' || a.type === 'basic' || a.type === 'apikey' ? a.type : 'none';
    if (type !== 'none') {
      auth = {
        type,
        bearerToken: typeof a.bearerToken === 'string' ? a.bearerToken : '',
        basicUsername: typeof a.basicUsername === 'string' ? a.basicUsername : '',
        basicPassword: typeof a.basicPassword === 'string' ? a.basicPassword : '',
        apiKeyName: typeof a.apiKeyName === 'string' ? a.apiKeyName : 'X-API-Key',
        apiKeyValue: typeof a.apiKeyValue === 'string' ? a.apiKeyValue : '',
      };
    }
  }

  return {
    version: 1,
    method,
    url: obj.url,
    paramsRows: sanitizeRows(obj.paramsRows),
    headerRows: sanitizeRows(obj.headerRows),
    bodyMode,
    bodyText: typeof obj.bodyText === 'string' ? obj.bodyText : '',
    formRows: sanitizeRows(obj.formRows),
    ...(auth ? { auth } : {}),
  };
}

export async function createApiShareLink(
  title: string,
  serializedRequest: string,
  ttlSeconds: ShareTtlSeconds,
): Promise<CreateApiShareResponse> {
  const res = await fetch('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tool: 'api-tester',
      type: 'single',
      left: {
        title: title.trim() || 'Shared Request',
        text: serializedRequest,
      },
      ttlSeconds,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<CreateApiShareResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Failed to create share link (${res.status}).`);
  }

  if (!data.id || !data.url) {
    throw new Error('Unexpected response from share API.');
  }

  return {
    id: data.id,
    url: data.url,
    expiresAt: data.expiresAt ?? null,
  };
}

export async function fetchSharedApiRequest(id: string): Promise<SharedApiRecord> {
  const res = await fetch(`/api/share/${encodeURIComponent(id)}`);
  const data = (await res.json().catch(() => ({}))) as Partial<SharedApiRecord> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || 'Shared link not found or expired.');
  }

  if (!data.left || typeof data.left.text !== 'string') {
    throw new Error('Invalid shared request format.');
  }

  return data as SharedApiRecord;
}
