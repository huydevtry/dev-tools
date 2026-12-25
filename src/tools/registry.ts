import { lazy, type ComponentType } from 'react';
import { Binary, Braces, Clock, Database, FileCode2, Fingerprint, KeyRound, Package, Send, Type } from 'lucide-react';
import type {
  ToolCategoryId,
  ToolCategoryMeta,
  ToolComponentProps,
  ToolDefinition,
} from '../core/types/tool';

type ToolModule = { default: ComponentType<ToolComponentProps> };

const TOOL_LOADERS: Record<string, () => Promise<ToolModule>> = {
  'json-view': () => import('./json-view'),
  'base64-url': () => import('./base64-url'),
  'uuid-hash': () => import('./uuid-hash'),
  'api-tester': () => import('./api-tester'),
  'jwt-debugger': () => import('./jwt-debugger'),
  'character-counter': () => import('./character-counter'),
  'markdown-preview': () => import('./markdown-preview'),
  'php-serialize': () => import('./php-serialize'),
  'sql-table': () => import('./sql-table'),
  'timestamp-converter': () => import('./timestamp-converter'),
};

const prefetchedTools = new Set<string>();

export function prefetchTool(id: string): void {
  if (prefetchedTools.has(id)) return;
  const loader = TOOL_LOADERS[id];
  if (!loader) return;
  prefetchedTools.add(id);
  void loader();
}

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    id: 'data',
    label: 'Data & Formats',
    description: 'Format, validate, query, and compare structured data.',
  },
  {
    id: 'encoding',
    label: 'Encoders & Decoders',
    description: 'Convert text between Base64, URL, and web-safe formats.',
  },
  {
    id: 'generators',
    label: 'Generators & Crypto',
    description: 'Generate UUIDs, cryptographic hashes, and identifiers.',
  },
  {
    id: 'text',
    label: 'Text & Regex',
    description: 'Inspect, diff, and transform plain text.',
  },
  {
    id: 'web',
    label: 'Web & Network',
    description: 'HTTP, JWT, and browser developer utilities.',
  },
];

