export type ShareTtlSeconds = 86_400 | 604_800 | 2_592_000;

export interface MarkdownSharePayload {
  title: string;
  text: string;
  mode: 'split' | 'editor' | 'preview';
}

export interface CreateMarkdownShareResponse {
  id: string;
  url: string;
  expiresAt: string | null;
}

export interface SharedMarkdownRecord {
  version: 1;
  tool?: 'json-view' | 'markdown-preview';
  type: 'single' | 'compare';
  left: {
    title: string;
    text: string;
    mode?: string;
  };
  createdAt: string;
  expiresAt: string | null;
}

export const MAX_SHARE_BYTES = 200_000;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractMarkdownShareIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/m\/([A-Za-z0-9]{6,12})\/?$/);
  return match ? match[1] : null;
}

export function getUtf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function deriveMarkdownTitle(markdown: string): string {
  const match = markdown.match(/^#\s+(.+)$/m);
  if (match && match[1].trim()) {
    return match[1].trim().slice(0, 120);
  }
  return 'Shared Markdown';
}

export async function createMarkdownShareLink(
  payload: MarkdownSharePayload,
  ttlSeconds: ShareTtlSeconds,
): Promise<CreateMarkdownShareResponse> {
  const res = await fetch('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tool: 'markdown-preview',
      type: 'single',
      left: payload,
      ttlSeconds,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<CreateMarkdownShareResponse> & {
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

export async function fetchSharedMarkdown(id: string): Promise<SharedMarkdownRecord> {
  const res = await fetch(`/api/share/${encodeURIComponent(id)}`);
  const data = (await res.json().catch(() => ({}))) as Partial<SharedMarkdownRecord> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || 'Shared link not found or expired.');
  }

  if (!data.left || typeof data.left.text !== 'string') {
    throw new Error('Invalid shared document format.');
  }

  return data as SharedMarkdownRecord;
}
