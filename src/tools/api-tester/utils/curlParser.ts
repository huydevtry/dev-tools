import type { AuthConfig, BodyMode, HttpMethod, KeyValueRow } from '../types';
import { createKeyValueRow } from './urlParams';

const ALLOWED_METHODS = new Set<HttpMethod>([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

export interface ParsedCurlRequest {
  method: HttpMethod;
  url: string;
  headers: KeyValueRow[];
  bodyMode: BodyMode;
  bodyText: string;
  formRows: KeyValueRow[];
  auth?: Partial<AuthConfig>;
}

export function isCurlCommand(input: string): boolean {
  return /^\s*curl(?:\s|$)/i.test(input);
}

/**
 * Tokenizes a shell command string, handling line continuations (`\`),
 * single quotes (`'...'`), double quotes (`"..."`), and `$'...'` ANSI-C strings.
 */
export function tokenizeShellCommand(raw: string): string[] {
  const normalized = raw.replace(/\\\r?\n/g, ' ');
  const tokens: string[] = [];
  let current = '';
  let inToken = false;
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (/\s/.test(ch)) {
      if (inToken) {
        tokens.push(current);
        current = '';
        inToken = false;
      }
      i++;
      continue;
    }

    inToken = true;

    // ANSI-C quoting: $'...'
    if (ch === '$' && normalized[i + 1] === "'") {
      i += 2;
      while (i < normalized.length && normalized[i] !== "'") {
        if (normalized[i] === '\\' && i + 1 < normalized.length) {
          const next = normalized[i + 1];
          if (next === 'n') current += '\n';
          else if (next === 'r') current += '\r';
          else if (next === 't') current += '\t';
          else current += next;
          i += 2;
        } else {
          current += normalized[i];
          i++;
        }
      }
      i++; // skip closing '
      continue;
    }

    // Single-quoted string: literal until closing '
    if (ch === "'") {
      i++;
      while (i < normalized.length && normalized[i] !== "'") {
        current += normalized[i];
        i++;
      }
      i++; // skip closing '
      continue;
    }

    // Double-quoted string: supports \" \\ \$
    if (ch === '"') {
      i++;
      while (i < normalized.length && normalized[i] !== '"') {
        if (
          normalized[i] === '\\' &&
          i + 1 < normalized.length &&
          ['"', '\\', '$', '`'].includes(normalized[i + 1])
        ) {
          current += normalized[i + 1];
          i += 2;
        } else {
          current += normalized[i];
          i++;
        }
      }
      i++; // skip closing "
      continue;
    }

    // Backslash escape outside quotes
    if (ch === '\\' && i + 1 < normalized.length) {
      current += normalized[i + 1];
      i += 2;
      continue;
    }

    current += ch;
    i++;
  }

  if (inToken) {
    tokens.push(current);
  }

  return tokens;
}

const DATA_FLAGS = new Set([
  '-d',
  '--data',
  '--data-raw',
  '--data-binary',
  '--data-ascii',
  '--data-urlencode',
]);

/**
 * Parses a cURL command string into structured API Tester request fields.
 * Returns null if the input is not a valid cURL command or has no URL.
 */
export function parseCurlCommand(raw: string): ParsedCurlRequest | null {
  if (!isCurlCommand(raw)) return null;

  const tokens = tokenizeShellCommand(raw);
  if (tokens.length === 0 || tokens[0].toLowerCase() !== 'curl') {
    return null;
  }

  let explicitMethod: HttpMethod | null = null;
  let url = '';
  const headers: KeyValueRow[] = [];
  const dataParts: string[] = [];
  let auth: Partial<AuthConfig> | undefined;

  const readArgValue = (index: number, flag: string): { value: string; nextIndex: number } | null => {
    const eqIdx = flag.indexOf('=');
    if (eqIdx !== -1) {
      return { value: flag.slice(eqIdx + 1), nextIndex: index };
    }
    if (index + 1 < tokens.length) {
      return { value: tokens[index + 1], nextIndex: index + 1 };
    }
    return null;
  };

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i];
    const flagName = token.includes('=') ? token.slice(0, token.indexOf('=')) : token;

    if (flagName === '--url') {
      const res = readArgValue(i, token);
      if (res) {
        url = res.value;
        i = res.nextIndex;
      }
      continue;
    }

    if (flagName === '-X' || flagName === '--request') {
      const res = readArgValue(i, token);
      if (res) {
        const candidate = res.value.toUpperCase() as HttpMethod;
        if (ALLOWED_METHODS.has(candidate)) {
          explicitMethod = candidate;
        }
        i = res.nextIndex;
      }
      continue;
    }

    // Handle combined -XPOST
    if (token.startsWith('-X') && token.length > 2) {
      const candidate = token.slice(2).toUpperCase() as HttpMethod;
      if (ALLOWED_METHODS.has(candidate)) {
        explicitMethod = candidate;
      }
      continue;
    }

    if (flagName === '-I' || flagName === '--head') {
      if (!explicitMethod) explicitMethod = 'HEAD';
      continue;
    }

    if (flagName === '-H' || flagName === '--header') {
      const res = readArgValue(i, token);
      if (res) {
        const colonIdx = res.value.indexOf(':');
        if (colonIdx > 0) {
          const key = res.value.slice(0, colonIdx).trim();
          const value = res.value.slice(colonIdx + 1).trim();
          if (key) {
            headers.push(createKeyValueRow(key, value, true));
          }
        }
        i = res.nextIndex;
      }
      continue;
    }

    if (flagName === '-A' || flagName === '--user-agent') {
      const res = readArgValue(i, token);
      if (res) {
        headers.push(createKeyValueRow('User-Agent', res.value, true));
        i = res.nextIndex;
      }
      continue;
    }

    if (flagName === '-e' || flagName === '--referer') {
      const res = readArgValue(i, token);
      if (res) {
        headers.push(createKeyValueRow('Referer', res.value, true));
        i = res.nextIndex;
      }
      continue;
    }

    if (flagName === '-u' || flagName === '--user') {
      const res = readArgValue(i, token);
      if (res) {
        const colonIdx = res.value.indexOf(':');
        const username = colonIdx === -1 ? res.value : res.value.slice(0, colonIdx);
        const password = colonIdx === -1 ? '' : res.value.slice(colonIdx + 1);
        auth = { type: 'basic', basicUsername: username, basicPassword: password };
        i = res.nextIndex;
      }
      continue;
    }

    if (DATA_FLAGS.has(flagName)) {
      const res = readArgValue(i, token);
      if (res) {
        dataParts.push(res.value);
        i = res.nextIndex;
      }
      continue;
    }

    // Positional URL argument
    if (!token.startsWith('-') && !url) {
      url = token;
    }
  }

  if (!url) return null;

  const rawBody = dataParts.join('&');
  const method: HttpMethod = explicitMethod ?? (dataParts.length > 0 ? 'POST' : 'GET');

  const contentTypeHeader = headers
    .find((h) => h.key.toLowerCase() === 'content-type')
    ?.value.toLowerCase();

  let bodyMode: BodyMode = 'none';
  let bodyText = '';
  let formRows: KeyValueRow[] = [createKeyValueRow()];

  if (dataParts.length > 0) {
    if (contentTypeHeader?.includes('application/x-www-form-urlencoded')) {
      bodyMode = 'form';
      const params = new URLSearchParams(rawBody);
      const parsedForm: KeyValueRow[] = [];
      params.forEach((value, key) => {
        parsedForm.push(createKeyValueRow(key, value, true));
      });
      formRows = parsedForm.length > 0 ? parsedForm : [createKeyValueRow()];
    } else if (
      contentTypeHeader?.includes('json') ||
      rawBody.trim().startsWith('{') ||
      rawBody.trim().startsWith('[')
    ) {
      bodyMode = 'json';
      try {
        bodyText = JSON.stringify(JSON.parse(rawBody), null, 2);
      } catch {
        bodyText = rawBody;
      }
    } else {
      bodyMode = 'text';
      bodyText = rawBody;
    }
  }

  return {
    method,
    url,
    headers,
    bodyMode,
    bodyText,
    formRows,
    ...(auth ? { auth } : {}),
  };
}
