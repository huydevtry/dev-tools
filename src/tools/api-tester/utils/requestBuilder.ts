import type { AuthConfig, BodyMode, HttpMethod, KeyValueRow } from '../types';
import { normalizeUrl } from './urlParams';

export function encodeBasicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Builds the final headers dictionary by merging custom headers, auth config,
 * and default Content-Type for JSON/Form bodies (without overriding user-defined Content-Type).
 */
export function buildRequestHeaders(
  headerRows: KeyValueRow[],
  auth: AuthConfig,
  bodyMode: BodyMode,
  method: HttpMethod,
): Record<string, string> {
  const headers: Record<string, string> = {};

  for (const row of headerRows) {
    if (!row.enabled) continue;
    const key = row.key.trim();
    if (!key) continue;
    headers[key] = row.value;
  }

  const hasHeader = (target: string) =>
    Object.keys(headers).some((k) => k.toLowerCase() === target.toLowerCase());

  if (auth.type === 'bearer' && auth.bearerToken.trim() && !hasHeader('authorization')) {
    headers['Authorization'] = `Bearer ${auth.bearerToken.trim()}`;
  } else if (
    auth.type === 'basic' &&
    (auth.basicUsername || auth.basicPassword) &&
    !hasHeader('authorization')
  ) {
    headers['Authorization'] = encodeBasicAuth(auth.basicUsername, auth.basicPassword);
  } else if (
    auth.type === 'apikey' &&
    auth.apiKeyName.trim() &&
    auth.apiKeyValue &&
    !hasHeader(auth.apiKeyName.trim())
  ) {
    headers[auth.apiKeyName.trim()] = auth.apiKeyValue;
  }

  const canHaveBody = method !== 'GET' && method !== 'HEAD';
  if (canHaveBody && !hasHeader('content-type')) {
    if (bodyMode === 'json') {
      headers['Content-Type'] = 'application/json';
    } else if (bodyMode === 'form') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (bodyMode === 'text') {
      headers['Content-Type'] = 'text/plain; charset=utf-8';
    }
  }

  return headers;
}

export function buildRequestBody(
  method: HttpMethod,
  bodyMode: BodyMode,
  bodyText: string,
  formRows: KeyValueRow[],
): string | undefined {
  if (method === 'GET' || method === 'HEAD' || bodyMode === 'none') {
    return undefined;
  }

  if (bodyMode === 'form') {
    const params = new URLSearchParams();
    for (const row of formRows) {
      if (!row.enabled) continue;
      const key = row.key.trim();
      if (!key) continue;
      params.append(key, row.value);
    }
    return params.toString();
  }

  return bodyText;
}

export function tryFormatJson(raw: string): { formatted: string; isJson: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { formatted: '', isJson: false };

  try {
    const parsed: unknown = JSON.parse(trimmed);
    return { formatted: JSON.stringify(parsed, null, 2), isJson: true };
  } catch {
    return { formatted: raw, isJson: false };
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeShellSingleQuotes(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function buildCurlCommand(options: {
  method: HttpMethod;
  url: string;
  headerRows: KeyValueRow[];
  auth: AuthConfig;
  bodyMode: BodyMode;
  bodyText: string;
  formRows: KeyValueRow[];
}): string {
  const targetUrl = normalizeUrl(options.url);
  if (!targetUrl) return '';

  const head =
    options.method !== 'GET'
      ? `curl -X ${options.method} ${escapeShellSingleQuotes(targetUrl)}`
      : `curl ${escapeShellSingleQuotes(targetUrl)}`;
  const parts: string[] = [head];

  const headers = buildRequestHeaders(
    options.headerRows,
    options.auth,
    options.bodyMode,
    options.method,
  );
  for (const [key, value] of Object.entries(headers)) {
    parts.push(`-H ${escapeShellSingleQuotes(`${key}: ${value}`)}`);
  }

  const body = buildRequestBody(
    options.method,
    options.bodyMode,
    options.bodyText,
    options.formRows,
  );
  if (body !== undefined && body.length > 0) {
    parts.push(`-d ${escapeShellSingleQuotes(body)}`);
  }

  return parts.join(' \\\n  ');
}
