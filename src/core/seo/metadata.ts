export const SITE_URL = 'https://prodevkit.app';
export const SITE_NAME = 'DevTools';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

export interface SeoMetaConfig {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: string;
  jsonLd: Record<string, unknown>;
}

export interface ToolSeoEntry {
  id: string;
  name: string;
  title: string;
  description: string;
  keywords: string[];
  features: string[];
}

export const TOOL_SEO_ENTRIES: Record<string, ToolSeoEntry> = {
  'json-view': {
    id: 'json-view',
    name: 'JSON View & Compare',
    title: 'JSON View & Compare — Online JSON Editor, Tree Viewer & Diff Tool | DevTools',
    description:
      'Free client-side JSON formatter, validator, interactive tree explorer, JSONPath query evaluator, side-by-side diff comparison, and shortlink sharing.',
    keywords: [
      'json viewer',
      'json formatter',
      'json editor',
      'json compare',
      'json diff',
      'jsonpath query',
      'json tree view',
      'json validator',
    ],
    features: [
      'JSON Formatter, Beautifier & Auto-Repair',
      'JSON Minifier & Key Sorter',
      'Interactive Tree View & Table Mode (CSV Import/Export)',
      'JMESPath, JSONPath & Filter/Sort Transform',
      'Side-by-Side JSON Diff Compare with Navigation',
      'Encrypted Shortlink Sharing',
    ],
  },
  'base64-url': {
    id: 'base64-url',
    name: 'Base64 & URL Codec',
    title: 'Base64, Image & URL Encoder / Decoder Online | DevTools',
    description:
      'UTF-8 safe Base64, Base64URL, URL component, and File / Image encoder & decoder with Data URI generation, image preview, and automatic MIME detection.',
    keywords: [
      'base64 encode',
      'base64 decode',
      'image to base64',
      'base64 to image',
      'file to base64',
      'data uri generator',
      'base64url',
      'url encoder decoder',
    ],
    features: [
      'UTF-8 Base64 & Base64URL Codec',
      'URL Component Percent Encoding & Decoding',
      'File & Image to Base64 / Data URI / HTML / CSS',
      'Base64 to Image Preview & Binary Download',
      'Magic-Byte MIME Detection',
    ],
  },
  'uuid-hash': {
    id: 'uuid-hash',
    name: 'UUID & Hash Generator',
    title: 'UUID v4 Generator & File Hash / Checksum (MD5, SHA-256, SHA-512) | DevTools',
    description:
      'Generate bulk UUID v4 identifiers and compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic digests for text and local files up to 100 MB.',
    keywords: [
      'uuid generator',
      'uuid v4',
      'file hash',
      'file checksum',
      'md5 generator',
      'sha256 generator',
      'sha512 hash',
      'checksum verifier',
    ],
    features: [
      'Bulk UUID v4 Generator',
      'MD5, SHA-1, SHA-256, SHA-384, SHA-512 Text Hashing',
      'Client-Side File Checksum up to 100 MB',
      'Expected Hash / Checksum Verification',
    ],
  },
  'api-tester': {
    id: 'api-tester',
    name: 'API Tester',
    title: 'Online HTTP & REST API Tester with cURL Import | DevTools',
    description:
      'Test REST APIs online via serverless proxy to bypass CORS, paste cURL commands to auto-fill headers and JSON body, inspect responses, and track local history.',
    keywords: [
      'api tester',
      'online rest client',
      'http request tester',
      'curl to request',
      'cors proxy api test',
      'json api debugger',
    ],
    features: [
      'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS Requests',
      'Serverless CORS Proxy Execution',
      'Auto-Fill from Pasted cURL Commands',
      'Bearer, Basic, and API Key Authentication',
      'Pretty JSON & Response Header Inspector',
    ],
  },
  'jwt-debugger': {
    id: 'jwt-debugger',
    name: 'JWT Encoder & Decoder',
    title: 'JWT Encoder, Decoder & Signature Verifier (HS256, RS256, ES256) | DevTools',
    description:
      'Decode, verify, and sign JSON Web Tokens 100% locally using Web Crypto. Supports HS256-512, RS256-512, PS256-512, ES256-512 PEM/JWK keys, and exp claim checks.',
    keywords: [
      'jwt decoder',
      'jwt encoder',
      'jwt debugger',
      'jwt verify',
      'hs256',
      'rs256',
      'es256',
      'json web token',
    ],
    features: [
      'Color-Coded JWT Header, Payload & Signature Inspector',
      'Bidirectional JSON <-> JWT Token Editing',
      'HMAC (HS256/384/512) & Asymmetric (RS/PS/ES) Verification',
      'In-Browser RSA & ECDSA PEM Key Pair Generator',
      'Registered Claims & Expiration Timestamp Inspector',
    ],
  },
  'character-counter': {
    id: 'character-counter',
    name: 'Character Counter',
    title: 'Online Character Counter — Words, Lines & UTF-8 Byte Size | DevTools',
    description:
      'Count characters (with and without spaces), words, lines, paragraphs, and UTF-8 byte size in real time. Supports Unicode and emojis 100% locally.',
    keywords: [
      'character counter',
      'string length counter',
      'word counter',
      'utf8 byte counter',
      'line counter',
      'text statistics',
    ],
    features: [
      'Real-Time Unicode Grapheme & UTF-16 Character Count',
      'Characters Without Spaces Counter',
      'Word, Line & Paragraph Counter',
      'UTF-8 Byte Size Calculator',
    ],
  },
  'markdown-preview': {
    id: 'markdown-preview',
    name: 'Markdown Editor & Preview',
    title: 'Online Markdown Editor & Live Preview (GFM, HTML & PDF Export) | DevTools',
    description:
      'Write GitHub Flavored Markdown with live sanitized HTML preview, formatting toolbar, README/API templates, word count, and instant .md, .html, or PDF export.',
    keywords: [
      'markdown editor',
      'markdown live preview',
      'online markdown viewer',
      'gfm preview',
      'markdown to html',
      'readme editor',
    ],
    features: [
      'Split, Editor-Only & Preview-Only View Modes',
      'GitHub Flavored Markdown (Tables, Task Lists, Code Blocks)',
      'XSS-Sanitized Live Preview & Standalone HTML Export',
      'Formatting Toolbar, Keyboard Shortcuts & Built-in Templates',
      'Word Count, Line Count & Reading Time Stats',
    ],
  },
  'php-serialize': {
    id: 'php-serialize',
    name: 'PHP Serialize / Unserialize',
    title: 'PHP Serialize & Unserialize Online — PHP to JSON Converter | DevTools',
    description:
      'Free client-side PHP unserialize() and serialize() converter. Decode PHP serialized strings to formatted JSON or encode JSON back to PHP with UTF-8 byte accuracy.',
    keywords: [
      'php unserialize',
      'php serialize',
      'php serialize to json',
      'json to php serialize',
      'unserialize online',
      'wordpress serialized data',
    ],
    features: [
      'Bidirectional PHP Serialize & Unserialize Conversion',
      'UTF-8 Byte-Length Accurate String Encoding & Decoding',
      'Sequential & Associative Array Support',
      'PHP Object (O:...) & Visibility Prefix Normalization',
      '100% Client-Side Processing with Instant Error Diagnostics',
    ],
  },
  'sql-table': {
    id: 'sql-table',
    name: 'SQL Table Viewer & Playground',
    title: 'SQL to Table Viewer & Playground — Run CREATE TABLE, INSERT & SELECT Online | DevTools',
    description:
      'Paste MySQL, PostgreSQL, or SQLite SQL to create tables and inspect data & schema 100% in-browser. Supports SELECT queries, inline row editing, and CSV/JSON/Markdown export.',
    keywords: [
      'sql to table',
      'sql table viewer',
      'online sql playground',
      'create table visualizer',
      'mysql ddl viewer',
      'sqlite wasm browser',
      'sql insert to table',
      'sql schema viewer',
    ],
    features: [
      'In-Browser SQLite WASM Execution with MySQL & PostgreSQL Compatibility',
      'Interactive Data Table with Search, Sorting, Pagination & Quick Query Bar',
      'Detailed Schema Inspector (Types, PK/FK, Unique, Auto-Increment, Indexes & Comments)',
      'Inline Cell Editing, Add/Delete Rows & Automatic SQL Statement Generation',
      'Export Data & Schema to CSV, JSON, Markdown Table, and INSERT SQL',
    ],
  },
  'timestamp-converter': {
    id: 'timestamp-converter',
    name: 'Epoch & Unix Timestamp Converter',
    title: 'Epoch & Unix Timestamp Converter — Seconds, Milliseconds, ISO 8601 | DevTools',
    description:
      'Convert Unix epoch timestamps (seconds, milliseconds, microseconds, nanoseconds) to human-readable dates and parse ISO 8601, RFC 3339, HTTP-date, or relative dates locally.',
    keywords: [
      'epoch converter',
      'unix timestamp converter',
      'timestamp to date',
      'date to timestamp',
      'milliseconds to date',
      'iso 8601 to epoch',
      'rfc 3339 converter',
      'timezone timestamp converter',
    ],
    features: [
      'Live Current Unix Epoch Clock with Pause, Copy & Unit Toggle (s / ms)',
      'Auto-Detecting Epoch to Date Conversion (Seconds, ms, µs, ns & Pre-1970)',
      'Structured Date Picker to Epoch with 24h / 12h (AM/PM) & IANA Timezone Support',
      'Free-Text Date Parser for ISO 8601, RFC 3339/5322/9557, HTTP-date, D-M-Y, M/D/Y & Relative Dates',
      '100% Client-Side Conversion with Instant Copy for All Output Formats',
    ],
  },
};

