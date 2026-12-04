export interface MarkdownTemplate {
  id: string;
  label: string;
  description: string;
  content: string;
}

export const MARKDOWN_TEMPLATES: MarkdownTemplate[] = [
  {
    id: 'readme',
    label: 'README.md',
    description: 'Standard open-source project README',
    content: `# Project Name

A concise description of what this project does and who it is for.

## Features

- Fast, client-side execution with zero server round-trips
- Clean TypeScript architecture with strict type safety
- Dark & Light theme support

## Quick Start

\`\`\`bash
npm install
npm run dev
\`\`\`

## Configuration

| Variable | Default | Description |
| :--- | :--- | :--- |
| \`PORT\` | \`3000\` | HTTP server port |
| \`LOG_LEVEL\` | \`info\` | Logging verbosity (\`debug\`, \`info\`, \`error\`) |

## Roadmap

- [x] Core engine & CLI
- [x] Documentation & examples
- [ ] Automated benchmarks

> **Note:** Contributions are welcome! Please open an issue before submitting large PRs.
`,
  },
  {
    id: 'api-docs',
    label: 'API Docs',
    description: 'REST endpoint reference',
    content: `# API Reference

Base URL: \`https://api.example.com/v1\`

## Authentication

Pass your bearer token in the \`Authorization\` header:

\`\`\`http
Authorization: Bearer <your_api_token>
\`\`\`

## \`POST /users\`

Creates a new user account.

### Request Body

\`\`\`json
{
  "email": "dev@example.com",
  "role": "admin"
}
\`\`\`

### Responses

| Status | Meaning | Description |
| :--- | :--- | :--- |
| \`201\` | Created | Returns the created user object |
| \`400\` | Bad Request | Validation error in payload |
| \`401\` | Unauthorized | Missing or invalid bearer token |
`,
  },
  {
    id: 'changelog',
    label: 'Changelog',
    description: 'Keep a Changelog format',
    content: `# Changelog

All notable changes to this project will be documented in this file.

## [1.2.0] - 2026-12-04

### Added
- Live Markdown Editor & Preview tool with GFM support.
- Export to \`.md\`, standalone \`.html\`, and Print/PDF.

### Changed
- Improved split-pane responsiveness on smaller viewports.

### Fixed
- Escaped HTML entities properly inside fenced code blocks.

## [1.1.0] - 2026-11-15

### Added
- Initial release of core developer utilities.
`,
  },
  {
    id: 'meeting-notes',
    label: 'Meeting Notes',
    description: 'Structured engineering sync notes',
    content: `# Engineering Sync — 2026-12-04

**Attendees:** @alice, @bob, @charlie

## Agenda

1. Sprint velocity & blockers
2. Architecture review for Markdown Preview
3. Release checklist

## Decisions

- Use \`marked\` + \`DOMPurify\` for safe client-side GFM rendering.
- Keep all tool state persisted under \`<tool-id>:*\` in \`localStorage\`.

## Action Items

- [x] Finalize technical plan
- [ ] Implement editor toolbar & keyboard shortcuts
- [ ] Add unit tests and verify production build
`,
  },
];

export const DEFAULT_MARKDOWN_SAMPLE = MARKDOWN_TEMPLATES[0].content;
