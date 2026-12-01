# JSON View — Web JSON Editor

A fast, 100% client-side JSON editor built with React, TypeScript, Vite, Tailwind CSS, and CodeMirror 6. Designed for zero-backend deployment on **Cloudflare Pages (Free Tier)**.

## Features
- **Format & Transform**: Beautify (2 spaces, 4 spaces, tab), Minify, Sort Keys (recursive A-Z), Escape/Unescape JSON strings.
- **Code Editor**: Syntax highlighting, inline JSON linting with line/column error reporting, code folding, bracket matching, search/replace, and drag-and-drop `.json` file import.
- **Interactive Tree View**: Expand/Collapse all, double-click to edit values or rename keys, add/delete nodes with two-way sync to the code editor, and one-click Copy JSONPath.
- **Live Filter & JSONPath Query**: Filter the tree by key, value, or type (`object`, `array`, `string`, `number`, `boolean`, `null`), and run JSONPath queries (e.g. `$.store.books[?(@.price < 35)].title`).
- **Privacy-First**: Everything runs in your browser and auto-saves locally via `localStorage`.

## Local Development
```bash
npm install
npm run dev
npm run test
npm run build
```

## Deploy on Cloudflare Pages via GitHub (Free Tier)
1. Push this repository to GitHub.
2. Open **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select your GitHub repository and configure the build settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Click **Save and Deploy**. Every push to `main` will automatically build and deploy to Cloudflare's global edge network.
