# DevTools — Online Developer Toolkit

A fast, privacy-first suite of developer utilities built with React 19, TypeScript, Vite, and Tailwind CSS v4, deployed on **Cloudflare Workers**.

**Live Demo:** https://prodevkit.app

## Included Tools

- **JSON View & Compare** (`/tools/json-view`): Dual-pane JSON editor with syntax validation, interactive tree view, JSONPath query evaluator, side-by-side diff comparison, and shortlink sharing (`/s/:shareId`).
- **Base64 & URL Codec** (`/tools/base64-url`): UTF-8 safe Base64, Base64URL, URL component, and File / Image encoder & decoder with Data URI generation, image preview, and magic-byte MIME detection.
- **UUID & Hash Generator** (`/tools/uuid-hash`): Bulk UUID v4 generator and client-side MD5, SHA-1, SHA-256, SHA-384, and SHA-512 checksum calculator for text and files.
- **Character Counter** (`/tools/character-counter`): Real-time Unicode grapheme & UTF-16 character counter, non-whitespace character count, words, lines, paragraphs, and UTF-8 byte size calculator.
- **API Tester** (`/tools/api-tester`): HTTP/REST client with serverless CORS proxy (`worker/index.ts`), cURL command importer, auth helpers, and response inspector.
- **JWT Encoder & Decoder** (`/tools/jwt-debugger`): Client-side JWT decoder, signer, and signature verifier supporting `HS256-512`, `RS256-512`, `PS256-512`, and `ES256-512`.

## Tech Stack

- **Frontend**: React 19, TypeScript (`strict`), Tailwind CSS v4, Lucide Icons, CodeMirror 6 (`json-view`)
- **Build & Test**: Vite 6, Vitest 3
- **Backend / Hosting**: Cloudflare Workers + KV (`worker/index.ts`, `wrangler.jsonc`)

## Local Development

```bash
npm install
npm run dev        # Start Vite dev server
npm test           # Run Vitest unit & SEO tests
npm run build      # Typecheck (tsc -b) + production build + SEO prerender
npm run dev:worker # Build & preview with Cloudflare Wrangler
```
