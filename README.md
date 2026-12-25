# DevKit — Privacy-First Online Developer Toolkit

[![CI](https://github.com/huydevtry/dev-tools/actions/workflows/ci.yml/badge.svg)](https://github.com/huydevtry/dev-tools/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live-prodevkit.app-0ea5e9)](https://prodevkit.app)

A fast, ad-free, privacy-first suite of developer utilities that runs **100% locally in your browser** (with an optional Cloudflare Workers backend for shortlink sharing and CORS-free API testing).

**Live App:** [https://prodevkit.app](https://prodevkit.app)

---

## Included Tools

| Tool | Route | Highlights |
| --- | --- | --- |
| **JSON View & Compare** | `/tools/json-view` | Dual-pane editor, auto-repair, interactive tree & table view (CSV import/export), JSONPath/JMESPath query, side-by-side diff, and shortlink sharing (`/s/:id`) |
| **SQL Table Viewer & Playground** | `/tools/sql-table` | Run `CREATE TABLE`, `INSERT`, and `SELECT` in-browser via SQLite WASM (with MySQL & PostgreSQL compatibility), inspect schema, edit rows inline, and export CSV/JSON/Markdown/SQL |
| **API Tester** | `/tools/api-tester` | Send HTTP/REST requests via serverless CORS proxy, paste cURL to auto-fill, inspect headers & JSON responses, and share requests (`/r/:id`) |
| **JWT Encoder & Decoder** | `/tools/jwt-debugger` | Decode, sign, and verify JWTs locally with Web Crypto (`HS256-512`, `RS256-512`, `PS256-512`, `ES256-512`), PEM/JWK key pair generator, and claims inspector |
| **Base64 & URL Codec** | `/tools/base64-url` | UTF-8 safe Base64, Base64URL, URL percent-encoding, and File/Image to Data URI with image preview & magic-byte MIME detection |
| **UUID & Hash Generator** | `/tools/uuid-hash` | Bulk UUID v4 generator and client-side MD5, SHA-1, SHA-256, SHA-384, SHA-512 checksums for text and local files (up to 100 MB) |
| **Markdown Editor & Preview** | `/tools/markdown-preview` | GitHub Flavored Markdown editor with sanitized live preview, templates, HTML/PDF export, and shortlink sharing (`/m/:id`) |
| **PHP Serialize / Unserialize** | `/tools/php-serialize` | Bidirectional PHP `serialize()` ↔ JSON converter with UTF-8 byte-length accuracy and PHP object support |
| **Epoch & Unix Timestamp** | `/tools/timestamp-converter` | Live Unix clock, auto-detecting `s`/`ms`/`µs`/`ns` conversion, and ISO 8601 / RFC 3339 / RFC 5322 / relative date parser across IANA timezones |
| **Character Counter** | `/tools/character-counter` | Real-time Unicode grapheme, UTF-16, word, line, paragraph, and UTF-8 byte counter |

---

## Privacy & Architecture

- **Local-first by default**: Parsing, formatting, hashing, JWT signing/verification, SQLite WASM execution, and encoding all happen inside your browser—nothing is sent to a server.
- **Opt-in server features**: Only explicit actions use the Cloudflare Worker (`worker/index.ts`):
  - **Shortlink sharing** (`/api/share` → Cloudflare KV with user-selected TTL: 1d / 7d / 30d).
  - **API Tester CORS proxy** (`/api/proxy` → forwards HTTP requests you initiate).
- **Offline PWA**: Built with a Service Worker and web manifest so tools work offline once cached.

### Tech Stack

- **Frontend**: React 19, TypeScript (`strict`), Tailwind CSS v4, Lucide Icons, CodeMirror 6, `sql.js` (SQLite WASM)
- **Backend (Optional)**: Cloudflare Workers + Cloudflare KV
- **Build & Test**: Vite 6, Vitest 3

---

## Local Development

### Prerequisites

- Node.js 20+ and npm

### Setup & Commands

```bash
git clone https://github.com/huydevtry/dev-tools.git
cd dev-tools
npm install

npm run dev        # Start Vite dev server (includes local /api/proxy middleware)
npm test           # Run Vitest unit, worker, and SEO tests
npm run build      # Typecheck (tsc -b) + production bundle + SEO prerender
```

To run the full app including the Cloudflare Worker locally:

```bash
npm run dev:worker
```

---

## Self-Hosting on Cloudflare Workers

1. Copy the example Wrangler config and create a Cloudflare KV namespace:
   ```bash
   cp wrangler.example.jsonc wrangler.jsonc
   npx wrangler kv namespace create SHARED_JSON
   ```
2. Replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` in `wrangler.jsonc` with the ID returned by Wrangler.
3. *(Optional)* Copy `.env.example` to `.env` if you want to configure Cloudflare Web Analytics or Google Search Console verification.
4. Build and deploy:
   ```bash
   npm run deploy
   ```

---

## Contributing

Contributions, bug reports, and new tool ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

To report a security vulnerability, please see [SECURITY.md](SECURITY.md).

## License

This project is licensed under the [MIT License](LICENSE).
