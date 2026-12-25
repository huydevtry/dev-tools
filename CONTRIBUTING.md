# Contributing to DevKit

Thank you for your interest in contributing to **DevKit** (`prodevkit.app`)! Whether you're fixing a bug, improving documentation, or adding a brand-new developer tool, we'd love your help.

---

## Getting Started

1. Fork the repository and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/dev-tools.git
   cd dev-tools
   npm install
   ```
2. Create a feature or fix branch from `main`:
   ```bash
   git checkout -b feat/my-new-tool
   ```
3. Start the local dev server:
   ```bash
   npm run dev
   ```

---

## Adding a New Tool

DevKit uses a modular, lazy-loaded architecture so each tool stays isolated and fast:

1. **Create a self-contained directory** under `src/tools/<tool-id>/` (kebab-case, e.g., `regex-tester`). You can start from `src/tools/_template/index.tsx`.
2. **Export both named and default components** accepting `ToolComponentProps` (`{ routeParam?: string }`).
3. **Register the tool** in `src/tools/registry.ts` using `React.lazy(...)` (never statically import tool modules).
4. **Add SEO metadata** in `src/core/seo/metadata.ts` (`TOOL_SEO_ENTRIES`) so build-time prerendering and `sitemap.xml` stay in sync.
5. **Write unit tests** for pure utilities under `src/tools/<tool-id>/utils/__tests__/`.

### Design & Privacy Guidelines

- **Client-side first**: Run all logic in the browser whenever possible.
- **Minimalist workspace**: Avoid large page headers; keep controls in a compact toolbar and maximize editor/output space.
- **Dark & light mode**: Style all components for both themes using Tailwind `dark:` variants.
- **Empty default input**: Start input fields empty (`''`); provide optional sample buttons instead of pre-filling data.
- **Graceful errors**: Never crash on invalid user input; display clear inline error messages.

For deeper architecture conventions, see [AGENTS.md](AGENTS.md).

---

## Commit Convention

Please follow [Conventional Commits](https://www.conventionalcommits.org/) for clear history:

- `feat(scope): add new feature or tool`
- `fix(scope): fix a bug`
- `refactor(scope): restructure code without changing behavior`
- `perf(scope): performance or bundle optimization`
- `docs: documentation updates`
- `test: add or update tests`
- `chore: tooling, CI, or dependency maintenance`

---

## Pull Request Checklist

Before submitting a PR, verify that:

- [ ] `npm test` passes with zero failures (including `src/core/seo/__tests__/metadata.test.ts`)
- [ ] `npm run build` (`tsc -b && vite build`) passes with zero TypeScript or bundler errors
- [ ] New or modified UI works cleanly in both light and dark modes
- [ ] No secrets, tokens, or personal environment files are committed
