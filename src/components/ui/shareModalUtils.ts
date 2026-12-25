export type ShareTtlSeconds = 86_400 | 604_800 | 2_592_000;

export const DEFAULT_SHARE_TTL: ShareTtlSeconds = 604_800;

export const SHARE_TTL_STORAGE_KEY = 'devtools:share-ttl';

export interface ShareTtlOption {
  shortLabel: string;
  label: string;
  value: ShareTtlSeconds;
}

export const SHARE_TTL_OPTIONS: readonly ShareTtlOption[] = [
  { shortLabel: '1d', label: '1 day', value: 86_400 },
  { shortLabel: '7d', label: '7 days', value: 604_800 },
  { shortLabel: '30d', label: '30 days', value: 2_592_000 },
] as const;

export function isValidShareTtl(value: unknown): value is ShareTtlSeconds {
  return value === 86_400 || value === 604_800 || value === 2_592_000;
}

export function formatShareBytes(bytes: number): string {
  const safeBytes = Math.max(0, bytes);
  if (safeBytes < 1024) return `${safeBytes} B`;
  if (safeBytes < 1024 * 1024) return `${(safeBytes / 1024).toFixed(1)} KB`;
  return `${(safeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildFullShareUrl(origin: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${normalizedOrigin}${normalizedPath}`;
}
