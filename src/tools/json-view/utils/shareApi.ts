import type { IndentOption } from './jsonHelpers';

export type SharePaneMode = 'text' | 'tree' | 'table' | 'query';

export interface SharedPaneData {
  title: string;
  text: string;
  mode?: SharePaneMode;
  indent?: IndentOption;
}

export interface SharedRecord {
  version: 1;
  type: 'single' | 'compare';
  left: SharedPaneData;
  right?: SharedPaneData;
  createdAt: string;
  expiresAt: string | null;
}

export type ShareTtlSeconds = 86_400 | 604_800 | 2_592_000 | null;

export interface CreateShareRequest {
  type: 'single' | 'compare';
  left: SharedPaneData;
  right?: SharedPaneData;
  ttlSeconds: ShareTtlSeconds;
}

export interface CreateShareResponse {
  id: string;
  url: string;
  expiresAt: string | null;
}

export const MAX_SHARE_BYTES = 1_000_000;

export function extractShareIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/s\/([A-Za-z0-9]{6,12})\/?$/);
  return match ? match[1] : null;
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export async function createShareLink(
  payload: CreateShareRequest,
): Promise<CreateShareResponse> {
  const res = await fetch('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<CreateShareResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Failed to create shortlink (${res.status}).`);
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

export async function fetchSharedLink(id: string): Promise<SharedRecord> {
  const res = await fetch(`/api/share/${encodeURIComponent(id)}`);
  const data = (await res.json().catch(() => ({}))) as Partial<SharedRecord> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || 'Shared link not found or expired.');
  }

  if (!data.left || typeof data.left.text !== 'string') {
    throw new Error('Invalid shared document format.');
  }

  return data as SharedRecord;
}