export const HOME_SEO: SeoMetaConfig = {
  title: 'DevTools — Free Online Developer Toolkit (JSON, JWT, Base64, Hash, API Tester)',
  description:
    'Fast, privacy-first online developer utilities running locally in your browser: JSON Viewer & Diff Compare, JWT Encoder/Decoder, Base64 & Image Codec, UUID & File Hash Checksum, and HTTP API Tester.',
  keywords: [
    'developer tools online',
    'json viewer',
    'json diff',
    'jwt decoder',
    'base64 image converter',
    'file checksum md5 sha256',
    'api tester',
    'uuid generator',
  ],
  canonicalUrl: `${SITE_URL}/`,
  robots: 'index, follow, max-image-preview:large, max-snippet:-1',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${SITE_URL}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        description:
          'All-in-one privacy-first developer toolkit with JSON View & Compare, Base64 File/Image Codec, UUID & File Hash Checksum, API Tester, and JWT Encoder/Decoder.',
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
      },
      {
        '@type': 'ItemList',
        itemListElement: Object.values(TOOL_SEO_ENTRIES).map((entry, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: entry.name,
          url: `${SITE_URL}/tools/${entry.id}`,
        })),
      },
    ],
  },
};

export function getSeoMetaForTool(toolId: string): SeoMetaConfig | null {
  const entry = TOOL_SEO_ENTRIES[toolId];
  if (!entry) return null;

  const canonicalUrl = `${SITE_URL}/tools/${entry.id}`;
  return {
    title: entry.title,
    description: entry.description,
    keywords: entry.keywords,
    canonicalUrl,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: entry.name,
          url: canonicalUrl,
          description: entry.description,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any',
          browserRequirements: 'Requires JavaScript',
          isPartOf: {
            '@type': 'WebSite',
            name: SITE_NAME,
            url: `${SITE_URL}/`,
          },
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          featureList: entry.features,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: SITE_NAME,
              item: `${SITE_URL}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: entry.name,
              item: canonicalUrl,
            },
          ],
        },
      ],
    },
  };
}
