export const SITE_URL = 'https://prodevkit.app';
export const SITE_NAME = 'DevKit';
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

export interface SeoMetaConfig {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: string;
  jsonLd: Record<string, unknown>;
}

export interface ToolFaqItem {
  question: string;
  answer: string;
}

export interface ToolSeoEntry {
  id: string;
  name: string;
  title: string;
  description: string;
  summary: string;
  privacyNote: string;
  keywords: string[];
  features: string[];
  useCases: string[];
  faqs: ToolFaqItem[];
}

export const TOOL_SEO_ENTRIES: Record<string, ToolSeoEntry> = {
  'json-view': {
    id: 'json-view',
    name: 'JSON View & Compare',
    title: 'JSON View & Compare — Online JSON Editor, Tree Viewer & Diff Tool | DevKit',
    description:
      'Free client-side JSON formatter, validator, interactive tree explorer, JSONPath query evaluator, side-by-side diff comparison, and shortlink sharing.',
    summary:
      'Inspect, format, auto-repair, query, and compare JSON payloads in a fast dual-pane workspace. Switch seamlessly between syntax-highlighted code, interactive tree view, table mode, and JMESPath / JSONPath queries.',
    privacyNote: '100% client-side in your browser — data is only uploaded if you click Share.',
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
      'Shortlink Sharing (/s/:id) with Automatic Expiration',
    ],
    useCases: [
      'Beautify minified API responses and fix trailing commas or unquoted keys with Auto-Repair',
      'Compare staging vs. production JSON configs side-by-side with path-level diff navigation',
      'Extract nested arrays with JSONPath or JMESPath and export structured rows to CSV',
    ],
    faqs: [
      {
        question: 'Is my JSON data sent to any server when formatting or comparing?',
        answer:
          'No. Formatting, validation, tree exploration, querying, and diff comparison run 100% locally in your browser. Data is only transmitted if you explicitly create a public shortlink via the Share button.',
      },
      {
        question: 'Can this tool repair malformed or relaxed JSON?',
        answer:
          'Yes. The built-in Auto-Repair action automatically fixes common issues like trailing commas, single quotes, unquoted object keys, and JavaScript-style comments.',
      },
      {
        question: 'How do I query nested JSON fields or export to CSV?',
        answer:
          'Switch to Query mode to run JSONPath or JMESPath expressions, or switch to Table mode on JSON arrays to filter, sort, and export directly to CSV.',
      },
    ],
  },
  'base64-url': {
    id: 'base64-url',
    name: 'Base64 & URL Codec',
    title: 'Base64, Image & URL Encoder / Decoder Online | DevKit',
    description:
      'UTF-8 safe Base64, Base64URL, URL component, and File / Image encoder & decoder with Data URI generation, image preview, and automatic MIME detection.',
    summary:
      'Encode and decode UTF-8 text, URL-safe Base64URL strings, percent-encoded URL components, and binary files or images with instant preview and Data URI snippets.',
    privacyNote: '100% client-side — files and text never leave your device.',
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
    useCases: [
      'Convert PNG, SVG, or WebP assets into inline Data URIs for HTML, CSS, or email templates',
      'Paste raw Base64 strings from API responses to preview embedded images or download PDFs',
      'Decode Base64URL JWT segments and percent-encoded query strings without UTF-8 corruption',
    ],
    faqs: [
      {
        question: 'What is the difference between Base64 and Base64URL?',
        answer:
          'Base64URL replaces "+" with "-" and "/" with "_", and typically omits "=" padding so the encoded string can be safely placed inside URLs, query parameters, and JWT tokens without percent-encoding.',
      },
      {
        question: 'How does Base64 to Image preview work without a Data URI prefix?',
        answer:
          'DevKit inspects the decoded magic bytes (file signature) to automatically detect PNG, JPEG, GIF, WebP, SVG, PDF, and other binary formats even when the "data:image/...;base64," prefix is missing.',
      },
      {
        question: 'Does this support Unicode, Vietnamese, and Emoji characters?',
        answer:
          'Yes. Text is encoded via TextEncoder/TextDecoder in UTF-8 before Base64 conversion, preventing the Latin-1 character errors common with raw window.btoa().',
      },
    ],
  },
  'uuid-hash': {
    id: 'uuid-hash',
    name: 'UUID & Hash Generator',
    title: 'UUID v4 Generator & File Hash / Checksum (MD5, SHA-256, SHA-512) | DevKit',
    description:
      'Generate bulk UUID v4 identifiers and compute MD5, SHA-1, SHA-256, SHA-384, and SHA-512 cryptographic digests for text and local files up to 100 MB.',
    summary:
      'Generate cryptographically random UUID v4 values in bulk and calculate or verify MD5, SHA-1, SHA-256, SHA-384, and SHA-512 digests for strings and local files up to 100 MB.',
    privacyNote: '100% client-side using Web Crypto API — files are never uploaded.',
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
      'Bulk UUID v4 Generator with Uppercase & Hyphen Options',
      'MD5, SHA-1, SHA-256, SHA-384, SHA-512 Text Hashing',
      'Client-Side File Checksum up to 100 MB',
      'Expected Hash / Checksum Verification',
    ],
    useCases: [
      'Verify downloaded release binaries or installers against published SHA-256 checksums',
      'Generate batches of RFC 4122 UUID v4 IDs for database seeds, fixtures, or test payloads',
      'Compare MD5 or SHA-512 hashes of configuration text or build artifacts offline',
    ],
    faqs: [
      {
        question: 'Are generated UUID v4 identifiers cryptographically random?',
        answer:
          'Yes. UUIDs are generated using the browser crypto.randomUUID() / crypto.getRandomValues() CSPRNG rather than Math.random().',
      },
      {
        question: 'Are local files uploaded when computing SHA-256 or MD5 checksums?',
        answer:
          'No. Files up to 100 MB are read and hashed directly inside your browser using ArrayBuffer and Web Crypto, so sensitive files stay completely private.',
      },
      {
        question: 'How do I verify an expected checksum?',
        answer:
          'Paste the expected MD5 or SHA-256 hex digest into the verification field to get an instant case-insensitive match or mismatch badge.',
      },
    ],
  },
  'api-tester': {
    id: 'api-tester',
    name: 'API Tester',
    title: 'Online HTTP & REST API Tester with cURL Import | DevKit',
    description:
      'Test REST APIs online via serverless proxy to bypass CORS, paste cURL commands to auto-fill headers and JSON body, inspect responses, and share requests.',
    summary:
      'Send HTTP/REST requests from your browser without installing desktop clients or signing in. Paste a cURL command to auto-populate method, headers, auth, and body, bypass browser CORS via the serverless proxy, and share reproducible requests via shortlink.',
    privacyNote: 'Proxied requests pass through the DevKit Cloudflare Worker without logging payloads; shared links strip secrets by default.',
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
      'Pretty JSON Inspector & Shareable Request Links (/r/:id)',
    ],
    useCases: [
      'Paste a cURL command copied from Chrome DevTools or API docs and run it immediately',
      'Reproduce a backend bug and send teammates a single /r/:id link to replay the exact request',
      'Inspect HTTP status codes, response latency, headers, and formatted JSON without Postman login',
    ],
    faqs: [
      {
        question: 'Why does API Tester use a serverless proxy?',
        answer:
          'Browsers block cross-origin requests to APIs that do not send CORS headers. Routing requests through the DevKit Cloudflare Worker proxy lets you test public REST endpoints directly from the browser.',
      },
      {
        question: 'Can I paste a cURL command directly into the URL bar?',
        answer:
          'Yes. Pasting a cURL command automatically extracts the HTTP method, URL, headers, query parameters, and JSON/form request body.',
      },
      {
        question: 'Are my Authorization tokens included when I share a request link?',
        answer:
          'No by default. Sensitive headers and auth credentials are excluded from shared /r/:id links unless you explicitly opt in.',
      },
    ],
  },
  'jwt-debugger': {
    id: 'jwt-debugger',
    name: 'JWT Encoder & Decoder',
    title: 'JWT Encoder, Decoder & Signature Verifier (HS256, RS256, ES256) | DevKit',
    description:
      'Decode, verify, and sign JSON Web Tokens 100% locally using Web Crypto. Supports HS256-512, RS256-512, PS256-512, ES256-512 PEM/JWK keys, and exp claim checks.',
    summary:
      'Inspect JWT headers, payloads, and registered timestamp claims (iat, nbf, exp) in real time, verify HMAC or RSA/ECDSA signatures, and generate fresh signed tokens locally using Web Crypto.',
    privacyNote: '100% client-side — tokens, secrets, and private keys never leave your browser.',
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
    useCases: [
      'Decode Bearer tokens from OAuth2, Auth0, Cognito, or Supabase to check roles and expiry times',
      'Verify RS256 / ES256 signatures against a public PEM or JWK key locally without leaking tokens',
      'Generate test RSA/ECDSA key pairs and sign mock JWTs for local backend integration tests',
    ],
    faqs: [
      {
        question: 'Is it safe to paste production JWTs or private keys here?',
        answer:
          'Decoding and cryptographic signing/verification run 100% locally via the browser Web Crypto API with zero network calls. Still, avoid sharing production secrets or private keys externally.',
      },
      {
        question: 'Which JWT signing algorithms are supported?',
        answer:
          'DevKit supports symmetric HMAC (HS256, HS384, HS512) as well as asymmetric RSA PKCS#1 (RS256, RS384, RS512), RSA-PSS (PS256, PS384, PS512), and ECDSA (ES256, ES384, ES512) with PEM or JWK keys.',
      },
      {
        question: 'Can I edit the JSON payload and re-sign the token?',
        answer:
          'Yes. Editing the header or payload JSON automatically re-encodes and re-signs the JWT whenever a valid secret or private key is provided.',
      },
    ],
  },
  'character-counter': {
    id: 'character-counter',
    name: 'Character Counter',
    title: 'Online Character Counter — Words, Lines & UTF-8 Byte Size | DevKit',
    description:
      'Count characters (with and without spaces), words, lines, paragraphs, and UTF-8 byte size in real time. Supports Unicode and emojis 100% locally.',
    summary:
      'Measure exact grapheme character counts, UTF-16 code units, UTF-8 byte sizes, words, lines, and paragraphs in real time — built for developers working with database column limits, SMS/SEO lengths, and Unicode text.',
    privacyNote: '100% client-side — text stays entirely in your browser.',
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
    useCases: [
      'Check exact UTF-8 byte length for VARCHAR, Redis keys, or HTTP header limits with multibyte characters',
      'Validate SEO meta title (50–60 chars) and meta description (140–160 chars) lengths',
      'Count lines and words in logs, CSV snippets, or commit messages instantly',
    ],
    faqs: [
      {
        question: 'Why does UTF-8 byte size differ from character count?',
        answer:
          'ASCII characters take 1 byte in UTF-8, while accented Latin/Vietnamese characters take 2–3 bytes and emojis often take 4 or more bytes. DevKit displays both character count and exact UTF-8 byte size.',
      },
      {
        question: 'How are emojis and combined Unicode characters counted?',
        answer:
          'DevKit uses Intl.Segmenter grapheme segmentation where available so multi-codepoint emojis (like flags or family emojis) are counted accurately as single visual characters alongside UTF-16 length.',
      },
      {
        question: 'Is there a text length limit?',
        answer:
          'No hard server limit — everything runs locally in your browser memory and updates instantaneously.',
      },
    ],
  },
  'markdown-preview': {
    id: 'markdown-preview',
    name: 'Markdown Editor & Preview',
    title: 'Online Markdown Editor & Live Preview (GFM, HTML & PDF Export) | DevKit',
    description:
      'Write GitHub Flavored Markdown with live sanitized HTML preview, formatting toolbar, README/API templates, word count, shortlink sharing, and HTML/PDF export.',
    summary:
      'Draft GitHub Flavored Markdown (tables, task lists, fenced code blocks) with side-by-side live preview, XSS-sanitized HTML export, print-ready PDF export, and shareable /m/:id shortlinks.',
    privacyNote: '100% client-side — Markdown is only uploaded if you click Share.',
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
      'Shortlink Sharing (/m/:id), Word Count & Reading Time Stats',
    ],
    useCases: [
      'Draft and preview GitHub README.md files, pull request descriptions, or changelogs',
      'Convert Markdown documentation into a clean standalone HTML file or printable PDF',
      'Share rendered technical specs or notes with teammates via a single /m/:id link',
    ],
    faqs: [
      {
        question: 'Does this editor support GitHub Flavored Markdown (GFM)?',
        answer:
          'Yes. Tables, task list checkboxes, strikethrough, autolinks, and fenced code blocks are all rendered in real time.',
      },
      {
        question: 'Is the rendered HTML preview safe from XSS?',
        answer:
          'Yes. All rendered HTML is sanitized with DOMPurify before being injected into the preview pane or exported.',
      },
      {
        question: 'How can I export my Markdown to PDF or HTML?',
        answer:
          'Use the toolbar export actions to download raw .md, a standalone styled .html file, or trigger a clean print-to-PDF layout.',
      },
    ],
  },
  'php-serialize': {
    id: 'php-serialize',
    name: 'PHP Serialize / Unserialize',
    title: 'PHP Serialize & Unserialize Online — PHP to JSON Converter | DevKit',
    description:
      'Free client-side PHP unserialize() and serialize() converter. Decode PHP serialized strings to formatted JSON or encode JSON back to PHP with UTF-8 byte accuracy.',
    summary:
      'Convert PHP serialize() payloads (WordPress options, Laravel cache/session values, Magento data) to readable JSON and back with accurate UTF-8 byte lengths — 100% locally in JavaScript without executing PHP code.',
    privacyNote: '100% client-side pure parser — safe against PHP object injection vulnerabilities.',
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
    useCases: [
      'Inspect and edit WordPress wp_options or wp_postmeta serialized values safely',
      'Debug Laravel or Symfony Redis/database cached PHP payloads by viewing them as JSON',
      'Fix broken string byte-length counts after editing UTF-8 text inside serialized PHP strings',
    ],
    faqs: [
      {
        question: 'Why does PHP serialize() break when editing UTF-8 text manually?',
        answer:
          'PHP serialize() prefixes every string with its exact UTF-8 byte length (e.g. s:8:"DevTools";), not its character count. DevKit computes UTF-8 byte lengths automatically when encoding or decoding.',
      },
      {
        question: 'Is unserializing untrusted PHP strings safe here?',
        answer:
          'Yes. DevKit parses the serialized format purely in client-side TypeScript without invoking a PHP runtime, so PHP magic methods (__wakeup, __destruct) are never executed.',
      },
      {
        question: 'Does it handle PHP objects and protected/private properties?',
        answer:
          'Yes. PHP object representations (O:...) and null-byte property visibility prefixes are parsed cleanly into structured JSON.',
      },
    ],
  },
  'sql-table': {
    id: 'sql-table',
    name: 'SQL Table Viewer & Playground',
    title: 'SQL to Table Viewer & Playground — Run CREATE TABLE, INSERT & SELECT Online | DevKit',
    description:
      'Paste MySQL, PostgreSQL, or SQLite SQL to create tables and inspect data & schema 100% in-browser. Supports SELECT queries, inline row editing, and CSV/JSON/Markdown export.',
    summary:
      'Paste CREATE TABLE and INSERT SQL statements from MySQL, PostgreSQL, or SQLite to build an interactive in-browser database powered by SQLite WASM. Inspect column schemas, edit rows inline, run SELECT queries, and export to CSV, JSON, Markdown, or SQL.',
    privacyNote: '100% client-side via SQLite WASM — your SQL dumps and schemas never leave your browser.',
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
    useCases: [
      'Paste a MySQL or PostgreSQL CREATE TABLE dump to visualize columns, keys, indexes, and comments',
      'Turn raw SQL INSERT statements into a searchable, sortable table or Markdown table for docs',
      'Prototype SELECT / JOIN / GROUP BY queries locally without spinning up Docker or a database server',
    ],
    faqs: [
      {
        question: 'Can I paste MySQL or PostgreSQL CREATE TABLE statements?',
        answer:
          'Yes. DevKit automatically translates common MySQL and PostgreSQL syntax (AUTO_INCREMENT, SERIAL, ENGINE/CHARSET, inline COMMENT, ENUM, JSONB, backticks) into SQLite-compatible DDL while preserving original metadata in the Schema Inspector.',
      },
      {
        question: 'Does SQL Table Viewer require a backend database?',
        answer:
          'No. It runs a real SQLite engine compiled to WebAssembly (sql.js) directly in your browser tab, so it even works offline once loaded.',
      },
      {
        question: 'What export formats are supported?',
        answer:
          'You can export any table or query result to CSV, formatted JSON, GitHub Flavored Markdown tables, or regenerated INSERT SQL statements.',
      },
    ],
  },
  'timestamp-converter': {
    id: 'timestamp-converter',
    name: 'Epoch & Unix Timestamp Converter',
    title: 'Epoch & Unix Timestamp Converter — Seconds, Milliseconds, ISO 8601 | DevKit',
    description:
      'Convert Unix epoch timestamps (seconds, milliseconds, microseconds, nanoseconds) to human-readable dates and parse ISO 8601, RFC 3339, HTTP-date, or relative dates locally.',
    summary:
      'Convert Unix epoch values in seconds, milliseconds, microseconds, or nanoseconds into UTC and any IANA timezone, or parse human-readable ISO 8601, RFC 3339/5322/9557, and relative dates back to epoch timestamps.',
    privacyNote: '100% client-side using standard Intl timezone data.',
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
    useCases: [
      'Convert JWT exp/iat claims, Stripe webhook timestamps, or database epoch columns to local time',
      'Auto-detect whether a numeric timestamp is in seconds (10 digits), milliseconds (13 digits), or microseconds (16 digits)',
      'Convert dates across IANA timezones (UTC, Asia/Ho_Chi_Minh, America/New_York, Europe/London)',
    ],
    faqs: [
      {
        question: 'How does auto-detection tell seconds apart from milliseconds or nanoseconds?',
        answer:
          'DevKit checks the digit magnitude of the input number (10 digits for seconds, 13 for milliseconds, 16 for microseconds, 19 for nanoseconds) and also lets you override the unit manually.',
      },
      {
        question: 'Are negative timestamps before January 1, 1970 supported?',
        answer:
          'Yes. Negative Unix epoch values are converted accurately to pre-1970 dates in both UTC and your selected timezone.',
      },
      {
        question: 'What date string formats can the free-text parser understand?',
        answer:
          'It parses ISO 8601, RFC 3339, RFC 5322 / HTTP-date, RFC 9557, common YYYY-MM-DD / D-M-Y / M/D/Y strings, and relative expressions like "2 hours ago" or "in 7 days".',
      },
    ],
  },
};

export const HOME_SEO: SeoMetaConfig = {
  title: 'DevKit — Free Online Developer Toolkit (JSON, SQL, JWT, Base64, API Tester)',
  description:
    'Fast, privacy-first online developer utilities running locally in your browser: JSON Viewer & Diff, SQL Table Playground, JWT Debugger, Base64 Codec, API Tester, Markdown, PHP Serialize & Timestamp Converter.',
  keywords: [
    'developer tools online',
    'devkit',
    'json viewer',
    'json diff',
    'sql table viewer',
    'jwt decoder',
    'base64 image converter',
    'file checksum md5 sha256',
    'api tester',
    'php unserialize',
    'unix timestamp converter',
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
          'All-in-one privacy-first developer toolkit with JSON View & Compare, SQL Table Viewer, JWT Debugger, API Tester, Base64 File/Image Codec, UUID & File Hash Checksum, Markdown Preview, PHP Serialize, Character Counter, and Unix Timestamp Converter.',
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
        {
          '@type': 'FAQPage',
          mainEntity: entry.faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        },
      ],
    },
  };
}