export const TOOLS: ToolDefinition[] = [
  {
    id: 'json-view',
    name: 'JSON View & Compare',
    shortName: 'JSON View',
    description:
      'Dual-pane JSON editor with syntax validation, interactive tree view, JSONPath query, diff compare, and shortlink sharing.',
    category: 'data',
    keywords: ['json', 'formatter', 'beautify', 'minify', 'tree', 'diff', 'compare', 'jsonpath', 'share'],
    icon: Braces,
    badge: 'popular',
    component: lazy(TOOL_LOADERS['json-view']),
  },
  {
    id: 'base64-url',
    name: 'Base64 & URL Codec',
    shortName: 'Base64 / URL',
    description:
      'UTF-8 safe Base64, Base64URL, URL, and File / Image encoder & decoder with image preview.',
    category: 'encoding',
    keywords: ['base64', 'base64url', 'url', 'encode', 'decode', 'utf8', 'percent', 'file', 'image', 'data-uri'],
    icon: Binary,
    badge: 'new',
    component: lazy(TOOL_LOADERS['base64-url']),
  },
  {
    id: 'uuid-hash',
    name: 'UUID & Hash Generator',
    shortName: 'UUID & Hash',
    description:
      'Generate bulk v4 UUIDs and compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 checksums for text and files.',
    category: 'generators',
    keywords: ['uuid', 'guid', 'hash', 'md5', 'sha256', 'sha512', 'sha1', 'crypto', 'digest', 'file', 'checksum'],
    icon: Fingerprint,
    badge: 'new',
    component: lazy(TOOL_LOADERS['uuid-hash']),
  },
  {
    id: 'api-tester',
    name: 'API Tester',
    shortName: 'API Tester',
    description:
      'Send HTTP requests via serverless proxy, inspect status, headers, and formatted JSON responses.',
    category: 'web',
    keywords: ['api', 'http', 'rest', 'fetch', 'postman', 'reqbin', 'curl', 'request', 'proxy'],
    icon: Send,
    badge: 'new',
    component: lazy(TOOL_LOADERS['api-tester']),
  },
  {
    id: 'jwt-debugger',
    name: 'JWT Encoder & Decoder',
    shortName: 'JWT Debugger',
    description:
      'Decode, verify, and sign JSON Web Tokens with HS256-512, RS256-512, PS256-512, and ES256-512.',
    category: 'web',
    keywords: ['jwt', 'json web token', 'jws', 'decode', 'encode', 'verify', 'hs256', 'rs256', 'es256', 'bearer'],
    icon: KeyRound,
    badge: 'new',
    component: lazy(TOOL_LOADERS['jwt-debugger']),
  },
  {
    id: 'character-counter',
    name: 'Character Counter',
    shortName: 'Char Counter',
    description:
      'Count characters, words, lines, paragraphs, and UTF-8 bytes in real time.',
    category: 'text',
    keywords: ['character', 'counter', 'length', 'word', 'line', 'byte', 'utf8', 'text', 'string'],
    icon: Type,
    badge: 'new',
    component: lazy(TOOL_LOADERS['character-counter']),
  },
  {
    id: 'markdown-preview',
    name: 'Markdown Editor & Preview',
    shortName: 'Markdown',
    description:
      'Write GitHub Flavored Markdown with live sanitized preview, formatting toolbar, templates, and HTML/PDF export.',
    category: 'text',
    keywords: ['markdown', 'md', 'preview', 'editor', 'gfm', 'readme', 'html', 'pdf', 'export'],
    icon: FileCode2,
    badge: 'new',
    component: lazy(TOOL_LOADERS['markdown-preview']),
  },
  {
    id: 'php-serialize',
    name: 'PHP Serialize / Unserialize',
    shortName: 'PHP Serialize',
    description:
      'Convert between PHP serialize() strings and JSON 100% locally with UTF-8 byte-length accuracy and PHP object support.',
    category: 'data',
    keywords: ['php', 'serialize', 'unserialize', 'json', 'array', 'object', 'wordpress', 'laravel'],
    icon: Package,
    badge: 'new',
    component: lazy(TOOL_LOADERS['php-serialize']),
  },
  {
    id: 'sql-table',
    name: 'SQL Table Viewer & Playground',
    shortName: 'SQL Table',
    description:
      'Run CREATE TABLE, INSERT, and SELECT queries in-browser (SQLite WASM with MySQL & PostgreSQL compatibility), inspect schema, edit rows inline, and export.',
    category: 'data',
    keywords: [
      'sql',
      'table',
      'sqlite',
      'mysql',
      'postgres',
      'postgresql',
      'ddl',
      'create table',
      'insert',
      'select',
      'schema',
      'query',
      'csv',
    ],
    icon: Database,
    badge: 'new',
    component: lazy(TOOL_LOADERS['sql-table']),
  },
  {
    id: 'timestamp-converter',
    name: 'Epoch & Unix Timestamp',
    shortName: 'Timestamp',
    description:
      'Convert Unix epoch timestamps (s, ms, µs, ns) to human-readable dates and parse ISO 8601, RFC 3339/5322/9557, or relative dates across IANA timezones.',
    category: 'data',
    keywords: [
      'epoch',
      'unix',
      'timestamp',
      'date',
      'time',
      'converter',
      'iso8601',
      'rfc3339',
      'rfc9557',
      'http-date',
      'utc',
      'timezone',
    ],
    icon: Clock,
    badge: 'new',
    component: lazy(TOOL_LOADERS['timestamp-converter']),
  },
];

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.id === id);
}

export function getToolsByCategory(category: ToolCategoryId): ToolDefinition[] {
  return TOOLS.filter((tool) => tool.category === category);
}

export function searchTools(query: string): ToolDefinition[] {
  const q = query.trim().toLowerCase();
  if (!q) return TOOLS;

  return TOOLS.filter((tool) => {
    if (tool.name.toLowerCase().includes(q)) return true;
    if (tool.shortName?.toLowerCase().includes(q)) return true;
    if (tool.description.toLowerCase().includes(q)) return true;
    if (tool.category.toLowerCase().includes(q)) return true;
    return tool.keywords.some((kw) => kw.toLowerCase().includes(q));
  });
}
