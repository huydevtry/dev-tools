# AGENTS.md — DevTools Integration Rules & Skill Guide

This file defines the architecture rules, coding conventions, and step-by-step workflow (skill) for AI assistants integrating new developer tools or features into **DevTools**.

---

## 1. Project Overview & Tech Stack

- **Framework**: React 19 + TypeScript (`strict` mode via `tsc -b`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with class-based dark mode (`dark:` variant)
- **Icons**: `lucide-react`
- **Build & Test**: Vite 6 + Vitest 3
- **Hosting / Backend**: Cloudflare Workers + KV (`worker/index.ts`, `wrangler.jsonc`)

### Directory Structure

```text
src/
├── core/
│   ├── types/tool.ts          # ToolDefinition, ToolCategoryMeta, ToolComponentProps
│   ├── context/
│   │   ├── ThemeContext.tsx   # useTheme() -> { theme, setTheme, toggleTheme }
│   │   └── WorkspaceContext.tsx # Favorites, recent tools, sidebar & command palette state
│   ├── hooks/                 # useLocalStorage, useClipboard, useKeyboardShortcut
│   ├── seo/                   # Centralized SEO metadata, JSON-LD & client head sync
│   └── router.tsx             # History API router (/, /tools/:toolId, /s/:shareId)
├── components/
│   ├── ui/                    # Shared UI primitives (CopyButton, ResizableSplitPane, OpenInJsonViewerButton)
│   └── shell/                 # AppShell, Header, Sidebar, CommandPalette, DashboardPage
└── tools/
    ├── registry.ts            # Central tool registry & categories
    ├── _template/index.tsx    # Starter boilerplate for new tools
    ├── json-view/             # Dual-pane JSON editor, tree, query, diff, /s/:id share
    ├── base64-url/            # Base64 / Base64URL / URL & File/Image codec
    ├── uuid-hash/             # UUID v4 & Text/File MD5 + Web Crypto hash generator
    ├── api-tester/            # Serverless proxy REST API tester & cURL importer
    ├── jwt-debugger/          # Client-side JWT encoder, decoder & signature verifier
    ├── character-counter/     # Real-time character, word, line & UTF-8 byte counter
    ├── markdown-preview/      # GFM Markdown editor, live preview & /m/:id share
    ├── php-serialize/         # Bidirectional PHP serialize() <-> JSON converter
    └── sql-table/             # Client-side SQLite WASM table & schema viewer (MySQL/PG compatible)
```

---

## 2. Rules for AI Assistants

### Architecture & Isolation
1. **Self-Contained Tool Modules**: Every new tool MUST live in its own directory under `src/tools/<tool-id>/` (kebab-case `tool-id`, matching `^[a-z0-9-]+$`). Keep tool-specific components, utilities, and unit tests inside `src/tools/<tool-id>/`.
2. **Always Lazy-Load Tools**: Register tools in `src/tools/registry.ts` using `React.lazy(() => import('./<tool-id>'))`. Never statically import tool components into `registry.ts`, `AppShell.tsx`, or `DashboardPage.tsx`.
3. **Export Both Named & Default**: Every `src/tools/<tool-id>/index.tsx` MUST export a `default` React component accepting `ToolComponentProps` (`{ routeParam?: string }`) so `React.lazy()` works cleanly.
4. **Do Not Break Existing Routes & Storage**:
   - Preserve existing shortlink routes (`/s/:shareId` → `json-view`, `/m/:shareId` → `markdown-preview`, `/r/:shareId` → `api-tester`) in `src/core/router.tsx`.
   - Preserve existing `localStorage` keys (`json-view:*`, `devtools:*`).
   - For new tools that persist state, namespace keys as `<tool-id>:<key>`.

### Technology Flexibility & Backend Strategy
5. **Client-Side When Possible, Backend When Needed**:
   - Prefer running pure data/text/crypto tools locally in the browser (`TextEncoder`, `crypto.subtle`, Web Workers, WASM, or client-side libraries) for instant speed and privacy.
   - Be flexible with technology choices: if a feature requires or significantly benefits from specialized libraries, WebAssembly, or server-side capabilities, recommend and use the best-fit stack.
6. **Proposing a Backend Implementation**:
   - Whenever a requested feature cannot run purely in the browser (e.g., CORS-restricted API/header inspection, DNS/WHOIS/SSL checks, webhook/mock server, persistent sharing, OAuth, or heavy server-side processing), **always propose a concrete backend implementation plan** before or alongside coding:
     - **Default Serverless Option**: Extend `worker/index.ts` (Cloudflare Workers) under `/api/<feature>/*` (already configured in `wrangler.jsonc` via `run_worker_first: ["/api/*"]`), using Cloudflare KV (`SHARED_JSON` or new bindings), D1, or R2 as needed.
     - **Alternative / Dedicated Backend**: If Cloudflare Workers has runtime limits for the task (e.g., raw TCP/UDP sockets, long-running jobs, heavy binaries), propose an external/companion API service (Node.js/Bun/Python/Go) and how the frontend integrates with it.
     - Include API contract, storage/TTL, validation, rate-limiting/security notes, and Worker unit tests (`worker/__tests__/`).
7. **Heavy Dependencies**: If a tool requires a large library (e.g., CodeMirror, YAML/SQL parsers, WASM), isolate it inside that tool's lazy-loaded module and consider adding a `manualChunks` entry in `vite.config.ts` if needed.

### UI, UX & Styling
8. **Minimalist Workspace-First Layout & Shared Primitives**:
   - **No Page-Level Tool Header Banner**: Do NOT render large title/description header banners inside tools. Maximize viewport space for editors, tables, and output panes; place essential controls into a single compact toolbar row (or inside an existing editor/request bar).
   - Use `<CopyButton value={...} />` from `src/components/ui/CopyButton.tsx` instead of reimplementing copy buttons.
   - Use `<ResizableSplitPane />` and `<OpenInJsonViewerButton />` from `src/components/ui/` where applicable.
   - Use `useTheme()`, `useLocalStorage()`, `useClipboard()`, and `useKeyboardShortcut()` from `src/core/`.
9. **Full-Height Layout & Dark/Light Support**:
   - Root container of each tool should use `flex h-full flex-col overflow-hidden` so it fits cleanly inside `AppShell`.
   - Always style for both light and dark themes using Tailwind classes (e.g., `bg-white dark:bg-slate-900`, `border-slate-200 dark:border-slate-800`, `text-slate-900 dark:text-slate-100`).
10. **Empty Default Input**: Always initialize tool input fields as empty (`''`) by default instead of pre-filling sample data (optional sample/template buttons may be provided for explicit user action).
11. **Error Handling**: Never crash on invalid user input (malformed JSON, invalid Base64, bad Regex, etc.). Catch errors gracefully and display clear inline error messages.

### SEO & Semantic HTML
12. **Per-Tool SEO Metadata**: Every tool registered in `src/tools/registry.ts` MUST have a corresponding entry in `TOOL_SEO_ENTRIES` inside `src/core/seo/metadata.ts` (`title`, `description`, `keywords`, `features`).
    - `vite.config.ts` (`seoPrerenderPlugin`) reads `TOOL_SEO_ENTRIES` at build time to emit static `dist/tools/<tool-id>.html` files (with per-tool `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph / Twitter tags, JSON-LD `WebApplication` + `BreadcrumbList`, and `<noscript>` fallback) plus `dist/sitemap.xml`.
    - `src/core/seo/useSeoMeta.ts` keeps `<head>` synchronized during SPA navigation and enforces `noindex, nofollow` on shared link routes (`/s/:shareId`, `/m/:shareId`, `/r/:shareId`) and `not-found` routes.
    - Keep `public/robots.txt` disallowing `/api/` and all shortlink prefixes (`/s/`, `/m/`, `/r/`, etc.), and keep `index.html`, `public/manifest.webmanifest`, and `public/og-image.svg` aligned when major tools are added.
13. **Crawlable Links & Heading Hierarchy**:
    - Use semantic `<a href="/tools/<tool-id>">` links for route navigation (avoid `<div role="button">` for page navigation), while preserving modifier-key new-tab behavior.
    - Keep one `<h1>` per page (`<h1 className="sr-only">Tool Name</h1>` in minimalist tool views; `DashboardPage` renders a visible `<h1>` for `/`).

### Quality & Verification
14. **Pure Logic + Unit Tests**: Extract non-trivial parsing, encoding, formatting, or diffing logic into pure functions under `src/tools/<tool-id>/utils/` and write Vitest unit tests in `__tests__/`.
15. **Dependency & Dead-Code Hygiene**: Always audit and clean up unused npm packages in `package.json`, dead components/utilities, and unused imports—especially after refactoring or removing features—to keep bundle size and install footprint minimal. Also ensure heavy secondary views or libraries are lazy-loaded rather than eagerly bundled into initial tool chunks.
16. **Mandatory Checks**: Before finishing any change, run:
    - `npm test` (all Vitest suites, including `src/core/seo/__tests__/metadata.test.ts`, must pass)
    - `npm run build` (`tsc -b && vite build` must pass with zero TypeScript or bundler errors)

---

## 3. Skill: How to Add a New Developer Tool

Follow these steps whenever asked to add a new tool (e.g., *JWT Debugger*, *Regex Tester*, *Timestamp Converter*, *JSON ↔ YAML*):

### Step 1: Choose `tool-id` and Category
- Pick a URL-safe kebab-case ID (e.g., `jwt-debugger`, `regex-tester`, `timestamp-converter`).
- Check `TOOL_CATEGORIES` in `src/tools/registry.ts` (`data`, `encoding`, `generators`, `text`, `web`). Reuse an existing category or add a new `ToolCategoryId` in `src/core/types/tool.ts` and `TOOL_CATEGORIES` in `src/tools/registry.ts`.

### Step 2: Create Tool Module (`src/tools/<tool-id>/index.tsx`)
Copy the structure from `src/tools/_template/index.tsx`:

```tsx
import { useState } from 'react';
import { CopyButton } from '../../components/ui/CopyButton';
import type { ToolComponentProps } from '../../core/types/tool';

export function MyNewTool(_props: ToolComponentProps) {
  const [input, setInput] = useState('');

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <h1 className="sr-only">My New Tool</h1>

      <div className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
        <CopyButton value={input} />
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Tool UI */}
      </div>
    </div>
  );
}

export default MyNewTool;
```

### Step 3: Register in `src/tools/registry.ts`
Add an entry to the `TOOLS` array:

```ts
{
  id: 'my-new-tool',
  name: 'My New Tool',
  shortName: 'My Tool', // Optional shorter label for sidebar
  description: 'Concise description shown on Dashboard and Command Palette.',
  category: 'web',
  keywords: ['keyword1', 'keyword2', 'alias'], // Used by search & Cmd+K
  icon: Wrench,
  badge: 'new', // Optional: 'new' | 'beta' | 'popular'
  component: lazy(() => import('./my-new-tool')),
}
```

Once registered, the tool automatically appears in:
- Sidebar navigation (grouped by category)
- Dashboard (`/`) cards, search, Favorites, and Recently Used
- Command Palette (`⌘K` / `Ctrl+K`)
- Client route `/tools/<tool-id>` with automatic `document.title` updates

### Step 4: Add SEO Metadata (`src/core/seo/metadata.ts`)
Add a matching entry to `TOOL_SEO_ENTRIES` so build-time prerendering, `sitemap.xml`, social cards, JSON-LD, and SPA navigation stay in sync:

```ts
'my-new-tool': {
  id: 'my-new-tool',
  name: 'My New Tool',
  title: 'My New Tool — Concise SEO Title | DevTools',
  description: 'Clear 140–160 character summary for search engines and social previews.',
  keywords: ['keyword1', 'keyword2', 'keyword3', 'keyword4'],
  features: ['Feature 1', 'Feature 2'],
},
```

### Step 5: Add Unit Tests & Verify
1. Add unit tests for pure utility functions in `src/tools/<tool-id>/utils/__tests__/*.test.ts`.
2. Run `npm test && npm run build` and confirm all tests (including `src/core/seo/__tests__/metadata.test.ts`) pass, Vite emits a separate lazy chunk for the new tool, and `dist/tools/<tool-id>.html` + `dist/sitemap.xml` are generated.

---

## 4. Skill: How to Add Shortlink Sharing to a Tool

Follow these steps whenever asked to add shortlink sharing (like `/s/:id`, `/m/:id`, `/r/:id`) to an existing or new tool, reusing the unified `/api/share` Cloudflare Worker + KV backend (`worker/index.ts`):

### Step 1: Extend the Worker Share API (`worker/index.ts`)
1. Add the tool ID to `ShareToolId` (e.g., `'json-view' | 'markdown-preview' | 'api-tester' | '<tool-id>'`).
2. Enforce an appropriate payload size limit in `handleCreateShare` (e.g., `200_000` bytes for text/config payloads, `1_000_000` max).
3. Update `sanitizePane` default title for the tool and return a unique single-letter shortlink prefix in `url` (e.g., `/${prefix}/${id}`).
4. Add `POST /api/share` and `GET /api/share/:id` tests in `worker/__tests__/index.test.ts`.

### Step 2: Register Shortlink Route, SEO & Robots
1. **Router (`src/core/router.tsx`)**: Match `^\/<prefix>\/([A-Za-z0-9]{6,12})$` in `parseRoute` and return `{ view: 'tool', toolId: '<tool-id>', routeParam: match[1] }`. Add a test case in `src/core/__tests__/router.test.ts`.
2. **SEO (`src/core/seo/useSeoMeta.ts`)**: Handle `route.toolId === '<tool-id>'` inside `if (route.view === 'tool' && route.routeParam)` so shared links get a descriptive `<title>`, `noindex, nofollow` robots meta, and canonical URL pointing to `/tools/<tool-id>`.
3. **Robots (`public/robots.txt`)**: Add `Disallow: /<prefix>/`.

### Step 3: Create Share Utilities (`src/tools/<tool-id>/utils/shareApi.ts`)
- Extract pure `serialize*` / `parse*`, `derive*Title`, and `extract*ShareIdFromPath` functions so they can be unit-tested in `src/tools/<tool-id>/utils/__tests__/shareApi.test.ts`.
- **Security**: Exclude sensitive credentials/secrets (tokens, passwords, API keys) by default unless the user explicitly opts in.
- Implement `create*ShareLink` (`POST /api/share` with `tool: '<tool-id>'`, `type: 'single'`) and `fetchShared*` (`GET /api/share/:id`).

### Step 4: Build a Lazy-Loaded Share Modal (`src/tools/<tool-id>/components/*ShareModal.tsx`)
- Lazy-load the modal in the tool's `index.tsx` via `React.lazy(...)` + `<Suspense fallback={null}>` so it is emitted as a separate chunk.
- **Mandatory Public Link Warning**: Always include the standard amber warning banner at the top of the modal body (matching `ShareModal.tsx`, `MarkdownShareModal.tsx`, and `ApiShareModal.tsx`):
  - `AlertTriangle` icon + **"Public Link Warning"** heading
  - Copy explaining that shared data is stored publicly and anyone with the link can view it, advising against including passwords, API keys, tokens, or sensitive information.
- Include title input, TTL selector (`1 day`, `7 days (Recommended)`, `30 days (Max)`), payload size vs. limit indicator, and Copy / Open link actions for the generated URL.

### Step 5: Wire Into the Tool (`src/tools/<tool-id>/index.tsx`)
1. Accept `{ routeParam: initialShareId }: ToolComponentProps`.
2. Add a **Share** button (`Share2` icon) in the tool's compact toolbar (disabled when input/target is empty).
3. Fetch and hydrate state in a `useEffect` when `initialShareId` is set, and show a dismissible status banner (`/<prefix>/:id`) that resets to `/tools/<tool-id>` via `navigateToTool('<tool-id>', { replace: true })` when dismissed.

### Step 6: Verify
Run `npm test && npm run build` and confirm all Vitest suites pass and the modal is code-split into its own chunk.
